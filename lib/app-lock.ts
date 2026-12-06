/**
 * App lock (browser-only). Saved on THIS device in localStorage, per user:
 * - a 4-digit PIN, stored only as a salted PBKDF2 hash (never the PIN itself)
 * - optionally a fingerprint / face credential (WebAuthn platform authenticator)
 * - how long the app can stay in the background before it locks again
 *
 * It's a privacy screen for someone picking up your unlocked phone or computer,
 * like the PIN lock in banking apps. Your account itself is protected by your password.
 */

export type LockData = {
  v: 1;
  salt: string;
  hash: string;
  iter: number;
  bio?: string; // WebAuthn credential id (base64)
  timeout: number; // minutes in the background before locking; 0 = immediately
};

export const PIN_LENGTH = 4;
const k = {
  data: (u: string) => `et-lock:${u}`,
  hidden: (u: string) => `et-lock-hidden:${u}`,
  unlocked: (u: string) => `et-unlocked:${u}`,
  fails: (u: string) => `et-lock-fails:${u}`,
};

// Byte arrays are typed as Uint8Array<ArrayBuffer>: Web Crypto and WebAuthn only accept that kind (TypeScript 5.7+).
type Bytes = Uint8Array<ArrayBuffer>;
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
const utf8 = (s: string): Bytes => new Uint8Array(new TextEncoder().encode(s));

export function readLock(userId: string): LockData | null {
  try {
    const raw = localStorage.getItem(k.data(userId));
    return raw ? (JSON.parse(raw) as LockData) : null;
  } catch {
    return null;
  }
}

function writeLock(userId: string, data: LockData) {
  localStorage.setItem(k.data(userId), JSON.stringify(data));
  window.dispatchEvent(new Event("app-lock:changed"));
}

export function updateLock(userId: string, patch: Partial<LockData>) {
  const d = readLock(userId);
  if (d) writeLock(userId, { ...d, ...patch });
}

async function derive(pin: string, salt: Bytes, iterations: number) {
  const key = await crypto.subtle.importKey("raw", utf8(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return b64(bits);
}

export async function setPin(userId: string, pin: string) {
  const prev = readLock(userId);
  const salt = random(16);
  const iter = 150_000;
  writeLock(userId, { v: 1, salt: b64(salt), hash: await derive(pin, salt, iter), iter, bio: prev?.bio, timeout: prev?.timeout ?? 1 });
}

export async function checkPin(userId: string, pin: string) {
  const d = readLock(userId);
  if (!d) return false;
  return (await derive(pin, unb64(d.salt), d.iter)) === d.hash;
}

export function clearLock(userId: string) {
  for (const key of [k.data, k.hidden, k.fails]) localStorage.removeItem(key(userId));
  sessionStorage.removeItem(k.unlocked(userId));
  window.dispatchEvent(new Event("app-lock:changed"));
}

// ---------- when to lock ----------

export function markUnlocked(userId: string) {
  sessionStorage.setItem(k.unlocked(userId), String(Date.now()));
  localStorage.removeItem(k.fails(userId));
}

export function markHidden(userId: string) {
  if (readLock(userId)) localStorage.setItem(k.hidden(userId), String(Date.now()));
}

/** Same rule as the inline script in the app layout (lockBootScript). */
export function shouldLock(userId: string) {
  const d = readLock(userId);
  if (!d) return false;
  const unlockedAt = Number(sessionStorage.getItem(k.unlocked(userId)) || 0);
  if (!unlockedAt) return true; // app was just opened
  const hiddenAt = Number(localStorage.getItem(k.hidden(userId)) || 0);
  return hiddenAt > unlockedAt && Date.now() - hiddenAt >= d.timeout * 60_000;
}

/** Runs before the page paints, so locked content never flashes on screen. */
export function lockBootScript(userId: string) {
  const u = JSON.stringify(userId);
  return `(function(){try{var u=${u};var d=JSON.parse(localStorage.getItem('et-lock:'+u)||'null');if(!d)return;var a=Number(sessionStorage.getItem('et-unlocked:'+u)||0);var h=Number(localStorage.getItem('et-lock-hidden:'+u)||0);if(!a||(h>a&&Date.now()-h>=(d.timeout||0)*60000)){document.documentElement.setAttribute('data-locked','1')}}catch(e){}})();`;
}

// ---------- wrong PIN attempts ----------

export function failCount(userId: string) {
  return Number(localStorage.getItem(k.fails(userId)) || 0);
}
export function addFail(userId: string) {
  const n = failCount(userId) + 1;
  localStorage.setItem(k.fails(userId), String(n));
  return n;
}

// ---------- fingerprint / face (WebAuthn) ----------

export async function biometricAvailable() {
  try {
    return typeof window !== "undefined" && !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

/** Asks the device to save a fingerprint / face credential for this app. */
export async function registerBiometric(userId: string, email: string) {
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: random(32),
      rp: { name: "Expense Tracker", id: location.hostname },
      user: { id: utf8(userId).slice(0, 64), name: email, displayName: email },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 }, // ES256
        { type: "public-key", alg: -257 }, // RS256
      ],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60_000,
      attestation: "none",
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error("No credential");
  updateLock(userId, { bio: b64(credential.rawId) });
}

/** Shows the device's fingerprint / face prompt. True when the person passes it. */
export async function verifyBiometric(userId: string) {
  const d = readLock(userId);
  if (!d?.bio) return false;
  try {
    const result = await navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: unb64(d.bio), transports: ["internal"] }],
        userVerification: "required",
        timeout: 60_000,
      },
    });
    return Boolean(result);
  } catch {
    return false; // cancelled or failed
  }
}

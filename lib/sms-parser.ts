/**
 * Reads Indian bank / UPI / card SMS and pulls out the transaction.
 * Returns null for anything that is not a completed debit or credit
 * (OTPs, reminders, offers, "will be debited", balance-only messages …),
 * so those are never stored.
 *
 * Pure function with no dependencies, so it is easy to test (tests/sms-parser.test.ts).
 */

export type ParsedSms = {
  type: "INCOME" | "EXPENSE";
  amount: number;
  date: string | null; // "yyyy-mm-dd" from the SMS, or null if it has no date
  merchant: string | null;
  last4: string | null; // account / card number ending
  refNo: string | null; // UPI / bank reference, used to spot duplicates
};

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// Messages that are never a finished transaction
const SKIP = [
  /\botp\b/i,
  /one[\s-]?time[\s-]?password/i,
  /verification code/i,
  /\bwill be (debited|credited|deducted)\b/i,
  /\b(is|are) due\b/i,
  /\bdue (on|date|by)\b/i,
  /\bpayment reminder\b/i,
  /\brequest(ed)? (money|payment)\b|\bhas requested\b|\bcollect request\b/i,
  /\b(failed|declined|unsuccessful|reversed? due to failure)\b/i,
  /\bpre-?approved\b|\boffer\b|\bcashback of upto\b|\bapply now\b/i,
  /\bmandate\b.*\b(created|registered)\b/i,
];

const DEBIT = /\b(debited|debit(ed)? by|spent|paid|sent|withdrawn|withdrawal|purchase(d)?|transferred to|trf to|txn of|dr\.?\b|deducted)\b/i;
const CREDIT = /\b(credited|credit(ed)? by|received|deposited|refund(ed)?|cr\.?\b|added to your)\b/i;

const AMOUNT = /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/gi;

// Some banks leave out "Rs": "A/C X5678 debited by 1200.0"
const BARE_AMOUNT = /\b(?:debited|credited|spent|paid|sent|withdrawn|deducted)\s+(?:by|for|of|with)?\s*([0-9][0-9,]*(?:\.\d{1,2})?)\b/i;

function parseAmount(text: string): number | null {
  // The first currency amount is the transaction; later ones are usually "Avl Bal" / "balance".
  for (const m of text.matchAll(AMOUNT)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 25), m.index).toLowerCase();
    if (/bal(ance)?[\s.:-]*(is)?\s*$/.test(before) || /limit[\s.:-]*(is)?\s*$/.test(before)) continue;
    const v = Number(m[1].replace(/,/g, ""));
    if (v > 0) return v;
  }
  const bare = text.match(BARE_AMOUNT);
  if (bare) {
    const v = Number(bare[1].replace(/,/g, ""));
    if (v > 0) return v;
  }
  return null;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toIso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null; // e.g. 31-02
  return `${y}-${pad(m)}-${pad(d)}`;
}

function parseDate(text: string): string | null {
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/); // 2026-12-05
  if (m) return toIso(+m[1], +m[2], +m[3]);
  m = text.match(/\b(\d{1,2})[-/.\s]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-/.\s,]*(\d{2,4})\b/i); // 05-Dec-26, 05Dec2026, 5 Dec 2026
  if (m) return toIso(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/); // 05-12-26, 05/12/2026 (Indian day-first)
  if (m) return toIso(+m[3], +m[2], +m[1]);
  return null;
}

function parseLast4(text: string): string | null {
  const m =
    text.match(/\b(?:a\/?c|acct|account|card|a\/c no\.?)\s*(?:no\.?|number|ending(?: with)?|ending in)?\s*[:.]?\s*[x*]*\s*(\d{3,4})\b/i) ??
    text.match(/[x*]{2,}\s*(\d{3,4})\b/i);
  return m ? m[1] : null;
}

function parseRef(text: string): string | null {
  const m = text.match(/\b(?:upi\s*ref(?:erence)?|ref(?:erence)?|utr|rrn|txn\s*id|transaction\s*id|imps\s*ref|neft\s*ref)\s*(?:no\.?|number|id|#)?\s*[:.\-]?\s*([a-z0-9]{6,})/i);
  return m ? m[1].toUpperCase() : null;
}

function clean(name: string): string | null {
  let s = name
    .replace(/@[\w.-]+/g, "") // drop the @bank part of a UPI id
    .replace(/[_.]+/g, " ")
    .replace(/\b(on|ref|upi|via|using|thru|through|avl|bal|info|dt|date)\b.*$/i, "")
    .replace(/[^a-z0-9&' -]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || /^\d+$/.test(s) || s.length < 2) return null;
  s = s.slice(0, 40);
  // Title Case for readability: "SWIGGY" → "Swiggy"
  return s.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

function parseMerchant(text: string, type: "INCOME" | "EXPENSE"): string | null {
  // A UPI id is the most reliable name: "to VPA swiggy.instamart@axisbank" → "Swiggy Instamart"
  const vpa = text.match(
    type === "EXPENSE"
      ? /\b(?:to|trf to|paid to|sent to)\s+(?:vpa\s+)?([a-z0-9][\w.-]{1,50})@[a-z][\w.]*/i
      : /\b(?:from|by)\s+(?:vpa\s+)?([a-z0-9][\w.-]{1,50})@[a-z][\w.]*/i,
  );
  if (vpa) {
    const name = clean(vpa[1].replace(/\d{6,}/g, ""));
    if (name) return name;
  }
  const patterns =
    type === "EXPENSE"
      ? [
          /\b(?:to|trf to|transferred to|paid to|sent to)\s+(?:vpa\s+)?([\w.@&' -]{2,60}?)(?=\s+(?:on|ref|upi|via|using|from|for|avl|dt|date|\.|,)|[.,;]|$)/i,
          /\bat\s+([\w.&' -]{2,60}?)(?=\s+(?:on|ref|upi|via|using|txn|avl|dt|date|\.|,)|[.,;]|$)/i,
          /\b;\s*([\w.&' -]{2,40}?)\s+credited\b/i, // "...debited; SWIGGY credited"
          /\binfo[:\s-]+(?:upi\/)?(?:p2[am]\/)?(?:\d+\/)?([\w.&' -]{2,40})/i,
        ]
      : [
          /\b(?:from|by)\s+(?:vpa\s+)?([\w.@&' -]{2,60}?)(?=\s+(?:on|ref|upi|via|using|to|for|avl|dt|date|\.|,)|[.,;]|$)/i,
          /\binfo[:\s-]+(?:upi\/)?(?:p2[am]\/)?(?:\d+\/)?([\w.&' -]{2,40})/i,
        ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const name = clean(m[1]);
      // Skip account phrases like "to A/c XX1234" or "from your account"
      if (name && !/^(a ?c|ac|acct|account|your|card|x+\d*|bank)\b/i.test(name)) return name;
    }
  }
  return null;
}

export function parseBankSms(raw: string): ParsedSms | null {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length < 15 || text.length > 1000) return null;
  if (SKIP.some((r) => r.test(text))) return null;

  const amount = parseAmount(text);
  if (amount === null) return null;

  const isDebit = DEBIT.test(text);
  const isCredit = CREDIT.test(text);
  let type: "INCOME" | "EXPENSE";
  if (isDebit && !isCredit) type = "EXPENSE";
  else if (isCredit && !isDebit) type = "INCOME";
  else if (isDebit && isCredit) {
    // e.g. "A/c XX1234 debited by Rs.450 ... SWIGGY credited": whichever verb comes first is about your account
    const d = text.search(DEBIT);
    const c = text.search(CREDIT);
    type = d <= c ? "EXPENSE" : "INCOME";
  } else return null;

  return {
    type,
    amount,
    date: parseDate(text),
    merchant: parseMerchant(text, type),
    last4: parseLast4(text),
    refNo: parseRef(text),
  };
}

/** Splits pasted text into separate messages (blank line between messages). */
export function splitMessages(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((m) => m.trim())
    .filter(Boolean);
}

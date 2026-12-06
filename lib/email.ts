/**
 * Sends an email through Resend's HTTP API (no extra package needed).
 * Needs RESEND_API_KEY and EMAIL_FROM (e.g. "Expense Tracker <hello@yourdomain.com>").
 * Without them, the email is printed to the server log instead, which is handy in development.
 */
export async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.info(`[email not configured] To: ${to}\nSubject: ${subject}\n\n${text}`);
    return { sent: false as const };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) {
    console.error("Email failed", res.status, await res.text().catch(() => ""));
    return { sent: false as const };
  }
  return { sent: true as const };
}

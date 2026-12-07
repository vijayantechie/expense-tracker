import { prisma } from "@/lib/prisma";
import { hashKey, ingestSms } from "@/lib/sms-ingest";

export const dynamic = "force-dynamic";

/**
 * Receives bank SMS from a forwarding app on your phone (for example MacroDroid).
 *
 *   POST /api/sms
 *   Authorization: Bearer <your private key>      (or ?key=<your private key>)
 *   Body: the SMS text as plain text, or JSON {"message": "...", "sender": "..."}
 *
 * Messages that aren't bank transactions (OTPs, chats, offers) are read and thrown away, never stored.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const auth = req.headers.get("authorization") ?? "";
  const key = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : url.searchParams.get("key") ?? "";
  if (key.length < 20) return Response.json({ ok: false, error: "Missing key" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { smsKeyHash: hashKey(key) }, select: { id: true } });
  if (!user) return Response.json({ ok: false, error: "Unknown key" }, { status: 401 });

  let message = "";
  let sender = url.searchParams.get("from");
  const type = req.headers.get("content-type") ?? "";
  const body = (await req.text()).slice(0, 4000);
  if (type.includes("application/json")) {
    try {
      const j = JSON.parse(body) as { message?: string; text?: string; body?: string; sender?: string; from?: string };
      message = j.message ?? j.text ?? j.body ?? "";
      sender = j.sender ?? j.from ?? sender;
    } catch {
      message = body; // forwarding apps sometimes send broken JSON when the SMS has quotes
    }
  } else if (type.includes("application/x-www-form-urlencoded")) {
    const f = new URLSearchParams(body);
    message = f.get("message") ?? f.get("text") ?? "";
    sender = f.get("sender") ?? f.get("from") ?? sender;
  } else {
    message = body;
  }
  if (!message.trim()) return Response.json({ ok: false, error: "Empty message" }, { status: 400 });

  const result = await ingestSms(user.id, message, sender, true);
  return Response.json({ ok: true, result });
}

export async function GET() {
  return Response.json({ ok: true, info: "Send bank SMS here with POST. See Settings → SMS import." });
}

// Telegram Bot API se message bhejne ke chhote helpers (sirf server par).
// Token sirf env se aata hai (TELEGRAM_BOT_TOKEN) aur kabhi log ya jawab mein nahi jaata.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function chatIds(): string[] {
  return (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

async function sendOne(chatId: string, text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN set nahi hai");

  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          link_preview_options: { is_disabled: true },
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new Error("Telegram tak pahunch nahi paye (network)");
    }

    const j = (await res.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      parameters?: { retry_after?: number };
    } | null;

    if (res.ok && j?.ok) return;

    if (res.status === 429) {
      await sleep(Math.min(j?.parameters?.retry_after ?? 2, 10) * 1000);
      continue;
    }
    throw new Error(`Telegram ${res.status}: ${j?.description ?? "pata nahi"}`);
  }
  throw new Error("Telegram ne bahut zyada requests ki wajah se roka");
}

// Image (URL ya PNG Buffer) se photo bhejta hai (Hukamnama card ke liye)
async function sendPhotoOne(chatId: string, photo: string | Buffer, caption: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN set nahi hai");

  for (let attempt = 0; attempt < 3; attempt++) {
    let res: Response;
    try {
      if (typeof photo === "string") {
        res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            photo,
            caption,
            parse_mode: "HTML",
          }),
          signal: AbortSignal.timeout(15_000),
        });
      } else {
        const form = new FormData();
        form.append("chat_id", chatId);
        form.append("photo", new Blob([new Uint8Array(photo)], { type: "image/png" }), "hukamnama.png");
        form.append("caption", caption);
        form.append("parse_mode", "HTML");
        res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(20_000),
        });
      }
    } catch {
      throw new Error("Telegram tak pahunch nahi paye (network)");
    }

    const j = (await res.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      parameters?: { retry_after?: number };
    } | null;

    if (res.ok && j?.ok) return;

    if (res.status === 429) {
      await sleep(Math.min(j?.parameters?.retry_after ?? 2, 10) * 1000);
      continue;
    }
    throw new Error(`Telegram ${res.status}: ${j?.description ?? "pata nahi"}`);
  }
  throw new Error("Telegram ne bahut zyada requests ki wajah se roka");
}

// Sab chats mein photo bhejta hai
export async function sendPhoto(photo: string | Buffer, caption: string): Promise<{ chats: number; sent: number }> {
  const ids = chatIds();
  if (ids.length === 0) throw new Error("TELEGRAM_CHAT_ID set nahi hai");

  const results = await Promise.allSettled(
    ids.map((id) => sendPhotoOne(id, photo, caption)),
  );

  let sent = 0;
  const failed: string[] = [];
  results.forEach((r, idx) => {
    if (r.status === "fulfilled") sent++;
    else failed.push(`chat ${idx + 1}: ${r.reason instanceof Error ? r.reason.message : "pata nahi"}`);
  });
  if (failed.length) throw new Error(`Kuch chats mein photo nahi gayi: ${failed.join("; ")}`);

  return { chats: ids.length, sent };
}

// Har chat mein message ek-ek karke (order wahi rehta hai, beech mein ~1 second).
export async function sendMessages(messages: string[]): Promise<{ chats: number; sent: number }> {
  const ids = chatIds();
  if (ids.length === 0) throw new Error("TELEGRAM_CHAT_ID set nahi hai");

  const results = await Promise.allSettled(
    ids.map(async (id) => {
      let n = 0;
      for (let i = 0; i < messages.length; i++) {
        await sendOne(id, messages[i]);
        n++;
        if (i < messages.length - 1) await sleep(1100);
      }
      return n;
    }),
  );

  let sent = 0;
  const failed: string[] = [];
  results.forEach((r, idx) => {
    if (r.status === "fulfilled") sent += r.value;
    else failed.push(`chat ${idx + 1}: ${r.reason instanceof Error ? r.reason.message : "pata nahi"}`);
  });
  if (failed.length) throw new Error(`Kuch chats mein nahi gaya (${sent} message gaye): ${failed.join("; ")}`);

  return { chats: ids.length, sent };
}

// Message bhejne se pehle jaanch (dry-run mein dikhti hai)
export function validateText(text: string): string[] {
  const problems: string[] = [];
  if (text.trim().length === 0) problems.push("khaali message");
  if (text.length > 4096) problems.push(`bahut lamba: ${text.length} akshar (Telegram limit 4096)`);
  return problems;
}

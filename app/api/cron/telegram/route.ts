import { renderDigestImage } from "@/lib/digest-image";
import { sendMessages, sendPhoto, validateText } from "@/lib/telegram";
import { buildDigest, buildHukamnama } from "@/lib/telegram-messages";
import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // zyada messages + 1.1s gap ke liye (pehle 30 tha)

function authorized(req: NextRequest, secret: string): boolean {
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Vercel Cron roz is route ko GET se bulata hai (Authorization: Bearer CRON_SECRET ke saath).
//   ?part=all|digest|hukamnama   (default: all)
//   ?dry=1                       bhejo mat, sirf message dikhao
//   ?date=2026-11-24             digest ko us din ke hisaab se banao (test ke liye)
//   ?force=1                     Hukamnama ki date match na ho tab bhi bhejo
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return NextResponse.json({ error: "CRON_SECRET set nahi hai (kam se kam 16 akshar)" }, { status: 500 });
  }
  if (!authorized(req, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const part = sp.get("part") ?? "all";
  const dry = sp.get("dry") === "1";
  const force = sp.get("force") === "1";
  const dateParam = sp.get("date");
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : undefined;

  try {
    const messages: { part: string; text: string }[] = [];
    const skipped: string[] = [];

    if (part === "all" || part === "digest") {
      for (const text of await buildDigest(date)) messages.push({ part: "digest", text });
    }
    if (part === "all" || part === "hukamnama") {
      const h = await buildHukamnama(force);
      if (h.reason) skipped.push(h.reason);
      for (const text of h.messages) messages.push({ part: "hukamnama", text });
    }

    const problems = messages.flatMap((m, i) =>
      validateText(m.text).map((p) => `message ${i + 1} (${m.part}): ${p}`),
    );

    if (dry) {
      return NextResponse.json({
        dry: true,
        problems,
        skipped,
        messages: messages.map((m) => ({ part: m.part, chars: m.text.length, text: m.text })),
      });
    }

    if (problems.length) {
      console.error("[telegram] message jaanch mein fail:", problems);
      return NextResponse.json({ error: "message theek nahi", problems }, { status: 500 });
    }
    if (messages.length === 0) {
      console.warn("[telegram] kuch bhejne ko nahi:", skipped);
      return NextResponse.json({ ok: false, sent: 0, skipped }, { status: 503 });
    }

    let photoSent = 0;
    if (part === "all" || part === "digest") {
      try {
        const digestImg = await renderDigestImage(date);
        const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site").replace(/\/$/, "");
        const caption = `🙏 <b>ਰਾਮਗੜ੍ਹ ਸੈਣੀਆਂ · ਅੱਜ ਦੀ ਜਾਣਕਾਰੀ</b>\n🗓 ਗੁਰਪੁਰਬ, ਸੰਗਰਾਂਦ, ਇਤਿਹਾਸ ਤੇ ਮੌਸਮ\n🌐 <a href="${site}/pa/calendar">${site.replace("https://", "")}/pa/calendar</a>`;
        const photoRes = await sendPhoto(digestImg, caption);
        photoSent = photoRes.sent;
      } catch (e) {
        console.warn("[telegram] digest image nahi gayi, text phir bhi jayega:", e instanceof Error ? e.message : e);
      }
    }

    const result = await sendMessages(messages.map((m) => m.text));
    return NextResponse.json({ ok: true, photoSent, ...result, skipped });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "pata nahi";
    console.error("[telegram] fail:", msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }
}
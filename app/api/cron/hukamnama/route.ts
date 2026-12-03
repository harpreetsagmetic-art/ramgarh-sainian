// GET /api/cron/hukamnama
//
// YE ROUTE VERCEL CRON SE CHALTA HAI — MANUAL CALL MAT KARO (CRON_SECRET required hai).
//
// Kaam kya karta hai:
//   1. Pehle check: kya aaj ka Hukamnama pehle hi bhej diya gaya hai?
//      — /tmp/hukam-sent-{IST_DATE}.flag file se track karta hai.
//      — Agar sent hai to 200 OK + "already_sent" return karta hai. Bas.
//   2. BaniDB se aaj ka Hukamnama fetch karo.
//      — Agar abhi nahi aaya (isCurrent = false) to 202 Accepted return karo
//        aur KUCH MAT BHEJO. Vercel cron 10 min baad phir try karega.
//   3. Aaj ka Hukamnama mila? Image URL banao + caption text banao.
//   4. Telegram par sendPhoto karo (image) + sendMessage (caption text alag se).
//   5. Flag file likhon => aaj dubara nahi chalega.
//
// Vercel cron schedule (vercel.json):
//   "0/10 22-4 * * *"   => UTC 22:00–04:00 har 10 min (IST 3:30–9:30 AM)
//   Iske baad hukamnama hamesha aa chuka hota hai.

import { hukamDay } from "@/lib/ist";
import { loadHukamnama } from "@/lib/hukamnama";
import { renderHukamnamaImage } from "@/lib/hukamnama-image";
import { sendMessages, sendPhoto } from "@/lib/telegram";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// ─── Auth ────────────────────────────────────────────────────────────────────
function authorized(req: NextRequest, secret: string): boolean {
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ─── Flag file helpers (/tmp mein, serverless restart par reset ho sakta hai) ─
// Agar /tmp wala nahi mila to env variable HUKAMNAMA_SENT_DATES se bhi check karo.
// Env var ka naam: HUKAMNAMA_SENT_DATES = "2026-11-30,2026-11-29" (comma-separated)
// Vercel mein ye env manually update nahi hoti — isliye /tmp primary hai, env fallback.
function flagPath(day: string): string {
  return path.join(tmpdir(), `hukam-sent-${day}.flag`);
}

function getAdminSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

async function alreadySentToday(day: string): Promise<boolean> {
  // 1. Supabase persistent check (serverless cold-start proof)
  const sb = getAdminSupabase();
  if (sb) {
    const { data } = await sb
      .from("hukamnama_sent_log")
      .select("day")
      .eq("day", day)
      .maybeSingle();
    if (data) return true;
  }

  // 2. /tmp flag fallback
  try {
    await fs.access(flagPath(day));
    return true;
  } catch {
    // file nahi hai
  }
  // 3. Env fallback
  const envDates = (process.env.HUKAMNAMA_SENT_DATES ?? "")
    .split(",")
    .map((s) => s.trim());
  return envDates.includes(day);
}

// Primary-key lock: returns { status: "claimed" | "already_sent" | "error", error?: string }
async function claimTodayLock(
  day: string,
): Promise<{ status: "claimed" | "already_sent" | "error"; error?: string }> {
  const sb = getAdminSupabase();
  if (!sb) {
    return {
      status: "error",
      error: "SUPABASE_SERVICE_ROLE_KEY missing on server — refusing to send without persistent lock",
    };
  }
  const { error } = await sb.from("hukamnama_sent_log").insert({ day });
  if (!error) return { status: "claimed" };
  if (error.code === "23505") return { status: "already_sent" };
  return { status: "error", error: `hukamnama_sent_log insert failed: ${error.message}` };
}

async function releaseTodayLock(day: string): Promise<void> {
  const sb = getAdminSupabase();
  if (!sb) return;
  await sb.from("hukamnama_sent_log").delete().eq("day", day);
}

async function markSentToday(day: string): Promise<void> {
  try {
    await fs.writeFile(flagPath(day), day, "utf-8");
  } catch {
    console.warn("[hukamnama-cron] /tmp mein flag nahi likh paye");
  }
}

// ─── Caption text ─────────────────────────────────────────────────────────────
const SITE = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ramgarhsainian.site"
).replace(/\/$/, "");

function paDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("pa-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function buildCaption(pageNo: number, raagPa: string, writer: string, date: string): string {
  const pageInfo = [`ਅੰਗ ${pageNo}`, raagPa, writer].filter(Boolean).join(" · ");
  return [
    `🙏 <b>ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ</b>`,
    `ਸ੍ਰੀ ਹਰਿਮੰਦਰ ਸਾਹਿਬ, ਅੰਮ੍ਰਿਤਸਰ`,
    `📖 ${pageInfo}`,
    `📅 ${paDate(date)}`,
    ``,
    `🌐 <a href="${SITE}/pa/calendar">${SITE.replace("https://", "")}/pa/calendar</a>`,
    `🙏 <i>ਵਾਹਿਗੁਰੂ ਜੀ ਕਾ ਖ਼ਾਲਸਾ, ਵਾਹਿਗੁਰੂ ਜੀ ਕੀ ਫ਼ਤਿਹ</i>`,
  ].join("\n");
}

function buildTextMessages(
  pageNo: number,
  raagPa: string,
  writer: string,
  date: string,
  verses: { gurmukhi: string; punjabi?: string }[],
): string[] {
  const pageInfo = [`ਅੰਗ ${pageNo}`, raagPa, writer].filter(Boolean).join(" · ");
  const head = [
    `🙏 *ਅੱਜ ਦਾ ਹੁਕਮਨਾਮਾ*`,
    `ਸ੍ਰੀ ਅੰਮ੍ਰਿਤਸਰ ਸਾਹਿਬ`,
    `📖 ${pageInfo}`,
    `📅 ${paDate(date)}`,
  ].join("\n");
  const foot = `🙏 _ਸਤਿਕਾਰ ਸਹਿਤ ਪੜ੍ਹੋ ਜੀ_ · ਸਰੋਤ: BaniDB`;

  const formatBody = (withMeaning: boolean) =>
    verses
      .map((v) => {
        const lines = [v.gurmukhi];
        if (withMeaning && v.punjabi) lines.push(`_${v.punjabi.replace(/[*_~`]/g, "")}_`);
        return lines.join("\n");
      })
      .join("\n\n");

  // 1. Try single message with Punjabi meanings (under 4000 chars)
  const full = [head, formatBody(true), foot].join("\n\n");
  if (full.length <= 4000) return [full];

  // 2. Try single message Gurmukhi-only (under 4000 chars)
  const gurmukhiOnly = [head, formatBody(false), foot].join("\n\n");
  if (gurmukhiOnly.length <= 4000) return [gurmukhiOnly];

  // 3. Very long Shabads: split cleanly at verse boundaries under 3900 chars
  const chunks: string[] = [];
  let cur = head;
  for (const v of verses) {
    const block = v.punjabi
      ? `${v.gurmukhi}\n_${v.punjabi.replace(/[*_~`]/g, "")}_`
      : v.gurmukhi;
    if ((cur + "\n\n" + block).length > 3800) {
      chunks.push(cur);
      cur = block;
    } else {
      cur += "\n\n" + block;
    }
  }
  if ((cur + "\n\n" + foot).length <= 4000) {
    chunks.push(cur + "\n\n" + foot);
  } else {
    chunks.push(cur, foot);
  }
  return chunks;
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  // 1. Auth check
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return NextResponse.json({ error: "CRON_SECRET set nahi hai (kam se kam 16 akshar)" }, { status: 500 });
  }
  if (!authorized(req, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const force = req.nextUrl.searchParams.get("force") === "1";
  const today = hukamDay();

  // 2. Already sent today?
  if (!force && (await alreadySentToday(today))) {
    console.log(`[hukamnama-cron] aaj (${today}) pehle hi bhej diya — skip`);
    return NextResponse.json({ ok: true, status: "already_sent", date: today });
  }

  // 3. Hukamnama fetch karo
  const result = await loadHukamnama();

  if (!result.data) {
    console.warn(`[hukamnama-cron] BaniDB se kuch nahi mila — 10 min baad retry hoga`);
    return NextResponse.json({ ok: false, status: "api_error", date: today }, { status: 202 });
  }

  if (!result.isCurrent && !force) {
    console.log(`[hukamnama-cron] Aaj (${today}) ka Hukamnama abhi nahi aaya (API: ${result.data.date}) — 10 min baad retry`);
    return NextResponse.json({
      ok: false,
      status: "not_yet",
      apiDate: result.data.date,
      expectedDate: today,
      retryAfterMin: 10,
    }, { status: 202 });
  }

  // 4. Dry run?
  const h = result.data;
  const imageUrl = `${SITE}/api/hukamnama-image`;
  const caption = buildCaption(h.pageNo, h.raag.pa, h.writer, h.date);
  const textMsgs = buildTextMessages(h.pageNo, h.raag.pa, h.writer, h.date, h.verses);

  if (dry) {
    return NextResponse.json({
      dry: true,
      date: today,
      imageUrl,
      captionLength: caption.length,
      textCount: textMsgs.length,
      textLengths: textMsgs.map((m) => m.length),
      caption,
    });
  }

  // 5. Claim lock & Send to Telegram (strict lock when !force)
  if (!force) {
    const lock = await claimTodayLock(today);
    if (lock.status === "already_sent") {
      console.log(`[hukamnama-cron] aaj (${today}) lock already claimed — skip`);
      return NextResponse.json({ ok: true, status: "already_sent", date: today });
    }
    if (lock.status === "error") {
      console.error(`[hukamnama-cron] ${lock.error}`);
      return NextResponse.json({ ok: false, error: lock.error }, { status: 500 });
    }
  }

  let photoDelivered = false;
  try {
    // Seedha PNG buffer banao aur Telegram ko upload karo (URL fetch par depend nahi)
    const imageBuffer = await renderHukamnamaImage(h);
    await sendPhoto(imageBuffer, caption);
    photoDelivered = true;
    console.log(`[hukamnama-cron] Photo bheji (${today}, ${imageBuffer.byteLength} bytes)`);

    // Phir poora Hukamnama text (4000 char limit ke andar)
    await sendMessages(textMsgs);
    console.log(`[hukamnama-cron] ${textMsgs.length} text message bheje (${today})`);

    // 6. Mark as sent — dubara nahi chalega aaj
    await markSentToday(today);

    return NextResponse.json({ ok: true, status: "sent", date: today });
  } catch (e) {
    // Photo ja chuki ho to lock MAT hatao — warna repeat photo jayegi
    if (!force && !photoDelivered) await releaseTodayLock(today);
    const msg = e instanceof Error ? e.message : "pata nahi";
    console.error("[hukamnama-cron] bhejne mein dikkat:", msg);
    return NextResponse.json({ ok: false, photoDelivered, error: msg }, { status: 502 });
  }
}

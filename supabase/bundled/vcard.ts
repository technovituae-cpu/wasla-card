import { createClient } from "npm:@supabase/supabase-js@2";

// ---- shared helpers
// Shared helpers for Wasla edge functions.

// Only Wasla's own sites may call these functions from a browser.
// (Links that open a file directly, like the .vcf download, are not affected.)
const ALLOWED = new Set([
  "https://waslacard.com",
  "https://www.waslacard.com",
  "https://getwasla.netlify.app",
  "https://technovituae-cpu.github.io",
]);
const allowed = (o: string) => ALLOWED.has(o) || /^https:\/\/[a-z0-9-]+--getwasla\.netlify\.app$/.test(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);

export const cors: Record<string, string> = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};

/** Deno.serve with the allow-list applied to every response, including errors. */
export const serve = (handler: (req: Request) => Response | Promise<Response>) =>
  Deno.serve(async (req) => {
    const origin = req.headers.get("Origin") ?? "";
    if (origin && !allowed(origin)) return new Response("Origin not allowed", { status: 403, headers: { Vary: "Origin" } });
    let res: Response;
    try { res = await handler(req); }
    catch (e) { console.error(e); res = new Response(JSON.stringify({ error: "server_error" }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } }); }
    const h = new Headers(res.headers);
    h.delete("Access-Control-Allow-Origin");
    if (origin) h.set("Access-Control-Allow-Origin", origin);
    h.set("Vary", "Origin");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  });
export const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

/** Client acting as the caller (respects row level security). */
export const asUser = (req: Request) =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });

export const publicPhotoUrl = (path?: string | null) =>
  path ? `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/photos/${path}` : "";

// ---- function
// GET /functions/v1/vcard?slug=abdelrahman  -> the card as a .vcf contact file (public, no login).

const esc = (s = "") => s.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");
function fold(line: string) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  let b = enc.encode(line); const out: string[] = [];
  while (b.length > 75) {
    let cut = 75; while ((b[cut] & 0xc0) === 0x80) cut--;
    out.push(dec.decode(b.slice(0, cut))); b = new Uint8Array([0x20, ...b.slice(cut)]);
  }
  out.push(dec.decode(b)); return out.join("\r\n");
}
const b64 = (u8: Uint8Array) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const db = admin();
  const { data: c } = await db.rpc("public_card", { p_slug: slug });
  if (!c) return new Response("Not found", { status: 404, headers: cors });
  const L = ["BEGIN:VCARD", "VERSION:3.0", `N:${esc(c.last_name)};${esc(c.first_name)};;;`, `FN:${esc(`${c.first_name} ${c.last_name}`.trim())}`];
  if (c.company || c.department) L.push(`ORG:${esc(c.company || "")}${c.department ? ";" + esc(c.department) : ""}`);
  if (c.title) L.push(`TITLE:${esc(c.title)}`);
  if (c.phone) L.push(`TEL;TYPE=CELL,VOICE:${c.phone.replace(/[^\d+]/g, "")}`);
  if (c.whatsapp && c.whatsapp.replace(/\D/g, "") !== c.phone.replace(/\D/g, "")) L.push(`TEL;TYPE=WORK,VOICE:+${c.whatsapp.replace(/\D/g, "")}`);
  if (c.email) L.push(`EMAIL;TYPE=INTERNET,WORK:${c.email}`);
  if (c.website) { L.push(`item1.URL:${c.website}`); L.push("item1.X-ABLabel:Website"); }
  if (c.linkedin) { L.push(`item2.URL:${c.linkedin}`); L.push("item2.X-ABLabel:LinkedIn"); L.push(`X-SOCIALPROFILE;TYPE=linkedin:${c.linkedin}`); }
  const site = new URL(req.url).searchParams.get("site");
  if (site) { L.push(`item3.URL:${site}`); L.push("item3.X-ABLabel:Digital card"); }
  // Social, messaging and business links from the card builder.
  const PAT: Record<string, string> = { x: "https://x.com/{u}", instagram: "https://instagram.com/{u}", threads: "https://www.threads.net/@{u}", facebook: "https://facebook.com/{u}",
    youtube: "https://youtube.com/@{u}", snapchat: "https://snapchat.com/add/{u}", tiktok: "https://www.tiktok.com/@{u}", twitch: "https://twitch.tv/{u}", pinterest: "https://pinterest.com/{u}",
    telegram: "https://t.me/{u}", github: "https://github.com/{u}", calendly: "https://calendly.com/{u}", behance: "https://www.behance.net/{u}", dribbble: "https://dribbble.com/{u}", medium: "https://medium.com/@{u}" };
  const NAME: Record<string, string> = { x: "X", link: "Link", calendar: "Calendar", wechat: "WeChat", signal: "Signal", discord: "Discord" };
  let n = 4;
  for (const it of (Array.isArray(c.links) ? c.links : []).slice(0, 30)) {
    const t = String(it?.t || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 20), v = String(it?.v || "").trim(); if (!v || /[\r\n]/.test(v)) continue;
    const label = esc(String(it?.l || NAME[t] || t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 40));
    let url = /^https?:\/\//i.test(v) ? v : PAT[t] ? PAT[t].replace("{u}", encodeURIComponent(v.replace(/^@/, ""))) : t === "link" || t === "calendar" ? "https://" + v : "";
    if (t === "signal" && !url && /^[+\d][\d\s()-]{5,}$/.test(v)) url = "https://signal.me/#p/+" + v.replace(/\D/g, "");
    if (url) { L.push(`item${n}.URL:${url}`); L.push(`item${n}.X-ABLabel:${label}`); if (PAT[t]) L.push(`X-SOCIALPROFILE;TYPE=${t}:${url}`); n++; }
    else L.push(`X-SOCIALPROFILE;TYPE=${t}:${esc(v)}`);
  }
  if (c.address) L.push(`ADR;TYPE=WORK:;;${esc(c.address)};;;;`);
  const met = c.event?.name ? `Met at ${c.event.name}` : "Shared with Wasla";
  L.push(`NOTE:${esc([met, c.headline, c.bio].filter(Boolean).join(". "))}`);
  if (c.photo_path) {
    try {
      const r = await fetch(publicPhotoUrl(c.photo_path.replace(/\.(\w+)$/, ".vcf.jpg")));
      const r2 = r.ok ? r : await fetch(publicPhotoUrl(c.photo_path));
      if (r2.ok) { const u8 = new Uint8Array(await r2.arrayBuffer()); if (u8.length < 400_000) L.push(`PHOTO;ENCODING=b;TYPE=JPEG:${b64(u8)}`); }
    } catch (_) { /* contact still works without the photo */ }
  }
  L.push("END:VCARD");
  await db.rpc("log_card_event", { p_slug: slug, p_kind: "save" });
  const name = `${c.first_name}-${c.last_name}`.replace(/[^\w-]+/g, "") || "contact";
  return new Response(L.map(fold).join("\r\n") + "\r\n", {
    headers: { ...cors, "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": `inline; filename="${name}.vcf"`, "Cache-Control": "no-store" },
  });
});

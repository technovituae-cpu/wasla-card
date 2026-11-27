import { createClient } from "npm:@supabase/supabase-js@2";

// ---- shared helpers
// Shared helpers for Wasla edge functions.

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  const db = admin();
  const { data: c } = await db.rpc("public_card", { p_slug: slug });
  if (!c) return new Response("Not found", { status: 404, headers: cors });
  const L = ["BEGIN:VCARD", "VERSION:3.0", `N:${esc(c.last_name)};${esc(c.first_name)};;;`, `FN:${esc(`${c.first_name} ${c.last_name}`.trim())}`];
  if (c.company) L.push(`ORG:${esc(c.company)}`);
  if (c.title) L.push(`TITLE:${esc(c.title)}`);
  if (c.phone) L.push(`TEL;TYPE=CELL,VOICE:${c.phone.replace(/[^\d+]/g, "")}`);
  if (c.whatsapp && c.whatsapp.replace(/\D/g, "") !== c.phone.replace(/\D/g, "")) L.push(`TEL;TYPE=WORK,VOICE:+${c.whatsapp.replace(/\D/g, "")}`);
  if (c.email) L.push(`EMAIL;TYPE=INTERNET,WORK:${c.email}`);
  if (c.website) { L.push(`item1.URL:${c.website}`); L.push("item1.X-ABLabel:Website"); }
  if (c.linkedin) { L.push(`item2.URL:${c.linkedin}`); L.push("item2.X-ABLabel:LinkedIn"); L.push(`X-SOCIALPROFILE;TYPE=linkedin:${c.linkedin}`); }
  const site = new URL(req.url).searchParams.get("site");
  if (site) { L.push(`item3.URL:${site}`); L.push("item3.X-ABLabel:Digital card"); }
  if (c.address) L.push(`ADR;TYPE=WORK:;;${esc(c.address)};;;;`);
  const met = c.event?.name ? `Met at ${c.event.name}` : "Shared with Wasla";
  L.push(`NOTE:${esc([met, c.bio].filter(Boolean).join(". "))}`);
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

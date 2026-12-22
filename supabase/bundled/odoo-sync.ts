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
// POST /functions/v1/odoo-sync  (signed-in users)
//   {lead_id}            -> creates the lead in the organisation's Odoo CRM (crm.lead), tags it, stores the Odoo id
//   {test: true, org_id} -> checks the Odoo connection only
// Odoo URL, database and login are in org_settings; the API key is in org_secrets (never sent to browsers).

async function rpc(url: string, service: string, method: string, args: unknown[]) {
  const r = await fetch(url.replace(/\/+$/, "") + "/jsonrpc", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { service, method, args }, id: Date.now() }),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.data?.message || j.error.message || "Odoo error");
  return j.result;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const user = asUser(req);
  const { data: { user: me } } = await user.auth.getUser();
  if (!me) return json({ error: "sign_in_required" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = admin();

  let lead: Record<string, any> | null = null, orgId: string = body.org_id;
  if (body.lead_id) {
    const { data } = await user.from("leads").select("*").eq("id", body.lead_id).maybeSingle(); // RLS: caller must see it
    if (!data) return json({ error: "lead_not_found" }, 404);
    lead = data; orgId = data.org_id;
  } else {
    const { data: ok } = await user.rpc("is_admin", { o: orgId });
    if (!ok) return json({ error: "forbidden" }, 403);
  }
  const { data: s } = await db.from("org_settings").select("*").eq("org_id", orgId).maybeSingle();
  const { data: sec } = await db.from("org_secrets").select("odoo_key").eq("org_id", orgId).maybeSingle();
  if (!s?.odoo_url || !s?.odoo_db || !s?.odoo_login || !sec?.odoo_key) return json({ error: "odoo_not_configured" }, 400);

  try {
    const uid = await rpc(s.odoo_url, "common", "authenticate", [s.odoo_db, s.odoo_login, sec.odoo_key, {}]);
    if (!uid) return json({ error: "odoo_login_failed" }, 400);
    const kw = (model: string, method: string, args: unknown[], kwargs: Record<string, unknown> = {}) =>
      rpc(s.odoo_url, "object", "execute_kw", [s.odoo_db, uid, sec.odoo_key, model, method, args, kwargs]);
    if (!lead) return json({ ok: true, uid });

    // tags: the org's tag + the event name + interests
    const { data: ev } = lead.event_id ? await db.from("events").select("name").eq("id", lead.event_id).maybeSingle() : { data: null };
    const tagNames = [s.odoo_tag || "Wasla", ev?.name, ...(lead.interests || [])].filter(Boolean).slice(0, 8) as string[];
    const tagIds: number[] = [];
    for (const name of tagNames) {
      const found = await kw("crm.tag", "search", [[["name", "=", name]]], { limit: 1 });
      tagIds.push(found[0] ?? await kw("crm.tag", "create", [{ name }]));
    }
    const person = `${lead.first_name} ${lead.last_name}`.trim();
    const vals = {
      name: `${ev?.name ? ev.name + " – " : ""}${lead.company || person || "New lead"}`,
      contact_name: person, partner_name: lead.company, function: lead.title,
      email_from: lead.email, phone: lead.phone, website: lead.website,
      description: [lead.notes, lead.phone2 ? `Other phone: ${lead.phone2}` : "", `Source: Wasla ${lead.source}`].filter(Boolean).join("\n"),
      tag_ids: [[6, 0, tagIds]], type: "lead",
    };
    const id = lead.odoo_id ? (await kw("crm.lead", "write", [[lead.odoo_id], vals]), lead.odoo_id) : await kw("crm.lead", "create", [vals]);
    await db.from("leads").update({ odoo_id: id, odoo_synced_at: new Date().toISOString(), odoo_error: null }).eq("id", lead.id);
    return json({ ok: true, odoo_id: id });
  } catch (e) {
    const msg = String((e as Error).message || e).slice(0, 300);
    if (lead) await db.from("leads").update({ odoo_error: msg }).eq("id", lead.id);
    return json({ error: "odoo_error", detail: msg }, 502);
  }
});

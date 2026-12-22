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
// POST /functions/v1/enhance  (signed-in users)  body: multipart "image"
// Removes the photo background with Photoroom and returns a transparent PNG.
// Needs the secret PHOTOROOM_API_KEY. Without it, answers 501 and the app keeps the original photo.

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method === "GET") return new Response(null, { status: Deno.env.get("PHOTOROOM_API_KEY") ? 204 : 501, headers: cors });
  const { data: { user } } = await asUser(req).auth.getUser();
  if (!user) return json({ error: "sign_in_required" }, 401);
  const key = Deno.env.get("PHOTOROOM_API_KEY");
  if (!key) return json({ error: "enhance_not_configured" }, 501);
  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File) || file.size > 12_000_000) return json({ error: "bad_image" }, 400);
  const out = new FormData();
  out.append("image_file", file, file.name || "photo.jpg");
  out.append("format", "png");
  const r = await fetch("https://sdk.photoroom.com/v1/segment", { method: "POST", headers: { "x-api-key": key }, body: out });
  if (!r.ok) return json({ error: "photoroom_failed", status: r.status, detail: (await r.text()).slice(0, 300) }, 502);
  return new Response(await r.arrayBuffer(), { headers: { ...cors, "Content-Type": "image/png" } });
});

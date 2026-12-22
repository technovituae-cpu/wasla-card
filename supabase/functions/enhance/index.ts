// POST /functions/v1/enhance  (signed-in users)  body: multipart "image"
// Removes the photo background with Photoroom and returns a transparent PNG.
// Needs the secret PHOTOROOM_API_KEY. Without it, answers 501 and the app keeps the original photo.
import { asUser, cors, json, serve } from "../_shared/util.ts";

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

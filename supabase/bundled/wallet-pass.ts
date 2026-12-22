import forge from "npm:node-forge@1.3.1";
import JSZip from "npm:jszip@3.10.1";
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

// Wasla mark as Wallet icons (generated)
export const ICONS: Record<string,string> = {
  "icon.png": "iVBORw0KGgoAAAANSUhEUgAAAB0AAAAdCAYAAABWk2cPAAAAmUlEQVR42mOUV1H8z0BnwMQwAGDU0lFLRy0lCbAQo+jekU0YYko2fgxVK7djiLeFexI0j5FQiYTNQgYGBoY5T1lx6iFkMV5LkS1UsvGDs5F9iGwBLnGi45QYC1Okf6Oow+UAkhMSsoXEBCExcTqaTwmmXlxxhi8uCVqKHJe4Esucp6xEpepBkU8HJPUyjraRRi0dtXTUUmwAAGkmQR+6SQD+AAAAAElFTkSuQmCC",
  "icon@2x.png": "iVBORw0KGgoAAAANSUhEUgAAADoAAAA6CAYAAADhu0ooAAABHUlEQVR42u3YsQ2DMBBAUUBhCoooKGOwAA0tC2SKDMAULJA2TRbIHOmYgiKpIkXItvD5bEXyvxIw8tPh4+zyeD69iwyiKjIJoECBAgUKFChQoECBAgUKFGjEOGi+7PW8W++13WC8fr09rGOmsVebW6lxZuQC2sAuYAxwMNQH+Y15qb3HhGKDoCak6RP9fc6ENCFMGQ/BiqFbpG0Nuia/Z+KSMWpVVwN5adZdn/0W5rO2VX8ve5DbuDRr0vUpgkqKjysL2u+LklFJNqexF4+jMwIKFKhqxUxVaYOg2hUzVQWuUu5cpE19aDbF0G0WJK3cvNTR+mN2LznsR5M39W03eE/6L04YsjozojMCChQoUKBAgQIFChQoUKBAM4d+ADlvgY16hfEhAAAAAElFTkSuQmCC",
  "icon@3x.png": "iVBORw0KGgoAAAANSUhEUgAAAFcAAABXCAYAAABxyNlsAAABrklEQVR42u3asU3DQBQG4MSCKSgQEWNkAZq0LMAUGYApWICWhgWYg44pKKCyhJB9lu1357Pz/W3EAV8ex8t73t/e3/3sJEsaBHDhCly4cAUuXLgCFy5cgQsXrsCFC1fgwhW4cOEKXLhwBW4duVrqG39+vPW+djieRp93fn3vfe358WGR33Ff8kG8FOgU6BRoDdBFcKegppCnoC6B3KwB9u85EbCR5yxWuVGwbV6+rsN/xpwVnA13CDZ1l3Z97RBsCmmoSnMBZ8GN6gTac1KwY2BKdxRNzS3W4XgKg51b3VV/iJjSu6bydPNdbZeQBbevaqfC9lVTCzv1H2YfcHT1NpdSsZvsc3cGN3muhDlV2/Un2lVtc3rprvMirwaV61qAK3DhwpVducFNiXbs/4eIEu2eyr3Ea6HWgXmJTURTYo4QPWBpgaMHQtHzhqbmzW+OCi5Rsdlwx65vht6Q1BRsLFTpTYQd2tp2aLa/Be7c6EF5NETugflqNhHtOVEgJTYRnhXbCq6nHMVsAS5cgQtX4MKFK3DhwhW4cOEKXLhwBS5cuAIXrsCFC1fgwt1afgEcxrqVXnDrmgAAAABJRU5ErkJggg=="
};

// ---- function
// GET /functions/v1/wallet-pass?slug=abdelrahman&site=https://...  -> Apple Wallet business card (.pkpass)
// Needs secrets: PASS_TYPE_ID, APPLE_TEAM_ID, PASS_CERT_PEM, PASS_KEY_PEM, (PASS_KEY_PASSWORD), WWDR_PEM.
// Without them it answers 501 and the app hides the "Add to Apple Wallet" button.

const env = (k: string) => Deno.env.get(k) ?? "";
const sha1 = (u8: Uint8Array) => { const md = forge.md.sha1.create(); md.update(forge.util.binary.raw.encode(u8)); return md.digest().toHex(); };
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!env("PASS_TYPE_ID") || !env("APPLE_TEAM_ID") || !env("PASS_CERT_PEM") || !env("PASS_KEY_PEM") || !env("WWDR_PEM"))
    return json({ error: "wallet_not_configured" }, 501);
  const u = new URL(req.url);
  if (u.searchParams.get("check")) return new Response(null, { status: 204, headers: cors });
  const slug = u.searchParams.get("slug") ?? "";
  const site = u.searchParams.get("site") ?? "";
  const db = admin();
  const { data: c } = await db.rpc("public_card", { p_slug: slug });
  if (!c) return new Response("Not found", { status: 404, headers: cors });
  const name = `${c.first_name} ${c.last_name}`.trim();
  const pass = {
    formatVersion: 1, passTypeIdentifier: env("PASS_TYPE_ID"), teamIdentifier: env("APPLE_TEAM_ID"),
    serialNumber: `wasla-${c.slug}`, organizationName: c.org_name || "Wasla", description: `${name} · business card`,
    logoText: c.company || c.org_name || "", foregroundColor: "rgb(31,36,33)", labelColor: "rgb(101,113,102)", backgroundColor: "rgb(243,240,233)",
    barcodes: [{ format: "PKBarcodeFormatQR", message: site || `https://wasla.app/c/${c.slug}`, messageEncoding: "iso-8859-1", altText: "Scan to save my contact" }],
    generic: {
      primaryFields: [{ key: "name", label: (c.title || "").toUpperCase(), value: name }],
      secondaryFields: [{ key: "co", label: "COMPANY", value: c.company || c.org_name || "" }],
      auxiliaryFields: [c.phone && { key: "ph", label: "MOBILE", value: c.phone }, c.email && { key: "em", label: "EMAIL", value: c.email }].filter(Boolean),
      backFields: [
        site && { key: "card", label: "Digital card", value: site },
        c.website && { key: "web", label: "Website", value: c.website },
        c.linkedin && { key: "li", label: "LinkedIn", value: c.linkedin },
        c.name_ar && { key: "ar", label: "بالعربية", value: `${c.name_ar}${c.title_ar ? " · " + c.title_ar : ""}` },
      ].filter(Boolean),
    },
  };
  const files: Record<string, Uint8Array> = { "pass.json": new TextEncoder().encode(JSON.stringify(pass)) };
  for (const [k, v] of Object.entries(ICONS)) files[k] = fromB64(v);
  if (c.photo_path) {
    try { const r = await fetch(publicPhotoUrl(c.photo_path.replace(/\.(\w+)$/, ".vcf.jpg"))); if (r.ok) { const p = new Uint8Array(await r.arrayBuffer()); files["thumbnail.png"] = p; files["thumbnail@2x.png"] = p; } } catch (_) { /* optional */ }
  }
  const manifest: Record<string, string> = {}; for (const [k, v] of Object.entries(files)) manifest[k] = sha1(v);
  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));

  // PKCS#7 detached signature of manifest.json
  const cert = forge.pki.certificateFromPem(env("PASS_CERT_PEM"));
  const key = env("PASS_KEY_PASSWORD") ? forge.pki.decryptRsaPrivateKey(env("PASS_KEY_PEM"), env("PASS_KEY_PASSWORD")) : forge.pki.privateKeyFromPem(env("PASS_KEY_PEM"));
  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(forge.util.binary.raw.encode(manifestBytes));
  p7.addCertificate(cert); p7.addCertificate(forge.pki.certificateFromPem(env("WWDR_PEM")));
  p7.addSigner({ key, certificate: cert, digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [{ type: forge.pki.oids.contentType, value: forge.pki.oids.data }, { type: forge.pki.oids.messageDigest }, { type: forge.pki.oids.signingTime, value: new Date() }] });
  p7.sign({ detached: true });
  const sig = forge.util.binary.raw.decode(forge.asn1.toDer(p7.toAsn1()).getBytes());

  const zip = new JSZip();
  for (const [k, v] of Object.entries(files)) zip.file(k, v);
  zip.file("manifest.json", manifestBytes); zip.file("signature", sig);
  const out = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  await db.rpc("log_card_event", { p_slug: slug, p_kind: "wallet" });
  return new Response(out, { headers: { ...cors, "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": `attachment; filename="${c.slug}.pkpass"` } });
});

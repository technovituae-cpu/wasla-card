// GET /functions/v1/wallet-pass?slug=abdelrahman&site=https://...  -> Apple Wallet business card (.pkpass)
// Needs secrets: PASS_TYPE_ID, APPLE_TEAM_ID, PASS_CERT_PEM, PASS_KEY_PEM, (PASS_KEY_PASSWORD), WWDR_PEM.
// Without them it answers 501 and the app hides the "Add to Apple Wallet" button.
import forge from "npm:node-forge@1.3.1";
import JSZip from "npm:jszip@3.10.1";
import { admin, cors, json, publicPhotoUrl, serve } from "../_shared/util.ts";
import { ICONS } from "./icons.ts";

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

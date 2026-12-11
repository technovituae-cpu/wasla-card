// Shared helpers for the Wasla web app and public card.
// Bundled locally (supabase-js 2.120.0) so cards load even where the jsDelivr CDN is slow or blocked.
import { createClient } from "./supabase.js?v=2.120.0";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js?v=16";

// replaceChildren(null) would print "null"; skip empty slots instead.
const _rc = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...k) { return _rc.apply(this, k.filter((x) => x != null && x !== false)); };

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
export const FN = (name) => `${SUPABASE_URL}/functions/v1/${name}`;
export const photoUrl = (path, bust) => path ? `${SUPABASE_URL}/storage/v1/object/public/photos/${path}${bust ? "?v=" + bust : ""}` : "";
// Pretty links (/c/slug, /join/code) on Netlify; plain files with query strings on static hosts like GitHub Pages.
export const PRETTY = !/github\.io$|claudeusercontent|localhost/.test(location.hostname);
export const BASE = new URL(".", document.baseURI).href;
export const cardLink = (slug) => PRETTY ? `${BASE}c/${slug}` : `${BASE}c.html?s=${slug}`;
export const joinLink = (code) => PRETTY ? `${BASE}join/${code}` : `${BASE}app.html?join=${code}`;
export const appLink = (hash = "") => (PRETTY ? `${BASE}app` : `${BASE}app.html`) + hash;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Build DOM safely: h('div', {class:'x', onclick}, 'text', child) — strings are always text, never HTML. */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k === "html") el.innerHTML = v;            // only ever used with our own static markup
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}

let toastT;
export function toast(msg) {
  let t = $("#toast"); if (!t) { t = h("div", { id: "toast", class: "toast" }); document.body.append(t); }
  t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200);
}

export const digits = (s = "") => String(s).replace(/\D/g, "");
export const waLink = (num, text = "") => `https://wa.me/${digits(num)}${text ? "?text=" + encodeURIComponent(text) : ""}`;

// ---------------------------------------------------------------- QR
export function qrSvg(text, color = "#1f2421") {
  const q = window.qrcode(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(); let p = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path d="${p}" fill="${color}"/></svg>`;
}
export function qrPng(text) {
  const q = window.qrcode(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(), s = 24, m = 4, px = (n + m * 2) * s;
  const cv = document.createElement("canvas"); cv.width = cv.height = px; const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, px, px); g.fillStyle = "#1f2421";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + m) * s, (r + m) * s, s, s);
  return cv.toDataURL("image/png");
}
export function download(name, href) { const a = h("a", { href, download: name }); document.body.append(a); a.click(); a.remove(); }

// ---------------------------------------------------------------- vCard for a lead (scanner)
const vesc = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");
export function leadVcard(d, photoB64) {
  const L = ["BEGIN:VCARD", "VERSION:3.0", `N:${vesc(d.last_name)};${vesc(d.first_name)};;;`, `FN:${vesc(`${d.first_name} ${d.last_name}`.trim() || d.company)}`];
  if (d.company) L.push(`ORG:${vesc(d.company)}`); if (d.title) L.push(`TITLE:${vesc(d.title)}`);
  if (d.phone) L.push(`TEL;TYPE=CELL,VOICE:${d.phone.replace(/[^\d+]/g, "")}`); if (d.phone2) L.push(`TEL;TYPE=WORK,VOICE:${d.phone2.replace(/[^\d+]/g, "")}`);
  if (d.email) L.push(`EMAIL;TYPE=INTERNET,WORK:${d.email}`); if (d.website) L.push(`URL:${/^https?:/.test(d.website) ? d.website : "https://" + d.website}`);
  L.push(`NOTE:${vesc([d.met, d.interests?.length ? "Interested in: " + d.interests.join(", ") : "", d.notes].filter(Boolean).join(". "))}`);
  if (photoB64) L.push("PHOTO;ENCODING=b;TYPE=JPEG:" + photoB64);
  L.push("END:VCARD"); return L.join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------- business-card text parsing (OCR output)
export function normPhone(s) {
  let d = s.replace(/[^\d+]/g, ""); if (d.startsWith("00")) d = "+" + d.slice(2);
  if (/^05\d{8}$/.test(d)) d = "+971" + d.slice(1); else if (/^0[1-9]\d{7}$/.test(d)) d = "+971" + d.slice(1); else if (/^5\d{8}$/.test(d)) d = "+971" + d;
  else if (/^(9715|9665)\d{8}$/.test(d)) d = "+" + d; return d;
}
export function parseCard(text) {
  const out = { first_name: "", last_name: "", company: "", title: "", phone: "", phone2: "", email: "", website: "" };
  const lines = text.split(/\n/).map((l) => l.replace(/[|•·]+/g, " ").replace(/\s+/g, " ").trim()).filter((l) => l.length > 1);
  const all = lines.join("\n");
  const em = all.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/); if (em) out.email = em[0].toLowerCase();
  const web = all.match(/\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|ae|net|org|io|co|sa|me|biz|info|tech|ai)(?:\/\S*)?\b/i);
  if (web && !(out.email && out.email.endsWith(web[0].replace(/^(https?:\/\/)?(www\.)?/i, "").toLowerCase()) && !/www|http/i.test(web[0]))) out.website = web[0];
  if (!out.website && out.email && !/gmail|hotmail|yahoo|outlook|icloud|live\./i.test(out.email)) out.website = "www." + out.email.split("@")[1];
  const phones = [];
  for (const l of lines) {
    if (/@/.test(l)) continue;
    for (const m of l.match(/(?:\+|00)?\(?\d[\d\s().-]{7,}\d/g) || []) {
      const d = m.replace(/\D/g, ""); if (d.length < 8 || d.length > 15) continue;
      const before = l.slice(0, l.indexOf(m)); const n = normPhone(m);
      phones.push({ n, fax: /fax|ف/i.test(before), mob: /^\+(9715|9665|201)/.test(n) || /mob|cell|m[:.]|whatsapp|جوال|موبايل/i.test(l) });
    }
  }
  const good = phones.filter((p) => !p.fax).sort((a, b) => b.mob - a.mob);
  if (good[0]) out.phone = good[0].n; if (good[1] && good[1].n !== good[0].n) out.phone2 = good[1].n;
  const coRe = /\b(l\.?\s?l\.?\s?c|llc|fze|fzco|fz-?llc|dmcc|ltd|limited|inc|group|trading|company|co\.|corp|holding|industries|solutions|technologies|services|consult\w*|establishment|est\.?)\b|ش\.?ذ\.?م\.?م|شركة|مؤسسة/i;
  const tiRe = /\b(ceo|cfo|coo|cto|cio|cmo|chief|founder|owner|partner|president|vice|vp|director|head|manager|lead|officer|engineer|consultant|executive|specialist|accountant|sales|marketing|operations|procurement|purchas\w*|analyst|coordinator|supervisor|architect|developer|advisor|representative|gm|md)\b|مدير|رئيس|مهندس|مسؤول|محاسب|مستشار/i;
  const junk = (l) => /@|www\.|https?:|\.com|\.ae|\d{4,}|p\.?o\.? ?box|street|road|tower|floor|office|building|dubai|abu dhabi|sharjah|ajman|uae|u\.a\.e|saudi|tel|phone|mob|fax|ص\.ب|دبي|الشارقة|أبوظبي/i.test(l);
  const co = lines.find((l) => coRe.test(l) && !junk(l)); if (co) out.company = co;
  const ti = lines.find((l) => tiRe.test(l) && l !== co && !junk(l) && l.length < 60); if (ti) out.title = ti;
  const nm = lines.find((l) => l !== co && l !== ti && !junk(l) && !coRe.test(l) && !tiRe.test(l) &&
    (/^[A-Z][a-zA-Z'’.-]+(?: [A-Z][a-zA-Z'’.-]+){1,3}$/.test(l) || /^[A-Z'’.-]{2,}(?: [A-Z'’.-]{2,}){1,3}$/.test(l) || /^[\u0600-\u06FF ]{5,30}$/.test(l)));
  if (nm) { const cap = (w) => /^[A-Z'’.-]+$/.test(w) && w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w; const p = nm.split(" "); out.first_name = cap(p[0]); out.last_name = p.slice(1).map(cap).join(" "); }
  if (!out.company && out.website) { const dom = out.website.replace(/^(https?:\/\/)?(www\.)?/i, "").split(".")[0]; out.company = dom.charAt(0).toUpperCase() + dom.slice(1); }
  return out;
}

// ---------------------------------------------------------------- images
export const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
export function canvasOf(img, max) {
  const s = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const c = document.createElement("canvas"); c.width = Math.round((img.naturalWidth || img.width) * s); c.height = Math.round((img.naturalHeight || img.height) * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c;
}
export const toBlob = (canvas, type = "image/jpeg", q = 0.88) => new Promise((r) => canvas.toBlob(r, type, q));

/** Average colour of the opaque pixels of a cut-out — used to build a backdrop that matches the person. */
function tones(cut) {
  const c = canvasOf(cut, 120), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  return n ? [r / n, g / n, b / n] : [200, 205, 195];
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
const rgb = (a) => `rgb(${a.join(",")})`;

/**
 * Compose a profile photo: cut-out person on a soft backdrop taken from their own tones, with a light glow
 * and a soft shadow, sitting at the bottom with headroom for the name. Returns {main (jpeg 660x820), thumb (jpeg 300x300)}.
 */
export async function composePortrait(cutImg, { layout = "framed" } = {}) {
  const W = layout === "full" ? 780 : 660, H = layout === "full" ? 1688 : 820;
  const t = tones(cutImg), light = mix(t, [250, 247, 241], 0.86), deep = mix(t, [207, 214, 196], 0.62);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, rgb(light)); lg.addColorStop(1, rgb(deep)); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  const rg = g.createRadialGradient(W / 2, H * 0.5, 10, W / 2, H * 0.5, W * 0.6); rg.addColorStop(0, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // trim transparent rows above the head
  const src = canvasOf(cutImg, 1400), sd = src.getContext("2d").getImageData(0, 0, src.width, src.height).data; let top = 0;
  outer: for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (sd[(y * src.width + x) * 4 + 3] > 40) { top = y; break outer; }
  const sw = src.width, sh = src.height - top;
  const scale = layout === "full" ? (W * 1.45) / sw : Math.min((W * 0.92) / sw, (H * 0.66) / sh);
  const dw = sw * scale, dh = sh * scale, dx = (W - dw) / 2, dy = H - dh;
  g.save(); g.filter = "blur(18px)"; g.globalAlpha = 0.22; g.drawImage(src, 0, top, sw, sh, dx + 12, dy + 14, dw, dh); g.restore();
  g.drawImage(src, 0, top, sw, sh, dx, dy, dw, dh);
  const main = await toBlob(c, "image/jpeg", 0.88);
  // square face thumbnail for contacts / Wallet
  const tc = document.createElement("canvas"); tc.width = tc.height = 300; const tg = tc.getContext("2d");
  const side = Math.min(dw * 0.62, H - dy); tg.drawImage(c, W / 2 - side / 2, Math.max(0, dy - side * 0.04), side, side, 0, 0, 300, 300);
  const thumb = await toBlob(tc, "image/jpeg", 0.85);
  return { main, thumb };
}

/** Plain crop when no cut-out is available: centre-crop to the frame, keep the person's own background. */
export async function cropPortrait(img, layout = "framed") {
  const W = layout === "full" ? 780 : 660, H = layout === "full" ? 1688 : 820;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  g.drawImage(img, (W - dw) / 2, (H - dh) * 0.35, dw, dh);
  const tc = document.createElement("canvas"); tc.width = tc.height = 300; const side = Math.min(img.naturalWidth, img.naturalHeight);
  tc.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, 0, side, side, 0, 0, 300, 300);
  return { main: await toBlob(c), thumb: await toBlob(tc) };
}

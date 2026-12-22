// Wasla dashboard: sign-in, onboarding, card editor, scanner, leads, team, events, settings.
import { cardLink, joinLink, appLink, BASE, sb, FN, photoUrl, h, $, $$, toast, waLink, digits, qrSvg, qrPng, download, leadVcard, parseCard, loadImg, canvasOf, toBlob, composePortrait, cropPortrait } from "./lib.js?v=17";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js?v=16";
import { FIELDS, FIELD, GROUPS, icon as fIcon, linkHref } from "./fields.js?v=1";

// Bot check on sign-in, sign-up and password reset (Cloudflare Turnstile, free).
// Empty = off. To turn on: paste the Turnstile site key here, then switch on
// "CAPTCHA protection" (Turnstile + secret key) in Supabase → Authentication → Attack Protection.
const TURNSTILE_SITEKEY = "0x4AAAAAAG8yr0hnBYWoNWKu";

const S = { user: null, org: null, role: "member", card: null, settings: null, events: [], fx: {} };
const isAdmin = () => S.role === "owner" || S.role === "admin";
const cardUrl = (slug = S.card?.slug) => cardLink(slug);
const app = () => $("#app");
const ICON = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.8 7.4-4.4M8.3 13.2l7.4 4.4"/></svg>',
  integrations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M10 6.5h4a3 3 0 0 1 3 3V14M14 17.5h-4a3 3 0 0 1-3-3V10"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M15 10h3M15 13h3"/></svg>',
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/></svg>',
  leads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c1.8.6 3 2.4 3.5 5"/></svg>',
  team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M7 20c.6-3 2.6-5 5-5s4.4 2 5 5M1.5 18c.4-1.8 1.6-3 3.5-3M22.5 18c-.4-1.8-1.6-3-3.5-3"/></svg>',
  events: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  owner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
};
const NAV = [["home", "Home"], ["card", "My card"], ["share", "Share"], ["scan", "Scan"], ["leads", "Leads"], ["team", "Team", 1], ["events", "Events", 1], ["integrations", "Integrations", 1], ["settings", "Settings"], ["owner", "Wasla admin", 2]];
const STATUS = { new: ["New", "yel"], contacted: ["Contacted", "sky"], hot: ["Hot", "hot"], won: ["Won", "ok"], lost: ["Lost", "warn"] };
const INTS = ["Our services", "Partnership", "Pricing", "A demo", "Careers"];
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const initials = (a = "", b = "") => ((a[0] || "") + (b[0] || "")).toUpperCase() || "•";
const RANK = { free: 0, premium: 1, pro: 2, business: 3, teams: 3, odoo: 3, enterprise: 4 };
const rank = () => RANK[S.org?.plan] ?? 0;
const PLAN_NAME = { premium: "Premium", pro: "Pro", business: "Business" };
const NEED = { cards: ["premium", "more than one card"], colour: ["premium", "your own brand colour"], layout: ["premium", "this layout"], logo: ["premium", "your company logo"],
  cover: ["premium", "a cover photo"], studio: ["premium", "the studio photo finish"], contacts: ["premium", "more than 50 contacts"], integrations: ["pro", "integrations (Odoo, Zapier, Make, n8n)"],
  export: ["pro", "contact exports"], team: ["business", "team members"], events: ["business", "events"] };
const lockIcon = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const lockBadge = (need) => h("span", { class: "lockb", html: lockIcon + " " + PLAN_NAME[NEED[need][0]] });
function upgrade(need) {
  const [plan, what] = NEED[need] || NEED.cards; const name = PLAN_NAME[plan];
  const perks = { premium: ["Up to 5 cards", "Your logo, brand colour and every layout", "Cover photo and studio photo finish", "Unlimited contacts", "No Wasla branding"],
    pro: ["Everything in Premium", "Odoo CRM, Zapier, Make and n8n", "Export to Excel, Google and Outlook", "Follow-up templates and notes"],
    business: ["Everything in Pro", "Your whole team on one dashboard", "Events with hall and stand", "Company branding on every card"] }[plan];
  openDrawer(h("div", { class: "form upsell", style: { marginTop: "44px" } },
    h("span", { class: "lockb big", html: lockIcon + " " + name }),
    h("h2", {}, `Upgrade to ${name} for ${what}`),
    h("p", { class: "muted" }, `You're on the Free plan. ${name} unlocks:`),
    h("div", { class: "ul" }, perks.map((x) => h("div", {}, x))),
    h("a", { class: "btn dark", href: `https://waslacard.com/?plan=${plan}#order`, target: "_blank", rel: "noopener" }, `Upgrade to ${name}`),
    h("a", { class: "btn soft", href: "https://waslacard.com/#pricing", target: "_blank", rel: "noopener" }, "Compare plans")));
}
const errMsg = (e) => { if (e?.code === "weak_password" || /password should/i.test(e?.message || "")) return "Use at least 8 characters with letters and numbers."; const m = /^upgrade_required:(\w+)/.exec(e?.message || ""); if (m) { upgrade(m[1]); return `That needs the ${PLAN_NAME[(NEED[m[1]] || NEED.cards)[0]]} plan.`; } return ({ slug_taken: "That link is taken — try another.", invite_invalid: "This invite link has expired or was already used.", no_seats: "This team has no free seats. Ask the owner to add one.", "not signed in": "Please sign in again." }[e?.message] || (/captcha/i.test(e?.message || "") ? "The security check didn't pass. Please try again." : "") || (/rate limit|too many/i.test(e?.message || "") ? "Too many attempts. Please wait a few minutes and try again." : "") || e?.message || "Something went wrong."); };

// In-app links ("#leads") must switch views, not follow the page's <base> to the landing page.
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a[href]"); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target) return;
  const u = new URL(a.href, location.href); if (u.origin + u.pathname !== location.origin + location.pathname || !u.hash) return;
  e.preventDefault(); if (location.hash !== u.hash) location.hash = u.hash; else route();
});

// ---------------------------------------------------------------- boot
const joinCode = (location.pathname.match(/\/join\/([a-f0-9]{6,40})/) || [])[1] || new URLSearchParams(location.search).get("join") || sessionStorage.getItem("wl-join");
if (joinCode) sessionStorage.setItem("wl-join", joinCode);

sb.auth.onAuthStateChange((ev, session) => {
  if (ev === "PASSWORD_RECOVERY") return resetPassword();
  if (ev === "SIGNED_OUT") { S.user = null; S.org = null; authView(); }
  if (ev === "SIGNED_IN" && !S.user && session) boot(session);
});
(async () => { const { data } = await sb.auth.getSession(); data.session ? boot(data.session) : authView(); })();

function offline(retry, e) {
  app().replaceChildren(h("div", { class: "auth" }, h("div", { class: "panel", style: { maxWidth: "420px", textAlign: "center", padding: "30px" } },
    h("h2", { style: { margin: "0 0 8px" } }, "Can't reach Wasla right now"),
    h("p", { class: "muted" }, /fetch|network|timeout/i.test(e?.message || "") ? "Check your internet connection, then try again." : "Something went wrong on our side. Please try again in a moment."),
    h("button", { class: "btn dark", style: { marginTop: "14px" }, onclick: retry }, "Try again"))));
}
async function boot(session) {
  S.user = session.user;
  const { data: mem, error: memErr } = await sb.from("members").select("org_id, role, orgs(*)").eq("user_id", S.user.id).limit(1);
  // A failed request is not the same as "no workspace yet": never send a signed-in person to set-up because the network dropped.
  if (memErr) return offline(() => boot(session), memErr);
  if (!mem?.length) return onboard();
  S.org = mem[0].orgs; S.role = mem[0].role;
  const [{ data: card }, { data: st }, { data: ev }, { data: pa }, { data: os }] = await Promise.all([
    sb.from("cards").select("*").eq("org_id", S.org.id).eq("user_id", S.user.id).order("created_at"),
    sb.from("org_settings").select("*").eq("org_id", S.org.id).maybeSingle(),
    sb.from("events").select("*").eq("org_id", S.org.id).order("starts_on", { ascending: false }),
    sb.rpc("is_platform_admin"), sb.rpc("org_status", { p_org: S.org.id }),
  ]);
  S.platform = pa === true; S.suspended = !!os?.suspended;
  S.cards = card || []; let pick = null; try { pick = localStorage.getItem("wl-card"); } catch {}
  S.card = S.cards.find((c) => c.id === pick) || S.cards[0] || null; S.settings = st || {}; S.events = ev || [];
  sessionStorage.removeItem("wl-join");
  if (/\/join\/|[?&]join=/.test(location.pathname + location.search)) history.replaceState(null, "", appLink());
  checkFunctions();
  shell(); window.addEventListener("hashchange", route); route();
}
async function checkFunctions() {
  const ping = async (n, q = "?check=1") => { try { const r = await fetch(FN(n) + q, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }); return r.status === 204; } catch { return false; } };
  [S.fx.wallet, S.fx.enhance] = await Promise.all([ping("wallet-pass"), ping("enhance")]);
}

// ---------------------------------------------------------------- auth
let tsWidget = null, tsToken = "";
const loadTurnstile = () => window.turnstile ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = ok; s.onerror = no; document.head.append(s);
});
function captchaBox() {
  if (!TURNSTILE_SITEKEY) return null;
  const box = h("div", { class: "captcha" }); tsToken = "";
  loadTurnstile().then(() => { tsWidget = turnstile.render(box, { sitekey: TURNSTILE_SITEKEY, appearance: "interaction-only", callback: (t) => { tsToken = t; }, "expired-callback": () => { tsToken = ""; }, "error-callback": () => { tsToken = ""; } }); }).catch(() => {});
  return box;
}
async function captchaToken() {
  if (!TURNSTILE_SITEKEY) return undefined;
  for (let i = 0; i < 40 && !tsToken; i++) await new Promise((r) => setTimeout(r, 250));
  const t = tsToken; tsToken = ""; try { turnstile.reset(tsWidget); } catch {}
  return t || undefined;
}
const QS = new URLSearchParams(location.search);
const PREFILL = { name: QS.get("name") || "", email: QS.get("email") || "", phone: QS.get("phone") || "", company: QS.get("company") || "", ref: QS.get("ref") || "" };
if (PREFILL.ref) try { localStorage.setItem("wl-ref", PREFILL.ref); } catch {}
function authView(mode = joinCode || location.hash === "#signup" || QS.has("signup") ? "up" : "in") {
  const err = h("div", { class: "small", style: { color: "var(--bad)" }, hidden: true });
  const email = h("input", { type: "email", autocomplete: "email", required: true, placeholder: "you@company.com", value: PREFILL.email || null });
  const pass = h("input", { type: "password", autocomplete: mode === "up" ? "new-password" : "current-password", required: true, minlength: 8, placeholder: mode === "up" ? "8+ characters, letters and numbers" : "Your password" });
  const btn = h("button", { class: "btn dark", type: "submit" }, mode === "up" ? "Create account" : "Sign in");
  const f = h("form", { class: "form" },
    h("label", { class: "f" }, "Work email", email), h("label", { class: "f" }, "Password", pass), captchaBox(), err, btn,
    mode === "in" ? h("button", { type: "button", class: "small muted", onclick: forgot }, "Forgot password?") : null);
  async function forgot() {
    if (!email.value) { err.hidden = false; err.textContent = "Type your email first."; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email.value, { redirectTo: appLink(), captchaToken: await captchaToken() });
    if (error) { err.hidden = false; err.textContent = errMsg(error); return; }
    toast("Check your email for a reset link.");
  }
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true; btn.disabled = true;
    const captcha = await captchaToken();
    const r = mode === "up" ? await sb.auth.signUp({ email: email.value, password: pass.value, options: { captchaToken: captcha, emailRedirectTo: joinCode ? joinLink(joinCode) : appLink(), data: { full_name: PREFILL.name || undefined, company: PREFILL.company || undefined, phone: PREFILL.phone || undefined, ref: (() => { try { return localStorage.getItem("wl-ref") || undefined; } catch { return undefined; } })() } } })
                            : await sb.auth.signInWithPassword({ email: email.value, password: pass.value, options: { captchaToken: captcha } });
    btn.disabled = false;
    if (r.error) { err.hidden = false; err.textContent = errMsg(r.error); return; }
    if (mode === "up" && !r.data.session) app().replaceChildren(h("div", { class: "auth" }, h("div", { class: "panel" }, h("h2", {}, "Check your inbox"), h("p", { class: "muted" }, `We sent a confirmation link to ${email.value}. Open it on this device to continue.`))));
  };
  const eye = h("button", { type: "button", class: "eye", "aria-label": "Show password", onclick: () => { const show = pass.type === "password"; pass.type = show ? "text" : "password"; eye.setAttribute("aria-label", show ? "Hide password" : "Show password"); eye.classList.toggle("on", show); },
    html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' });
  // Google / Apple / Microsoft: a button shows only when that provider is switched on in Supabase Auth.
  const PROV = [["google", "Google", '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>'],
    ["apple", "Apple", '<svg viewBox="0 0 24 24" width="18" height="18" fill="#000"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8s2.3-1.3 3.1-2.5c1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3.1 1.1 0 2.2-.6 2.9-1.4z"/></svg>'],
    ["azure", "Microsoft", '<svg viewBox="0 0 24 24" width="17" height="17"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>']];
  const social = h("div", { class: "social", hidden: true });
  const oauth = async (prov) => {
    const { error } = await sb.auth.signInWithOAuth({ provider: prov, options: { redirectTo: joinCode ? joinLink(joinCode) : appLink(), ...(prov === "azure" ? { scopes: "email openid profile" } : {}) } });
    if (error) { err.hidden = false; err.textContent = error.message; }
  };
  (async () => {
    try {
      S.providers = S.providers || (await (await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })).json()).external || {};
      const on = PROV.filter(([k]) => S.providers[k]);
      if (on.length) { social.hidden = false; social.replaceChildren(h("div", { class: "orline" }, h("span", {}, "or continue with")),
        h("div", { class: "sbtns" }, on.map(([k, n, ic]) => h("button", { type: "button", class: "sbtn", "aria-label": `Continue with ${n}`, title: `Continue with ${n}`, onclick: () => oauth(k), html: ic + `<span>${n}</span>` })))); }
    } catch {}
  })();
  f.replaceChildren(
    h("label", { class: "f" }, "Your email", email),
    h("label", { class: "f" }, h("span", { class: "row", style: { justifyContent: "space-between" } }, mode === "up" ? "Create password" : "Password", mode === "in" ? h("button", { type: "button", class: "linkbtn", onclick: forgot }, "Forgot password?") : null), h("div", { class: "pw" }, pass, eye)),
    err, btn, social);
  const title = joinCode ? "Join your team" : mode === "up" ? "Create an account" : "Welcome back";
  const sub = joinCode ? "Create your account to get your team card." : mode === "up" ? "Get your free digital business card — share it with a tap, scan paper cards and follow up on WhatsApp." : "Sign in to your cards, contacts and follow-ups.";
  app().replaceChildren(h("div", { class: "auth2" }, h("div", { class: "authcard" },
    h("aside", { class: "aaside" }, h("i", { class: "m1" }), h("i", { class: "m2" }), h("i", { class: "m3" }), h("i", { class: "m4" }),
      h("a", { class: "brand", href: "./", style: { padding: 0 } }, h("img", { src: "assets/mark.svg?v=2", alt: "" }), "wasla"),
      h("div", { class: "acopy" }, h("span", {}, "You can easily"), h("p", {}, "Share your card in one tap and follow up every lead in seconds."))),
    h("main", { class: "aform" }, h("div", { class: "ainner" },
      h("span", { class: "ast", "aria-hidden": "true" }, "✳"),
      h("h1", {}, title), h("p", { class: "muted" }, sub),
      f,
      h("p", { class: "aswitch small" }, mode === "up" ? "Already have an account? " : "New to Wasla? ",
        h("button", { type: "button", class: "linkbtn", onclick: () => authView(mode === "up" ? "in" : "up") }, mode === "up" ? "Sign in" : "Create an account")))))));
}
function resetPassword() {
  const p = h("input", { type: "password", minlength: 8, autocomplete: "new-password" });
  app().replaceChildren(h("div", { class: "auth" }, h("form", { class: "panel form", onsubmit: async (e) => {
    e.preventDefault(); const { error } = await sb.auth.updateUser({ password: p.value }); if (error) return toast(error.message);
    toast("Password updated"); location.href = appLink(); } }, h("h2", {}, "Set a new password"), h("label", { class: "f" }, "New password", p), h("button", { class: "btn dark" }, "Save"))));
}

// ---------------------------------------------------------------- onboarding
async function onboard() {
  let inv = null;
  if (joinCode) { const { data } = await sb.rpc("invite_info", { p_code: joinCode }); inv = data; if (!inv) { sessionStorage.removeItem("wl-join"); toast("That invite link has expired."); } }
  const meta = S.user.user_metadata || {};
  const fld = (name, label, v = "", extra = {}) => h("label", { class: "f" }, label, h("input", { name, value: v, ...extra }));
  const slugIn = h("input", { name: "slug", required: true, pattern: "[a-z0-9-]{3,40}", placeholder: "your-name" });
  const hint = h("div", { class: "small muted" }, cardLink("…").replace(/^https?:\/\//, ""));
  let t; slugIn.oninput = () => { slugIn.value = slugIn.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"); clearTimeout(t); t = setTimeout(checkSlug, 350); };
  async function checkSlug() { const s = slugIn.value; if (s.length < 3) return; const { data } = await sb.rpc("slug_available", { p_slug: s }); hint.textContent = `${cardLink(s).replace(/^https?:\/\//, "")} — ${data ? "available ✓" : "taken, try another"}`; hint.style.color = data ? "var(--ok)" : "var(--bad)"; }
  const f = h("form", { class: "form" },
    inv ? null : fld("org", "Company", meta.company || "", { required: true, autocomplete: "organization" }),
    h("div", { class: "two" }, fld("first", "First name", (meta.full_name || "").split(" ")[0] || "", { required: true, autocomplete: "given-name" }), fld("last", "Last name", (meta.full_name || "").split(" ").slice(1).join(" "), { autocomplete: "family-name" })),
    fld("title", "Job title", "", { autocomplete: "organization-title" }),
    h("label", { class: "f" }, "Your card link", slugIn), hint,
    h("button", { class: "btn dark", type: "submit" }, inv ? `Join ${inv.org}` : "Create my card"));
  f.first.oninput = f.last.oninput = () => { if (!slugIn.dataset.touched) { slugIn.value = `${f.first.value}-${f.last.value}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); clearTimeout(t); t = setTimeout(checkSlug, 350); } };
  slugIn.addEventListener("keydown", () => (slugIn.dataset.touched = 1));
  if (f.first.value && !slugIn.value) { f.first.oninput(); }
  f.onsubmit = async (e) => {
    e.preventDefault(); const b = $("button[type=submit]", f); b.disabled = true;
    const args = { p_slug: slugIn.value, p_first: f.first.value.trim(), p_last: f.last.value.trim(), p_title: f.title.value.trim(), p_email: S.user.email };
    const { error } = inv ? await sb.rpc("accept_invite", { p_code: joinCode, ...args }) : await sb.rpc("create_workspace", { p_org: f.org.value.trim(), ...args });
    b.disabled = false; if (error) return toast(errMsg(error));
    if (meta.phone) await sb.from("cards").update({ phone: meta.phone, whatsapp: meta.phone }).eq("user_id", S.user.id).eq("slug", slugIn.value);
    sessionStorage.setItem("wl-new", "1"); location.hash = "#card";
    const { data } = await sb.auth.getSession(); boot(data.session);
  };
  app().replaceChildren(h("div", { class: "auth" }, h("div", { class: "panel" },
    h("div", { class: "brand", style: { padding: 0 } }, h("img", { src: "assets/mark.svg?v=2", alt: "" }), "wasla"),
    h("h2", { style: { fontSize: "26px", fontWeight: 400 } }, inv ? `You're invited to ${inv.org}` : "Set up your card"),
    h("p", { class: "muted small" }, "You can change all of this later."), f,
    h("button", { class: "small muted", onclick: () => sb.auth.signOut() }, "Sign out"))));
}

// ---------------------------------------------------------------- shell & router
function shell() {
  const items = NAV.filter(([, , adm]) => !adm || (adm === 2 ? S.platform : isAdmin()));
  const link = ([k, label]) => h("a", { href: appLink("#" + k), "data-k": k, class: k === "scan" ? "scanbtn" : "" , html: ICON[k] + `<span>${label}</span>` });
  app().replaceChildren(h("div", { class: "shell" },
    h("nav", { class: "side" }, h("div", { class: "brand" }, h("img", { src: "assets/mark.svg?v=2", alt: "" }), "wasla"), items.map(link), h("div", { class: "grow" }),
      h("a", { href: cardUrl(), target: "_blank", rel: "noopener", html: ICON.card + "<span>View my card ↗</span>" }),
      h("div", { class: "who" }, h("b", { style: { color: "var(--ink)", fontWeight: 500 } }, S.org.name), h("br"), S.user.email)),
    h("main", { id: "view" }),
    h("nav", { class: "tabbar" }, ["home", "card", "scan", "leads", "settings"].map((k) => link(NAV.find((n) => n[0] === k))))));
}
const VIEWS = { home, card: cardView, share, scan, leads, team, events, integrations, settings, owner };
function route() {
  let k = (location.hash || "#home").slice(1).split("?")[0]; if (!VIEWS[k] || (["team", "events", "integrations"].includes(k) && !isAdmin()) || (k === "owner" && !S.platform)) k = "home";
  $$("nav a[data-k]").forEach((a) => a.classList.toggle("on", a.dataset.k === k)); closeDrawer();
  const v = $("#view"); v.replaceChildren(h("div", { class: "empty" }, h("span", { class: "spin" }))); window.scrollTo(0, 0); VIEWS[k](v);
}
const suspendedNote = () => S.suspended ? h("div", { class: "panel usage full", style: { marginBottom: "14px" } }, h("b", { style: { fontWeight: 500 } }, "This workspace is suspended"), h("div", { class: "small muted" }, "Your cards don't open and new contacts aren't received. Please contact Wasla support to restore it.")) : null;
const header = (title, sub, ...actions) => h("div", {}, suspendedNote(), h("div", { class: "hd" }, h("div", {}, h("h1", {}, title), sub ? h("p", { class: "muted small", style: { marginTop: "4px" } }, sub) : null), h("div", { class: "row" }, actions)));
function openDrawer(...kids) { $("#drawer").replaceChildren(h("button", { class: "btn soft sm", style: { float: "right" }, onclick: closeDrawer }, "Close"), ...kids); $("#drawer").classList.add("on"); $("#scrim").classList.add("on"); }
function closeDrawer() { $("#drawer").classList.remove("on"); $("#scrim").classList.remove("on"); }
$("#scrim").onclick = closeDrawer;

// ---------------------------------------------------------------- home
async function home(v) {
  let usage = null; if (rank() < 1) { const { data } = await sb.rpc("plan_usage", { p_org: S.org.id }); usage = data; }
  const { data: st, error } = await sb.rpc("org_stats", { p_org: S.org.id, p_from: new Date(Date.now() - 30 * 864e5).toISOString() });
  if (error) return v.replaceChildren(h("p", {}, errMsg(error)));
  const { data: recent } = await sb.from("leads").select("id,first_name,last_name,company,source,status,created_at").eq("org_id", S.org.id).order("created_at", { ascending: false }).limit(6);
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); const r = (st.by_day || []).find((x) => x.day === d); days.push({ d, n: r ? r.swap + r.scan + r.qr : 0 }); }
  const max = Math.max(1, ...days.map((x) => x.n)), week = days.slice(-7).reduce((a, x) => a + x.n, 0);
  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const fp = pct(st.followed, st.leads), C = 2 * Math.PI * 54;
  const views = st.views || 0, saves = st.saves || 0, leads = st.leads || 0, followed = st.followed || 0;
  const seg = (cls, label, val, w) => h("div", { class: cls, style: { flex: `${Math.max(1, w)} 1 0` } }, h("label", {}, label), h("span", {}, String(val)));
  const card = S.card || {};
  const usageBar = usage ? h("div", { class: "panel usage" + (usage.contacts >= 50 ? " full" : "") },
    h("div", { class: "row", style: { justifyContent: "space-between", alignItems: "center" } },
      h("div", {}, h("b", { style: { fontWeight: 500 } }, `Free plan · ${usage.contacts} of 50 contacts`),
        h("div", { class: "small muted" }, usage.missed > 0 ? `${usage.missed} ${usage.missed === 1 ? "person" : "people"} tried to send you their details after you reached the limit. Upgrade to keep receiving them.`
          : usage.contacts >= 40 ? "You're close to the Free limit. Upgrade for unlimited contacts." : "Upgrade for up to 5 cards, your brand colours and logo, and unlimited contacts.")),
      h("button", { class: "btn dark sm", onclick: () => upgrade("contacts") }, "Upgrade")),
    h("div", { class: "ubar" }, h("i", { style: { width: Math.min(100, usage.contacts * 2) + "%" } }))) : null;
  v.replaceChildren(suspendedNote(), usageBar,
    h("div", { class: "top" },
      h("div", {}, h("div", { class: "hd", style: { marginBottom: "14px" } }, h("h1", {}, `Welcome in, ${card.first_name || "there"}`)),
        h("div", { class: "funnel" }, seg("f1", "Card views", views, 3), seg("f2", "Saved", saves, 2), seg("f3", "New contacts", leads, 4), seg("f4", "Followed up", followed, 2))),
      h("div", { class: "bignums" },
        h("div", {}, h("b", {}, String(views)), h("span", { html: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>') + "Views" })),
        h("div", {}, h("b", {}, String(leads)), h("span", { html: ICON.leads + "Contacts" })),
        h("div", {}, h("b", {}, String(saves)), h("span", { html: ICON.card + "Saved" })))),
    h("div", { class: "hgrid" },
      h("div", { class: "pcard" }, card.photo_path ? h("img", { src: photoUrl(card.photo_path), alt: "" }) : h("div", { class: "ini" }, initials(card.first_name, card.last_name)),
        h("div", { class: "ov" }, h("div", {}, h("b", {}, `${card.first_name || ""} ${card.last_name || ""}`.trim()), h("small", {}, card.title || "")), h("a", { href: "#", onclick: (e) => { e.preventDefault(); shareSheet(); } }, "Share card"))),
      h("div", { class: "panel" }, h("div", { class: "ptitle" }, h("h3", {}, "Contacts"), h("a", { href: appLink("#leads"), html: "↗" })),
        h("div", { class: "row", style: { gap: "8px", alignItems: "baseline" } }, h("div", { class: "bignum" }, String(week)), h("span", { class: "small muted" }, "this week")),
        h("div", { class: "pbars" }, days.map((x, i) => h("i", { class: (i === days.length - 1 ? "today " : "") + (x.n ? "" : "zero"), title: `${x.d}: ${x.n}` }, h("b", { style: { height: Math.max(6, (x.n / max) * 100) + "%" } }))))),
      h("div", { class: "panel" }, h("div", { class: "ptitle" }, h("h3", {}, "Follow-up rate"), h("a", { href: appLink("#leads"), html: "↗" })),
        h("div", { class: "ring", html: `<svg viewBox="0 0 120 120"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f3dff"/><stop offset=".35" stop-color="#7a6bff"/><stop offset=".65" stop-color="#ff9fd6"/><stop offset="1" stop-color="#ff7a45"/></linearGradient></defs><circle cx="60" cy="60" r="54" fill="none" stroke="#e2e3e8" stroke-width="9" stroke-dasharray="2 4"/><circle cx="60" cy="60" r="54" fill="none" stroke="url(#rg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(fp / 100) * C} ${C}"/></svg>` },
          h("div", {}, h("div", {}, h("b", {}, fp + "%"), h("small", {}, `${followed} of ${leads} thanked`)))),
        h("div", { class: "row", style: { justifyContent: "center", marginTop: "10px" } }, h("a", { class: "btn yel sm", href: appLink("#scan") }, "Scan a card"))),
      h("div", { class: "panel char" }, h("div", { class: "ptitle" }, h("h3", {}, "Latest contacts"), h("span", { class: "bignum", style: { fontSize: "28px", margin: 0 } }, `${recent?.filter((l) => l.status !== "new").length || 0}/${recent?.length || 0}`)),
        recent?.length ? h("div", { class: "list", style: { marginTop: "8px" } }, recent.map((l) => h("div", { class: "li", style: { cursor: "pointer" }, onclick: () => openLead(l.id) },
          h("div", { class: "av" }, initials(l.first_name, l.last_name)),
          h("div", { class: "t" }, h("b", {}, `${l.first_name} ${l.last_name}`.trim() || l.company || "Contact"), h("span", {}, [l.company, fmtDate(l.created_at)].filter(Boolean).join(" · "))),
          h("span", { class: "ck" + (l.status !== "new" ? " on" : "") }, "✓"))))
          : h("p", { class: "small muted", style: { marginTop: "12px" } }, "No contacts yet. Share your card or scan a paper card."))),
    st.interests?.length || (isAdmin() && st.reps?.length > 1) ? h("div", { class: "grid g2", style: { marginTop: "14px" } },
      st.interests?.length ? h("div", { class: "panel" }, h("div", { class: "sec" }, "What they asked about"), h("div", { class: "list" }, st.interests.map((i) => h("div", { class: "li" }, h("div", { class: "t" }, h("b", {}, i.name)), h("span", { class: "chip yel" }, i.n))))) : h("div"),
      isAdmin() && st.reps?.length > 1 ? h("div", { class: "panel" }, h("div", { class: "sec" }, "Team"), h("div", { class: "list" }, st.reps.map((r) => h("div", { class: "li" }, h("div", { class: "t" }, h("b", {}, r.name)), h("span", { class: "chip" }, r.n))))) : null) : null);
}
function leadRow(l) {
  const [s, cls] = STATUS[l.status] || STATUS.new;
  return h("div", { class: "li", style: { cursor: "pointer" }, onclick: () => openLead(l.id) }, h("div", { class: "av" }, initials(l.first_name, l.last_name)),
    h("div", { class: "t" }, h("b", {}, `${l.first_name} ${l.last_name}`.trim() || l.company || "Contact"), h("span", {}, [l.company, l.source === "scan" ? "Scanned card" : l.source === "swap" ? "Sent their details" : "Added", fmtDate(l.created_at)].filter(Boolean).join(" · "))),
    h("span", { class: "chip " + cls }, s));
}
// ---------------------------------------------------------------- my card editor
async function cardView(v) {
  if (S.card) { const { data: fresh } = await sb.from("cards").select("*").eq("id", S.card.id).maybeSingle(); if (fresh) { Object.assign(S.card, fresh); const i = S.cards.findIndex((x) => x.id === fresh.id); if (i >= 0) S.cards[i] = S.card; } }
  const c = S.card; if (!c) return v.replaceChildren(h("p", {}, "No card yet."));
  const first = sessionStorage.getItem("wl-new") === "1"; sessionStorage.removeItem("wl-new");
  const D = { ...c, links: Array.isArray(c.links) ? c.links.map((x) => ({ ...x })) : [] };
  let bust = Date.now();

  // ---------- live preview: the real card page, fed the draft on every keystroke
  const frame = h("iframe", { src: cardUrl() + (cardUrl().includes("?") ? "&" : "?") + "preview=" + Date.now(), title: "Card preview" });
  const sendDraft = () => { try { frame.contentWindow?.postMessage({ type: "wasla-draft", card: { ...D, org_name: S.org.name, org_logo: S.org.logo_path }, bust }, location.origin); } catch {} };
  window.removeEventListener("message", S.fx.onReady || (() => {})); S.fx.onReady = (e) => { if (e.origin === location.origin && e.data?.type === "wasla-ready") setTimeout(sendDraft, 300); };
  window.addEventListener("message", S.fx.onReady); frame.onload = () => setTimeout(sendDraft, 400);
  const phone = h("div", { class: "phonewrap" }, h("div", { class: "phone" }, frame), h("a", { class: "small muted", href: cardUrl(), target: "_blank", rel: "noopener", style: { textAlign: "center" } }, cardUrl().replace(/^https?:\/\//, "") + " ↗"));

  // ---------- autosave
  const saved = h("span", { class: "savestate" }, "All changes saved");
  let pending = {}, tmr;
  const save = async () => {
    clearTimeout(tmr); const patch = pending; pending = {}; if (!Object.keys(patch).length) return;
    if ("links" in patch) patch.links = D.links.filter((x) => String(x.v || "").trim()).map(({ t, v, l }) => (l ? { t, v: String(v).trim(), l } : { t, v: String(v).trim() }));
    if (patch.guide_url && !/^https:\/\//.test(patch.guide_url)) { saved.textContent = "Download link must start with https://"; return; }
    saved.textContent = "Saving…";
    const { data, error } = await sb.from("cards").update(patch).eq("id", c.id).select().single();
    if (error) { saved.textContent = "Not saved"; return toast(errMsg(error)); }
    Object.assign(c, data); saved.textContent = "All changes saved ✓";
  };
  const set = (k, val, now) => { D[k] = val; pending[k] = k === "links" ? true : val; sendDraft(); saved.textContent = "Editing…"; clearTimeout(tmr); tmr = setTimeout(save, now ? 0 : 800); };
  const txt = (k, label, attrs = {}) => h("label", { class: "f fl" }, label, h("input", { value: D[k] ?? "", oninput: (e) => set(k, e.target.value.trimStart()), ...attrs }));

  // ---------- 1. name
  const moreName = h("div", { class: "two", hidden: !D.name_ar }, txt("name_ar", "Name in Arabic", { dir: "rtl" }));
  const secName = h("section", { class: "bsec" },
    h("div", { class: "two" }, txt("first_name", "First name", { autocomplete: "given-name" }), txt("last_name", "Last name", { autocomplete: "family-name" })),
    h("p", { class: "small muted" }, "Required to create your card"),
    h("button", { type: "button", class: "btn soft sm", onclick: (e) => { moreName.hidden = !moreName.hidden; e.currentTarget.textContent = moreName.hidden ? "+ More name fields" : "− Fewer name fields"; } }, D.name_ar ? "− Fewer name fields" : "+ More name fields"),
    moreName);

  // ---------- 2. images
  const enhance = h("input", { type: "checkbox", checked: !!S.fx.enhance });
  const imgTile = (k, label, round) => {
    const has = D[k]; const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: (e) => e.target.files[0] && upload(k, e.target.files[0], tileEl) });
    const tileEl = h("div", { class: "imgtile" + (has ? " has" : "") + (round ? " round" : "") },
      has ? h("img", { src: photoUrl(k === "photo_path" ? D[k].replace(/\.(\w+)$/, ".vcf.jpg") : D[k], bust), alt: "", onerror: (e) => { e.target.onerror = null; e.target.src = photoUrl(D[k], bust); } }) : h("span", { class: "plus" }, "+"),
      h("span", { class: "lbl" }, label), file,
      !has && k !== "photo_path" && rank() < 1 ? lockBadge(k === "logo_path" ? "logo" : "cover") : null,
      h("button", { type: "button", class: "cover", "aria-label": (has ? "Change " : "Add ") + label, onclick: () => (k !== "photo_path" && rank() < 1 ? upgrade(k === "logo_path" ? "logo" : "cover") : file.click()) }),
      has ? h("button", { type: "button", class: "rm", "aria-label": "Remove " + label, onclick: () => { const old = D[k]; set(k, null, true); if (old) sb.storage.from("photos").remove(k === "photo_path" ? [old, old.replace(/\.(\w+)$/, ".vcf.jpg")] : [old]); tileEl.replaceWith(imgTile(k, label, round)); } }, "×") : null);
    return tileEl;
  };
  async function upload(k, fileObj, tileEl) {
    tileEl.classList.add("busy");
    try {
      const img = await loadImg(URL.createObjectURL(fileObj));
      let path, blobs = [];
      if (k === "photo_path") {
        if (Math.min(img.naturalWidth, img.naturalHeight) < 600) toast("This photo is quite small, so it may look blurry. A recent phone photo works best.");
        let out, studio = false;
        if (enhance.checked && S.fx.enhance) {
          const fd = new FormData(); fd.append("image", await toBlob(canvasOf(img, 1600)), "photo.jpg");
          const { data: sess } = await sb.auth.getSession();
          const r = await fetch(FN("enhance"), { method: "POST", headers: { Authorization: `Bearer ${sess.session.access_token}`, apikey: SUPABASE_ANON_KEY }, body: fd });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Enhance failed");
          out = await composePortrait(await loadImg(URL.createObjectURL(await r.blob())), { layout: D.layout }); studio = true;
        } else out = await cropPortrait(img, D.layout);
        path = `${S.org.id}/${c.id}/${studio ? "studio" : "photo"}-${Date.now()}.jpg`; blobs = [[path, out.main, "image/jpeg"], [path.replace(/\.jpg$/, ".vcf.jpg"), out.thumb, "image/jpeg"]];
      } else if (k === "logo_path") {
        path = `${S.org.id}/${c.id}/logo-${Date.now()}.png`; blobs = [[path, await toBlob(canvasOf(img, 600), "image/png"), "image/png"]];
      } else {
        const W = 1500, H = 750, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * s, hh = img.naturalHeight * s;
        cv.getContext("2d").drawImage(img, (W - w) / 2, (H - hh) / 2, w, hh);
        const webp = await toBlob(cv, "image/webp", 0.82), ok = webp && webp.type === "image/webp";
        path = `${S.org.id}/${c.id}/cover-${Date.now()}.${ok ? "webp" : "jpg"}`; blobs = [[path, ok ? webp : await toBlob(cv), ok ? "image/webp" : "image/jpeg"]];
      }
      for (const [p, b, type] of blobs) { const { error } = await sb.storage.from("photos").upload(p, b, { contentType: type, upsert: true }); if (error) throw error; }
      const old = D[k]; bust = Date.now(); set(k, path, true);
      if (old) sb.storage.from("photos").remove(k === "photo_path" ? [old, old.replace(/\.(\w+)$/, ".vcf.jpg")] : [old]);
      tileEl.replaceWith(imgTile(k, tileEl.querySelector(".lbl").textContent, k === "photo_path"));
      if (k === "cover_path" && !["classic", "banner"].includes(D.layout)) { set("layout", "banner", true); paintLayouts(); }
    } catch (e) {
      tileEl.classList.remove("busy"); const bad = e instanceof Event || /decode|load/i.test(e?.message || "");
      toast(bad ? "This image format can't be read here. Please choose a JPG or PNG." : "Couldn't upload: " + errMsg(e));
    }
  }
  const secImg = h("section", { class: "bsec" }, h("h3", {}, "Add images"),
    h("div", { class: "imgtiles" }, imgTile("logo_path", "Company logo"), imgTile("photo_path", "Profile picture", true), imgTile("cover_path", "Cover photo")),
    S.fx.enhance ? (rank() < 1 ? h("button", { type: "button", class: "row small linkrow", onclick: () => upgrade("studio") }, lockBadge("studio"), h("span", {}, "Studio finish for your profile picture"))
      : h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("span", { class: "switch" }, enhance, h("span")), h("span", {}, "Studio finish for your profile picture: remove the background and add a soft backdrop"))) : null);
  if (rank() < 1) enhance.checked = false;

  // ---------- 3. brand colour
  const COLORS = ["#f25c54", "#ff8a3d", "#f5b700", "#c8a15a", "#3bb143", "#14c8b4", "#1e9bff", "#3a5bff", "#9b51e0", "#e64fd0", "#2b2c31", "#a8b3bd"];
  const custom = h("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(D.accent) ? D.accent : "#3a5bff", oninput: (e) => pickColor(e.target.value) });
  const swRow = h("div", { class: "swrow" });
  const freeLock = rank() < 1;
  const paintColors = () => swRow.replaceChildren(
    freeLock ? h("button", { type: "button", class: "sw rainbow", title: "Custom colour", onclick: () => upgrade("colour") }) : h("label", { class: "sw rainbow" + (D.accent && !COLORS.includes(D.accent.toLowerCase()) ? " on" : ""), title: "Custom colour" }, custom),
    ...COLORS.map((col) => h("button", { type: "button", class: "sw" + (freeLock ? " locked" : "") + ((D.accent || "").toLowerCase() === col ? " on" : ""), style: { background: col }, title: col, onclick: () => (freeLock ? upgrade("colour") : pickColor(col)) })),
    freeLock ? lockBadge("colour") : null);
  const pickColor = (col) => { set("accent", col.toLowerCase()); paintColors(); paintLayouts(); };
  paintColors();
  const bgRow = h("div", { class: "swrow" }, THEME_SW.map(([k, a, b]) => h("button", { type: "button", title: k, class: "sw sm" + (D.theme === k ? " on" : ""), style: { background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }, onclick: (e) => { set("theme", k); $$(".sw.sm", bgRow).forEach((x) => x.classList.remove("on")); e.currentTarget.classList.add("on"); } })));
  const secColor = h("section", { class: "bsec" }, h("h3", {}, "Brand colour"), swRow,
    h("div", { class: "row", style: { gap: "10px", alignItems: "center" } }, h("span", { class: "small muted" }, "Page background"), bgRow));

  // ---------- 4. layout
  const layRow = h("div", { class: "layrow" });
  const paintLayouts = () => (layRow.style.setProperty("--acc", /^#[0-9a-f]{6}$/i.test(D.accent || "") ? D.accent : "#ff8a3d"), layRow.replaceChildren(...LAYOUTS.map(([k, n, svg]) => { const lk = rank() < 1 && !["framed", "classic"].includes(k);
    return h("button", { type: "button", class: "laytile" + (D.layout === k ? " on" : "") + (lk ? " locked" : ""), onclick: () => { if (lk) return upgrade("layout"); set("layout", k, true); paintLayouts(); } },
    h("span", { html: `<svg viewBox="0 0 48 60" width="64" height="80">${svg}</svg>` }), h("span", { class: "small" }, n), lk ? lockBadge("layout") : null); })));
  paintLayouts();
  const secLayout = h("section", { class: "bsec" }, h("h3", {}, "Layout"), D.photo_path || D.cover_path ? null : h("p", { class: "small muted" }, "Add a profile picture or cover photo to get the most from each layout."), layRow);

  // ---------- 5. your details + 6. add fields
  const shown = new Set(FIELDS.filter((f) => f.col && String(D[f.col] || "").trim()).map((f) => f.k));
  const list = h("div", { class: "flist" });
  const chipsWrap = h("div", {});
  const fieldRow = (f, i) => {
    const isLink = !f.col, it = isLink ? D.links[i] : null;
    const val = h("input", { value: isLink ? it.v : D[f.col] ?? "", placeholder: f.ph, type: f.type || "text", "aria-label": f.n,
      oninput: (e) => { if (isLink) { it.v = e.target.value; set("links", D.links); } else set(f.col, e.target.value.trimStart()); } });
    const lab = isLink ? h("input", { class: "lab", value: it.l || "", placeholder: f.n, "aria-label": "Label shown on the card", oninput: (e) => { it.l = e.target.value.slice(0, 40); if (!it.l) delete it.l; set("links", D.links); } }) : h("span", { class: "lab ro" }, f.n);
    return h("div", { class: "frow" }, h("span", { class: "fi", html: fIcon(f.k) }), h("div", { class: "fv" }, lab, val),
      isLink ? h("div", { class: "fmv" }, h("button", { type: "button", "aria-label": "Move up", disabled: i === 0, onclick: () => { [D.links[i - 1], D.links[i]] = [D.links[i], D.links[i - 1]]; set("links", D.links); paintList(); } }, "↑"),
        h("button", { type: "button", "aria-label": "Move down", disabled: i === D.links.length - 1, onclick: () => { [D.links[i + 1], D.links[i]] = [D.links[i], D.links[i + 1]]; set("links", D.links); paintList(); } }, "↓")) : null,
      h("button", { type: "button", class: "fx", "aria-label": "Remove " + f.n, onclick: () => { if (isLink) { D.links.splice(i, 1); set("links", D.links, true); } else { shown.delete(f.k); set(f.col, "", true); } paintList(); paintChips(); } }, "×"));
  };
  const paintList = () => {
    const cols = FIELDS.filter((f) => f.col && shown.has(f.k)).map((f) => fieldRow(f));
    const lnk = D.links.map((it, i) => fieldRow(FIELD[it.t] || FIELD.link, i));
    list.replaceChildren(...(cols.length + lnk.length ? [...cols, ...lnk] : [h("p", { class: "small muted" }, "Nothing added yet — pick fields below.")]));
  };
  const addField = (f) => {
    if (f.col) shown.add(f.k); else { D.links.push({ t: f.k, v: "" }); }
    paintList(); paintChips();
    const rows = $$(".frow", list); const target = f.col ? rows[FIELDS.filter((x) => x.col && shown.has(x.k)).findIndex((x) => x.k === f.k)] : rows[rows.length - 1];
    target?.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => $("input:not(.lab)", target)?.focus(), 250);
  };
  const paintChips = () => chipsWrap.replaceChildren(...GROUPS.map(([g, name]) => h("div", { class: "fgroup" }, h("h4", {}, name),
    h("div", { class: "fchips" }, FIELDS.filter((f) => f.g === g).map((f) => { const on = f.col && shown.has(f.k);
      return h("button", { type: "button", class: "fchip" + (on ? " on" : ""), disabled: on, onclick: () => addField(f) }, h("span", { class: "fi", html: fIcon(f.k) }), h("span", { class: "fn" }, f.n), h("span", { class: "fp" }, on ? "✓" : "+")); })))));
  paintList(); paintChips();
  const secFields = h("section", { class: "bsec" }, h("h3", {}, "Your details"), h("p", { class: "small muted" }, "These show on your card in this order. Tap × to remove one."), list);
  const secAdd = h("section", { class: "bsec" }, h("h3", {}, "Add fields"), chipsWrap);

  // ---------- 7. more settings
  const ta = (k, label, attrs = {}) => h("label", { class: "f" }, label, h("textarea", { rows: 3, oninput: (e) => set(k, e.target.value), ...attrs }, D[k] ?? ""));
  const evSel = h("select", { onchange: (e) => set("event_id", e.target.value || null, true) }, h("option", { value: "" }, "— none —"), S.events.filter((e) => e.active).map((e) => h("option", { value: e.id, selected: e.id === D.event_id }, e.name)));
  const secMore = h("details", { class: "bsec more" }, h("summary", {}, "More settings — Arabic, status, bio, event, download"),
    h("div", { class: "form", style: { marginTop: "14px" } },
      h("div", { class: "two" }, txt("title_ar", "Title in Arabic", { dir: "rtl" }), txt("company_ar", "Company in Arabic", { dir: "rtl" })),
      h("div", { class: "two" }, txt("status_line", "Status line", { placeholder: "At GITEX · Hall 5, Stand B12" }), txt("status_line_ar", "Status line in Arabic", { dir: "rtl" })),
      ta("bio", "Short bio"), ta("bio_ar", "Bio in Arabic", { dir: "rtl" }),
      h("div", { class: "two" }, h("label", { class: "f" }, "Event", evSel), txt("label", "Card name (only you see it)")),
      h("div", { class: "two" }, txt("guide_label", "Download button text", { placeholder: "Company profile (PDF)" }), txt("guide_url", "Download link (https://…)"))));

  // ---------- page
  const KIND = { business: "Business", personal: "Personal", event: "Event" };
  const switcher = h("select", { class: "cardsel", onchange: (e) => { if (e.target.value === "__new") { e.target.value = c.id; return newCard(); } save(); selectCard(e.target.value); } },
    S.cards.map((x) => h("option", { value: x.id, selected: x.id === c.id }, `${x.label || KIND[x.kind] || "Card"} · /${x.slug}`)), h("option", { value: "__new" }, "+ New card…"));
  const head = h("div", { class: "bhead" },
    h("div", {}, h("h1", {}, first ? "Create your first card" : "Design your card"), h("p", { class: "muted" }, first ? "Ready to design your card. Start by adding your name." : "Changes save automatically and show live on the phone.")),
    h("div", { class: "row" }, switcher, h("button", { class: "btn outline sm", onclick: shareSheet }, "Share"),
      S.cards.length > 1 ? h("button", { class: "btn danger sm", onclick: async () => { if (!confirm(`Delete the card /${c.slug}? Its link and QR stop working. Contacts you collected stay.`)) return;
        const { error } = await sb.from("cards").delete().eq("id", c.id); if (error) return toast(errMsg(error)); S.cards = S.cards.filter((x) => x.id !== c.id); selectCard(S.cards[0].id); } }, "Delete") : null));
  const bar = h("div", { class: "bbar" }, saved, first ? h("button", { class: "btn dark", onclick: async () => { await save(); location.hash = "#share?tab=wallet&welcome=1"; } }, "Continue →") : h("button", { class: "btn dark", onclick: async () => { await save(); toast("Saved"); } }, "Save"), h("a", { class: "btn outline", href: cardUrl(), target: "_blank", rel: "noopener" }, "Open card ↗"));
  v.replaceChildren(h("div", { class: "builder" }, phone, h("div", { class: "bform" }, head, secName, secImg, secColor, secLayout, secFields, secAdd, secMore, bar)));
  window.addEventListener("hashchange", save, { once: true }); window.addEventListener("pagehide", save, { once: true });
}

function selectCard(id) {
  S.card = S.cards.find((x) => x.id === id) || S.cards[0]; try { localStorage.setItem("wl-card", S.card.id); } catch {}
  $$('nav.side a[target=_blank]').forEach((a) => (a.href = cardUrl())); route();
}
function newCard() {
  if (rank() < 1 && S.cards.length >= 1) return upgrade("cards");
  const kinds = [["business", "Business", "Your work card with company, title and logo."], ["personal", "Personal", "Just you — no company details. Great for friends and networking."], ["event", "Event", "A card for one event, with its own link, stats and status line."]];
  let kind = "business";
  const tiles = kinds.map(([k, n, d]) => h("button", { type: "button", class: "plan" + (k === kind ? " cur" : ""), style: { textAlign: "left" }, onclick: (e) => { kind = k; $$(".plan", f).forEach((x) => x.classList.remove("cur")); e.currentTarget.classList.add("cur"); if (!slugIn.dataset.touched) slugIn.value = suggest(); } }, h("b", { style: { fontSize: "17px" } }, n), h("span", { class: "small muted" }, d)));
  const base = S.card?.slug || "card";
  const suggest = () => kind === "business" ? base + "-work" : `${base}-${kind}`;
  const slugIn = h("input", { value: suggest(), required: true, oninput: () => { slugIn.dataset.touched = 1; slugIn.value = slugIn.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"); } });
  const label = h("input", { placeholder: "e.g. GITEX 2026" });
  const copy = h("input", { type: "checkbox", checked: true, style: { width: "auto" } });
  const f = h("form", { class: "form", style: { marginTop: "48px" } }, h("h2", {}, "New card"), h("div", { class: "grid" }, tiles),
    h("label", { class: "f" }, "Card link", slugIn), h("label", { class: "f" }, "Card name (only you see it)", label),
    h("label", { class: "row small", style: { flexWrap: "nowrap" } }, copy, "Copy my photo and details from the current card"),
    h("button", { class: "btn dark" }, "Create card"));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const { data, error } = await sb.rpc("create_card", { p_org: S.org.id, p_slug: slugIn.value, p_kind: kind, p_label: label.value.trim() || ({ business: "Business", personal: "Personal", event: "Event" })[kind], p_copy_from: copy.checked ? S.card?.id : null });
    if (error) return toast(error.message === "card_limit" ? "You can have up to 5 cards." : errMsg(error));
    const { data: row } = await sb.from("cards").select("*").eq("id", data.card_id).single(); S.cards.push(row); closeDrawer(); toast("Card created"); location.hash = "#card"; selectCard(row.id);
  };
  openDrawer(f);
}
const LAYOUTS = [
  ["banner", "Banner", '<rect x="4" y="3" width="40" height="17" rx="5" fill="var(--acc,#ff8a3d)"/><rect x="32" y="6" width="9" height="5" rx="2" fill="#fff"/><circle cx="13" cy="21" r="7" fill="#d9dbe1" stroke="#fff" stroke-width="2"/><rect x="6" y="32" width="22" height="4" rx="2" fill="#16171b"/><rect x="6" y="39" width="16" height="2.5" rx="1.25" fill="#9a9daa"/><rect x="6" y="45" width="36" height="4" rx="2" fill="var(--acc,#ff8a3d)"/><rect x="6" y="52" width="36" height="2" rx="1" fill="#e2e3e8"/>'],
  ["classic", "Classic", '<rect x="4" y="3" width="40" height="17" rx="5" fill="var(--acc,#ff8a3d)"/><rect x="19" y="6" width="10" height="4" rx="2" fill="#fff"/><circle cx="24" cy="21" r="7.5" fill="#d9dbe1" stroke="#fff" stroke-width="2"/><rect x="13" y="32" width="22" height="3.5" rx="1.75" fill="#16171b"/><rect x="17" y="38" width="14" height="2.5" rx="1.25" fill="#9a9daa"/><rect x="6" y="45" width="36" height="4" rx="2" fill="var(--acc,#ff8a3d)"/><rect x="6" y="52" width="36" height="2" rx="1" fill="#e2e3e8"/>'],
  ["center", "Centered", '<rect x="18" y="4" width="12" height="4" rx="2" fill="#d9dbe1"/><circle cx="24" cy="19" r="9" fill="#d9dbe1"/><rect x="13" y="32" width="22" height="3.5" rx="1.75" fill="#16171b"/><rect x="17" y="38" width="14" height="2.5" rx="1.25" fill="#9a9daa"/><rect x="6" y="45" width="36" height="4" rx="2" fill="var(--acc,#ff8a3d)"/><rect x="6" y="52" width="36" height="2" rx="1" fill="#e2e3e8"/>'],
  ["framed", "Portrait", '<rect x="5" y="4" width="38" height="36" rx="7" fill="#d9dbe1"/><circle cx="24" cy="20" r="7" fill="#b7bbc6"/><path d="M12 40c2-8 7-11 12-11s10 3 12 11" fill="#b7bbc6"/><rect x="5" y="46" width="18" height="3" rx="1.5" fill="#16171b"/><rect x="28" y="44" width="15" height="7" rx="3.5" fill="var(--acc,#ff8a3d)"/>'],
  ["full", "Full photo", '<rect x="4" y="2" width="40" height="56" rx="7" fill="#b7bbc6"/><circle cx="24" cy="20" r="8" fill="#d9dbe1"/><rect x="4" y="34" width="40" height="24" fill="#16171b" opacity=".75"/><rect x="9" y="40" width="22" height="4" rx="2" fill="#fff"/><rect x="9" y="48" width="16" height="5" rx="2.5" fill="var(--acc,#ff8a3d)"/>'],
  ["minimal", "Minimal", '<rect x="6" y="6" width="13" height="13" rx="4" fill="#d9dbe1"/><rect x="22" y="8" width="18" height="4" rx="2" fill="#16171b"/><rect x="22" y="15" width="12" height="2.5" rx="1.25" fill="#9a9daa"/><rect x="6" y="26" width="8" height="2" rx="1" fill="var(--acc,#ff8a3d)"/><rect x="6" y="33" width="34" height="2" rx="1" fill="#e2e3e8"/><rect x="6" y="40" width="34" height="2" rx="1" fill="#e2e3e8"/><rect x="6" y="47" width="34" height="2" rx="1" fill="#e2e3e8"/>']];
const THEME_SW = [["glass", "#f8f7f4", "#d9d9d4"], ["sage", "#657166", "#daebe3"], ["sky", "#4d7c87", "#d6ebf0"], ["blush", "#a65f4c", "#f8e0d7"], ["sand", "#8c6a3c", "#fde8d3"], ["night", "#161a18", "#daebe3"]];
function buildStylePanel(c, save) {
  const tile = ([k, n, svg]) => h("button", { type: "button", class: "styletile" + (c.layout === k ? " on" : ""), onclick: (e) => { $$(".styletile", wrap).forEach((x) => x.classList.remove("on")); e.currentTarget.classList.add("on"); save({ layout: k }); } },
    h("span", { html: `<svg viewBox="0 0 48 60" width="48" height="60">${svg}</svg>` }), h("span", { class: "small" }, n));
  const sw = ([k, a, b]) => h("button", { type: "button", title: k, class: "swatch" + (c.theme === k ? " on" : ""), style: { background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }, onclick: (e) => { $$(".swatch", wrap).forEach((x) => x.classList.remove("on")); e.currentTarget.classList.add("on"); acc.value = a; save({ theme: k, accent: "" }); } });
  const acc = h("input", { type: "color", value: c.accent || "#657166", style: { width: "44px", height: "36px", padding: "2px", borderRadius: "10px" }, onchange: (e) => save({ accent: e.target.value }) });
  const wrap = h("div", { class: "panel form" }, h("div", { class: "sec" }, "Design"),
    h("div", { class: "row", style: { gap: "8px" } }, LAYOUTS.map(tile)),
    h("div", { class: "sec" }, "Colours"),
    h("div", { class: "row" }, THEME_SW.map(sw), h("span", { class: "small muted", style: { marginLeft: "6px" } }, "Accent"), acc,
      h("button", { type: "button", class: "btn soft sm", onclick: () => { acc.value = "#657166"; save({ accent: "" }); } }, "Reset")));
  return wrap;
}


// ---------------------------------------------------------------- share hub: QR & wallet, email signature, virtual background
const INTEG_ICON = {"hubspot":{"hex":"#FF7A59","d":"M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z"},"make":{"hex":"#6D00CC","d":"M13.38 3.498c-.27 0-.511.19-.566.465L9.85 18.986a.578.578 0 0 0 .453.678l4.095.826a.58.58 0 0 0 .682-.455l2.963-15.021a.578.578 0 0 0-.453-.678l-4.096-.826a.589.589 0 0 0-.113-.012zm-5.876.098a.576.576 0 0 0-.516.318L.062 17.697a.575.575 0 0 0 .256.774l3.733 1.877a.578.578 0 0 0 .775-.258l6.926-13.781a.577.577 0 0 0-.256-.776L7.762 3.658a.571.571 0 0 0-.258-.062zm11.74.115a.576.576 0 0 0-.576.576v15.426c0 .318.258.578.576.578h4.178a.58.58 0 0 0 .578-.578V4.287a.578.578 0 0 0-.578-.576Z"},"n8n":{"hex":"#FF91AC","d":"M4.8 16.8c.45 0 .6-.15.6-.6V15c0-1.8.6-2.4 2.4-2.4H9c1.8 0 2.4.6 2.4 2.4v1.2c0 .45.15.6.6.6s.6-.15.6-.6V15c0-1.8.6-2.4 2.4-2.4h1.2c1.8 0 2.4.6 2.4 2.4v1.2c0 .45.15.6.6.6s.6-.15.6-.6V15c0-1.8.6-2.4 2.4-2.4h1.2c.45 0 .6-.15.6-.6s-.15-.6-.6-.6h-1.2c-1.8 0-2.4-.6-2.4-2.4V7.8c0-.45-.15-.6-.6-.6s-.6.15-.6.6V9c0 1.8-.6 2.4-2.4 2.4H15c-1.8 0-2.4-.6-2.4-2.4V7.8c0-.45-.15-.6-.6-.6s-.6.15-.6.6V9c0 1.8-.6 2.4-2.4 2.4H7.8c-1.8 0-2.4-.6-2.4-2.4V7.8c0-.45-.15-.6-.6-.6s-.6.15-.6.6V9c0 1.8-.6 2.4-2.4 2.4H.6c-.45 0-.6.15-.6.6s.15.6.6.6h1.2c1.8 0 2.4.6 2.4 2.4v1.2c0 .45.15.6.6.6"},"odoo":{"hex":"#714B67","d":"M21.1002 15.7957c-1.6015 0-2.8997-1.2983-2.8997-2.8998s1.2983-2.8997 2.8997-2.8997c1.6015 0 2.8998 1.2982 2.8998 2.8997 0 1.5999-1.2979 2.8998-2.8998 2.8998zm0-1.2c.9388.0006 1.7003-.7601 1.7008-1.6989.0004-.9388-.7602-1.7003-1.699-1.7007h-.0018c-.9388.0004-1.6994.7619-1.699 1.7007.0005.9381.761 1.6985 1.699 1.699zm-6.0655 1.2c-1.6014 0-2.8997-1.2983-2.8997-2.8998s1.2983-2.8997 2.8997-2.8997c1.6015 0 2.8998 1.2982 2.8998 2.8997 0 1.5999-1.2999 2.8998-2.8998 2.8998zm0-1.2c.9389.0006 1.7003-.7601 1.7008-1.6989.0005-.9388-.7602-1.7003-1.699-1.7007h-.0018c-.9388.0004-1.6994.7619-1.699 1.7007.0005.9381.761 1.6985 1.699 1.699zM11.865 12.858c0 1.6199-1.2979 2.9378-2.8977 2.9378s-2.8998-1.314-2.8998-2.9358 1.1799-2.8597 2.8998-2.8597c.6359 0 1.2239.134 1.6998.484v-1.68a.6.6 0 0 1 1.2 0v4.0537h-.002zm-2.8977 1.7399c.9388.0005 1.7002-.7602 1.7007-1.699.0005-.9388-.7602-1.7003-1.699-1.7007h-.0017c-.9389.0004-1.6995.7619-1.699 1.7007.0004.9381.7608 1.6985 1.699 1.699zm-6.0675 1.1979C1.2983 15.7957 0 14.4974 0 12.8959s1.2983-2.8997 2.8998-2.8997 2.8997 1.2982 2.8997 2.8997c0 1.5999-1.2999 2.8998-2.8997 2.8998zm0-1.2c.9388.0006 1.7002-.7601 1.7007-1.699.0005-.9387-.7602-1.7002-1.699-1.7006h-.0017c-.9388.0004-1.6995.7619-1.699 1.7007.0004.9381.7608 1.6985 1.699 1.699z"},"zapier":{"hex":"#FF4F00","d":"M4.157 0A4.151 4.151 0 0 0 0 4.161v15.678A4.151 4.151 0 0 0 4.157 24h15.682A4.152 4.152 0 0 0 24 19.839V4.161A4.152 4.152 0 0 0 19.839 0H4.157Zm10.61 8.761h.03a.577.577 0 0 1 .23.038.585.585 0 0 1 .201.124.63.63 0 0 1 .162.431.612.612 0 0 1-.162.435.58.58 0 0 1-.201.128.58.58 0 0 1-.23.042.529.529 0 0 1-.235-.042.585.585 0 0 1-.332-.328.559.559 0 0 1-.038-.235.613.613 0 0 1 .17-.431.59.59 0 0 1 .405-.162Zm2.853 1.572c.03.004.061.004.095.004.325-.011.646.064.937.219.238.144.431.355.552.609.128.279.189.582.185.888v.193a2 2 0 0 1 0 .219h-2.498c.003.227.075.45.204.642a.78.78 0 0 0 .646.265.714.714 0 0 0 .484-.136.642.642 0 0 0 .23-.318l.915.257a1.398 1.398 0 0 1-.28.537c-.14.159-.321.284-.521.355a2.234 2.234 0 0 1-.836.136 1.923 1.923 0 0 1-1.001-.245 1.618 1.618 0 0 1-.665-.703 2.221 2.221 0 0 1-.227-1.036 1.95 1.95 0 0 1 .48-1.398 1.9 1.9 0 0 1 1.3-.488Zm-9.607.023c.162.004.325.026.48.079.207.065.4.174.563.314.26.302.393.692.366 1.088v2.276H8.53l-.109-.711h-.065c-.064.163-.155.31-.272.439a1.122 1.122 0 0 1-.374.264 1.023 1.023 0 0 1-.453.083 1.334 1.334 0 0 1-.866-.264.965.965 0 0 1-.329-.801.993.993 0 0 1 .076-.431 1.02 1.02 0 0 1 .242-.363 1.478 1.478 0 0 1 1.043-.303h.952v-.181a.696.696 0 0 0-.136-.454.553.553 0 0 0-.438-.154.695.695 0 0 0-.378.086.48.48 0 0 0-.193.254l-.99-.144a1.26 1.26 0 0 1 .257-.563c.14-.174.321-.302.533-.378.261-.091.54-.136.82-.129.053-.003.106-.007.163-.007Zm4.384.007c.174 0 .347.038.506.114.182.083.34.211.458.374.257.423.377.911.351 1.406a2.53 2.53 0 0 1-.355 1.448 1.148 1.148 0 0 1-1.009.517c-.204 0-.401-.045-.582-.136a1.052 1.052 0 0 1-.48-.457 1.298 1.298 0 0 1-.114-.234h-.045l.004 1.784h-1.059v-4.713h.904l.117.805h.057c.068-.208.177-.401.328-.56a1.129 1.129 0 0 1 .843-.344h.076v-.004Zm7.559.084h.903l.113.805h.053a1.37 1.37 0 0 1 .235-.484.813.813 0 0 1 .313-.242.82.82 0 0 1 .39-.076h.234v1.051h-.401a.662.662 0 0 0-.313.008.623.623 0 0 0-.272.155.663.663 0 0 0-.174.26.683.683 0 0 0-.027.314v1.875h-1.054v-3.666Zm-17.515.003h3.262v.896L3.73 13.104l.034.113h1.973l.042.9H2.4v-.9l1.931-1.754-.045-.117H2.441v-.896Zm11.815 0h1.055v3.659h-1.055V10.45Zm3.443.684.019.016a.69.69 0 0 0-.351.045.756.756 0 0 0-.287.204c-.11.155-.174.336-.189.522h1.545c-.034-.526-.257-.787-.74-.787h.003Zm-5.718.163c-.026 0-.057 0-.083.004a.78.78 0 0 0-.31.053.746.746 0 0 0-.257.189 1.016 1.016 0 0 0-.204.695v.064c-.015.257.057.507.204.711a.634.634 0 0 0 .253.196.638.638 0 0 0 .314.061.644.644 0 0 0 .578-.265c.14-.223.204-.48.189-.74a1.216 1.216 0 0 0-.181-.711.677.677 0 0 0-.503-.257Zm-4.509 1.266a.464.464 0 0 0-.268.102.373.373 0 0 0-.114.276c0 .053.008.106.027.155a.375.375 0 0 0 .087.132.576.576 0 0 0 .397.11v.004a.863.863 0 0 0 .563-.182.573.573 0 0 0 .211-.457v-.14h-.903Z"},"zoho":{"hex":"#E42527","d":"M8.66 6.897a1.299 1.299 0 0 0-1.205.765l-.642 1.44-.062-.385A1.291 1.291 0 0 0 5.27 7.648l-4.185.678A1.291 1.291 0 0 0 .016 9.807l.678 4.18a1.293 1.293 0 0 0 1.27 1.087c.074 0 .143-.01.216-.017l4.18-.678c.436-.07.784-.351.96-.723l2.933 1.307a1.304 1.304 0 0 0 .988.026c.321-.12.575-.365.716-.678l.28-.629.038.276a1.297 1.297 0 0 0 1.455 1.103l3.712-.501a1.29 1.29 0 0 0 1.03.514h4.236c.713 0 1.29-.58 1.291-1.291V9.545c0-.712-.58-1.291-1.291-1.291h-4.236c-.079 0-.155.008-.23.022a1.309 1.309 0 0 0-.275-.288c-.275-.21-.614-.3-.958-.253l-4.197.571c-.155.021-.3.07-.432.14L9.159 7.01a1.27 1.27 0 0 0-.499-.113zm-.025.705c.077 0 .159.013.24.052l2.971 1.324c-.128.238-.18.508-.142.782l.357 2.596h.002l-.745 1.672a.59.59 0 0 1-.777.296l-3.107-1.385-.004-.041-.41-2.526L8.1 7.95a.589.589 0 0 1 .536-.348zm-3.159.733c.125 0 .245.039.343.112.13.09.21.227.237.382l.234 1.446-.56 1.259a1.27 1.27 0 0 0-.026.987c.12.322.364.575.678.717l.295.131a.585.585 0 0 1-.428.314l-4.185.678a.59.59 0 0 1-.674-.485l-.678-4.18a.588.588 0 0 1 .485-.674l4.185-.678c.03-.004.064-.01.094-.01zm11.705.09a.59.59 0 0 1 .415.173 1.287 1.287 0 0 0-.416.947v4.237c0 .033.003.065.005.097l-3.55.482a.586.586 0 0 1-.66-.502l-.191-1.403.899-2.017a1.29 1.29 0 0 0-.333-1.5l3.754-.51c.026-.004.051-.004.077-.004zm1.3.532h4.227c.326 0 .588.266.588.588v4.237a.589.589 0 0 1-.588.588h-4.237a.564.564 0 0 1-.12-.013c.47-.246.758-.765.684-1.318zm-5.988.309.254.113c.296.133.43.48.296.777l-.432.97-.207-1.465a.58.58 0 0 1 .09-.395zm5.39.538.453 3.325a.583.583 0 0 1-.453.65zM6.496 11.545l.17 1.052a.588.588 0 0 1-.293-.776zm3.985 4.344a.588.588 0 0 0-.612.603c0 .358.244.61.601.61a.582.582 0 0 0 .607-.608c0-.35-.242-.605-.596-.605zm5.545 0a.588.588 0 0 0-.612.603c0 .358.245.61.602.61a.582.582 0 0 0 .606-.608c0-.35-.24-.605-.596-.605zm-8.537.018a.047.047 0 0 0-.048.047v.085c0 .026.021.047.048.047h.52l-.623.9a.052.052 0 0 0-.009.027v.027c0 .026.021.047.048.047h.815a.047.047 0 0 0 .047-.047v-.085a.047.047 0 0 0-.047-.047h-.55l.606-.9a.05.05 0 0 0 .008-.026v-.028a.047.047 0 0 0-.047-.047zm5.303 0a.047.047 0 0 0-.047.047v1.086c0 .026.02.047.047.047h.135a.047.047 0 0 0 .047-.047v-.454h.545v.454c0 .026.02.047.047.047h.134a.047.047 0 0 0 .047-.047v-1.086a.047.047 0 0 0-.047-.047h-.134a.047.047 0 0 0-.047.047v.453h-.545v-.453a.047.047 0 0 0-.047-.047zm-2.324.164c.25 0 .372.194.372.425 0 .219-.109.425-.358.426-.242 0-.375-.197-.375-.419 0-.235.108-.432.36-.432zm5.545 0c.25 0 .372.194.372.425 0 .219-.108.425-.358.426-.242 0-.374-.197-.374-.419 0-.235.108-.432.36-.432z"}};
const abs = (p) => new URL(p, document.baseURI).href;
const SHARE_TABS = [["wallet", "QR & Wallet"], ["signature", "Email signature"], ["background", "Virtual background"]];
async function share(v) {
  const q = new URLSearchParams(location.hash.split("?")[1] || ""); const tab = SHARE_TABS.some(([k]) => k === q.get("tab")) ? q.get("tab") : "wallet";
  const c = S.card; if (!c) return v.replaceChildren(h("p", {}, "Create your card first."));
  const { data: fresh } = await sb.from("cards").select("*").eq("id", c.id).maybeSingle(); if (fresh) Object.assign(c, fresh);
  const tabs = h("div", { class: "tabs sharetabs" }, SHARE_TABS.map(([k, n]) => h("a", { href: appLink("#share?tab=" + k), class: k === tab ? "on" : "" }, n)));
  const body = h("div", {});
  v.replaceChildren(q.get("welcome") ? null : header("Share", "Your QR code, wallet pass, email signature and video-call background — all from one card."), q.get("welcome") ? null : tabs, body);
  ({ wallet: walletTab, signature: signatureTab, background: backgroundTab })[tab](body, c, q.get("welcome"));
}
function shareSheet() { location.hash = "#share?tab=wallet"; }

function walletTab(el, c, welcome) {
  const url = cardUrl();
  const wbtn = (kind) => {
    const apple = kind === "apple", on = apple && S.fx.wallet;
    return h(on ? "a" : "button", { type: on ? null : "button", class: "walletbtn" + (apple ? "" : " g"), href: on ? `${FN("wallet-pass")}?slug=${c.slug}&site=${encodeURIComponent(url)}` : null,
      onclick: on ? null : () => toast(apple ? "Apple Wallet isn't switched on yet — it needs Wasla's Apple pass certificate. Your QR code works in the meantime." : "Google Wallet isn't switched on yet — it needs Wasla's Google Wallet issuer account. Your QR code works in the meantime."),
      html: `<span class="wi${apple ? "" : " g"}"><i></i><i></i><i></i></span><span><small>Add to</small>${apple ? "Apple Wallet" : "Google Wallet"}</span>` });
  };
  el.replaceChildren(h("div", { class: "walletstep" },
    welcome ? h("div", { class: "dots" }, h("i"), h("i"), h("i", { class: "on" })) : null,
    h("h2", {}, "Add your QR code to wallet"),
    h("p", { class: "muted" }, "Save your digital business card to Apple Wallet or Google Wallet. On a computer, scan the QR code below with your phone first."),
    h("div", { class: "qrbig", html: qrSvg(url) }),
    h("div", { class: "row", style: { justifyContent: "center" } }, wbtn("apple"), wbtn("google")),
    h("div", { class: "row", style: { justifyContent: "center" } },
      h("button", { class: "btn soft sm", onclick: async () => { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast(url); } } }, "Copy link"),
      h("button", { class: "btn soft sm", onclick: () => download(`${c.slug}-qr.png`, qrPng(url)) }, "Download QR"),
      h("a", { class: "btn soft sm", href: url, target: "_blank", rel: "noopener" }, "Open card ↗")),
    h("details", { class: "tip" }, h("summary", {}, "Quick share from an iPhone without Wallet"),
      h("p", { class: "small muted" }, "Settings → Accessibility → Touch → Back Tap → Double Tap → choose a Shortcut that opens ", h("code", {}, url + "#qr"), ". Double-tap the back of your phone and your QR code is on screen.")),
    welcome ? h("a", { class: "btn dark wide", href: appLink("#home") }, "Continue") : null));
}

// ----- email signature
const SIG_DEF = { layout: "classic", show: { photo: true, logo: true, button: true, socials: true, card: true }, ov: {} };
const SIG_FIELDS = [["first_name", "First name"], ["last_name", "Last name"], ["pronouns", "Pronouns"], ["title", "Job title"], ["company", "Company"], ["phone", "Phone"], ["email", "Email"], ["website", "Website"], ["address", "Address"]];
const escH = (s = "") => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);
function sigHtml(c, sg) {
  const v = (k) => (sg.ov[k] ?? c[k] ?? "").trim(); const acc = /^#[0-9a-f]{6}$/i.test(c.accent || "") ? c.accent : "#16171b";
  const name = [v("first_name"), v("last_name")].filter(Boolean).join(" ") + (c.accreditations ? `, ${c.accreditations}` : "");
  const role = [v("title"), v("company")].filter(Boolean).join(" · ");
  const plain = sg.layout === "plain", photo = sg.layout === "classic" && sg.show.photo && c.photo_path;
  const ico = (k) => `<img src="${abs("assets/sig/" + k + ".png")}" width="14" height="14" alt="" style="display:block;border:0">`;
  const web = v("website"), webHref = web ? (/^https?:/.test(web) ? web : "https://" + web) : "";
  const rows = [["phone", v("phone"), v("phone") ? "tel:" + v("phone").replace(/[^\d+]/g, "") : ""], ["email", v("email"), v("email") ? "mailto:" + v("email") : ""],
    ["website", web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), webHref], ["address", v("address"), v("address") ? "https://maps.google.com/?q=" + encodeURIComponent(v("address")) : ""]].filter((r) => r[1]);
  const link = (href, txt) => href ? `<a href="${escH(href)}" style="color:#1f2421;text-decoration:none">${escH(txt)}</a>` : escH(txt);
  const rowHtml = rows.map(([k, t, href]) => plain ? `<tr><td style="padding:1px 0;font-size:12.5px;color:#3d4148">${link(href, t)}</td></tr>`
    : `<tr><td style="padding:2px 8px 2px 0;vertical-align:middle">${ico(k)}</td><td style="padding:2px 0;font-size:12.5px;color:#3d4148;vertical-align:middle">${link(href, t)}</td></tr>`).join("");
  const socials = [];
  if (c.linkedin) socials.push(["linkedin", "LinkedIn", /^https?:/.test(c.linkedin) ? c.linkedin : "https://" + c.linkedin]);
  for (const it of (c.links || [])) { const href = linkHref(it.t, it.v); if (href && FIELD[it.t]?.g === "social") socials.push([it.t, it.l || FIELD[it.t].n, href]); }
  const soc = sg.show.socials && socials.length ? `<tr><td colspan="2" style="padding-top:8px">${socials.slice(0, 6).map(([k, n, href]) => `<a href="${escH(href)}" style="color:#3d4148;text-decoration:none;font-size:12px;margin-right:10px;display:inline-block">${plain ? `<img src="${abs("assets/sig/" + k + ".png")}" width="16" height="16" alt="${escH(n)}" style="vertical-align:middle;border:0">` : `<img src="${abs("assets/sig/" + k + ".png")}" width="13" height="13" alt="" style="vertical-align:-2px;border:0"> ${escH(n)}`}</a>`).join("")}</td></tr>` : "";
  const hr = plain ? "" : `<tr><td colspan="2" style="padding:7px 0"><div style="border-top:1px solid #e2e3e8;font-size:0;line-height:0">&nbsp;</div></td></tr>`;
  const btn = sg.show.button ? `<tr><td colspan="2" style="padding-top:10px"><a href="${escH(cardUrl(c.slug))}" style="display:inline-block;background:${acc};color:#ffffff;font-size:12px;font-weight:bold;text-decoration:none;padding:7px 14px;border-radius:6px">+ Save my contact</a></td></tr>` : "";
  const cardLine = !sg.show.button && sg.show.card ? `<tr><td colspan="2" style="padding-top:6px;font-size:12px"><a href="${escH(cardUrl(c.slug))}" style="color:${acc};text-decoration:none">View my digital card →</a></td></tr>` : "";
  const logoPath = c.logo_path || S.org?.logo_path; const logo = sg.show.logo && logoPath && !plain ? `<tr><td colspan="2" style="padding-top:10px"><img src="${escH(photoUrl(logoPath))}" height="28" alt="${escH(v("company"))}" style="height:28px;width:auto;border:0;display:block"></td></tr>` : "";
  const inner = `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">
<tr><td colspan="2" style="font-size:15px;font-weight:bold;color:#16171b;padding-bottom:1px">${escH(name)}${sg.ov.pronouns ? ` <span style="font-weight:normal;color:#8a8e99;font-size:12px">(${escH(sg.ov.pronouns)})</span>` : ""}</td></tr>
${role ? `<tr><td colspan="2" style="font-size:12.5px;color:#5f6370">${escH(role)}</td></tr>` : ""}${hr}${rowHtml}${soc ? hr.replace("7px 0", "6px 0 0") : ""}${soc}${btn}${cardLine}${logo}</table>`;
  return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:#1f2421;line-height:1.45"><tr>${photo ? `<td style="padding-right:16px;vertical-align:top"><img src="${escH(photoUrl(c.photo_path.replace(/\.(\w+)$/, ".vcf.jpg")))}" width="84" height="84" alt="" style="width:84px;height:84px;border-radius:50%;display:block;border:0;object-fit:cover"></td>` : ""}<td style="vertical-align:top">${inner}</td></tr></table>`;
}
function signatureTab(el, c) {
  const sg = { ...SIG_DEF, ...(c.signature || {}), show: { ...SIG_DEF.show, ...(c.signature?.show || {}) }, ov: { ...(c.signature?.ov || {}) } };
  const preview = h("div", { class: "sigprev" }); const saved = h("span", { class: "small muted" });
  let tmr; const persist = () => { clearTimeout(tmr); saved.textContent = "Saving…"; tmr = setTimeout(async () => {
    const { error } = await sb.from("cards").update({ signature: sg }).eq("id", c.id); saved.textContent = error ? "Not saved" : "Saved ✓"; if (!error) c.signature = JSON.parse(JSON.stringify(sg)); }, 700); };
  const paint = () => { preview.innerHTML = sigHtml(c, sg); $$(".sigtile", el).forEach((t) => t.classList.toggle("on", t.dataset.k === sg.layout)); };
  const tile = (k, n) => h("button", { type: "button", class: "sigtile", "data-k": k, onclick: () => { sg.layout = k; paint(); persist(); } },
    h("div", { class: "mini", html: sigHtml(c, { ...sg, layout: k }) }), h("span", {}, n));
  const field = ([k, label]) => { const synced = !(k in sg.ov);
    const note = h("span", { class: "sync" }, k === "pronouns" ? "" : synced ? "↻ Synced from card" : "Edited · ");
    const reset = h("button", { type: "button", class: "linkbtn", hidden: synced || k === "pronouns", onclick: () => { delete sg.ov[k]; inp.value = c[k] || ""; reset.hidden = true; note.textContent = "↻ Synced from card"; paint(); persist(); } }, "use card value");
    const inp = h("input", { value: sg.ov[k] ?? c[k] ?? "", placeholder: k === "pronouns" ? "she/her, he/him…" : "Empty…", oninput: (e) => { sg.ov[k] = e.target.value; if (k !== "pronouns") { note.textContent = "Edited · "; reset.hidden = false; } if (k === "pronouns" && !e.target.value) delete sg.ov.pronouns; paint(); persist(); } });
    return h("label", { class: "f" }, h("span", { class: "row", style: { justifyContent: "space-between" } }, label, h("span", {}, note, reset)), inp); };
  const opt = (k, label) => h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("span", { class: "switch" }, h("input", { type: "checkbox", checked: !!sg.show[k], onchange: (e) => { sg.show[k] = e.target.checked; paint(); persist(); } }), h("span")), label);
  const copyRich = async () => { const html = sigHtml(c, sg);
    try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([preview.innerText], { type: "text/plain" }) })]); toast("Signature copied — paste it into your email signature settings"); }
    catch { const r = document.createRange(); r.selectNode(preview); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand("copy"); s.removeAllRanges(); toast("Signature copied"); } };
  el.replaceChildren(h("div", { class: "siggrid" },
    h("div", { class: "form" },
      h("div", { class: "panel form" }, h("div", { class: "sec" }, "Layout"), h("p", { class: "small muted" }, "Choose a design for your email signature."),
        h("div", { class: "sigtiles" }, tile("classic", "Classic"), tile("simple", "Simple"), tile("plain", "Plain"))),
      h("div", { class: "panel form" }, h("div", { class: "sec" }, "Personal details"), h("p", { class: "small muted" }, "These come from your card. Change one here and it only changes in your signature."),
        h("div", { class: "two" }, field(SIG_FIELDS[0]), field(SIG_FIELDS[1])), SIG_FIELDS.slice(2).map(field)),
      h("div", { class: "panel form" }, h("div", { class: "sec" }, "Show"), opt("photo", "Profile picture (Classic layout)"), opt("logo", "Company logo"), opt("socials", "Social links from your card"), opt("button", "“Save my contact” button"), opt("card", "Link to my digital card (when the button is off)"))),
    h("div", { class: "sigside" },
      h("div", { class: "mailmock" }, h("div", { class: "mm-row" }, h("span", { class: "muted" }, "To:"), h("span", { class: "chipx" }, "Recipient ×")), h("div", { class: "mm-row" }, h("span", { class: "muted" }, "Subject:"), "My new email signature!"),
        h("div", { class: "mm-body" }, h("i", { style: { width: "40%" } }), h("i", { style: { width: "95%" } }), h("i", { style: { width: "75%" } }), h("div", { style: { height: "18px" } }), preview)),
      h("div", { class: "row" }, h("button", { class: "btn dark", onclick: copyRich }, "Copy signature"),
        h("button", { class: "btn outline sm", onclick: async () => { try { await navigator.clipboard.writeText(sigHtml(c, sg)); toast("HTML copied"); } catch { toast("Couldn't copy"); } } }, "Copy HTML"),
        h("button", { class: "btn soft sm", onclick: () => download(`${c.slug}-signature.html`, "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><meta charset="utf-8"><body>${sigHtml(c, sg)}</body>`)) }, "Download"), saved),
      h("details", { class: "panel tip" }, h("summary", {}, "How to add it to Gmail, Outlook or Apple Mail"),
        h("div", { class: "small", style: { display: "grid", gap: "8px", marginTop: "10px" } },
          h("p", {}, h("b", {}, "Gmail: "), "Settings (gear) → See all settings → General → Signature → Create new → paste → Save changes at the bottom."),
          h("p", {}, h("b", {}, "Outlook (web & new Outlook): "), "Settings → Account → Signatures → New signature → paste → Save. Pick it as the default for new messages."),
          h("p", {}, h("b", {}, "Apple Mail (Mac): "), "Mail → Settings → Signatures → + → untick “Always match my default message font” → paste."),
          h("p", { class: "muted" }, "Tip: use “Copy signature”, not “Copy HTML”, for these — the copy keeps the formatting."))))));
  paint();
}

// ----- virtual background
function backgroundTab(el, c) {
  const W = 1920, H = 1080; const cv = h("canvas", { width: W, height: H, class: "vbcanvas" }); const g = cv.getContext("2d");
  const o = { bg: "holo", pos: "tr", logo: true, img: null };
  const acc = /^#[0-9a-f]{6}$/i.test(c.accent || "") ? c.accent : "#3a5bff";
  let qrImg, photoImg, logoImg;
  const PRESETS = [["holo", "Holographic"], ["brand", "Brand colour"], ["midnight", "Midnight"], ["light", "Office light"], ["own", "Your image"]];
  const rr = (x, y, w, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  function drawBg() {
    if (o.bg === "own" && o.img) { const s = Math.max(W / o.img.naturalWidth, H / o.img.naturalHeight), w = o.img.naturalWidth * s, hh = o.img.naturalHeight * s; g.drawImage(o.img, (W - w) / 2, (H - hh) / 2, w, hh); return; }
    if (o.bg === "light") { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#f6f7f9"); gr.addColorStop(1, "#e4e7ec"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = "rgba(22,23,27,.05)"; g.lineWidth = 2; for (let i = -H; i < W; i += 46) { g.beginPath(); g.moveTo(i, H); g.lineTo(i + H * .6, 0); g.stroke(); } return; }
    if (o.bg === "midnight") { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#0d0f16"); gr.addColorStop(1, "#1d2130"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const rg = g.createRadialGradient(W * .2, H * .9, 10, W * .2, H * .9, 900); rg.addColorStop(0, "rgba(90,104,255,.45)"); rg.addColorStop(1, "rgba(90,104,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, W, H); return; }
    if (o.bg === "brand") { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, acc); gr.addColorStop(1, "#16171b"); g.fillStyle = gr; g.fillRect(0, 0, W, H); return; }
    const gr = g.createLinearGradient(0, 0, W, H); ["#1f3dff", "#5868ff", "#a98bff", "#ffb3e0", "#ff7a45", "#ffc4e6", "#4f86ff"].forEach((col, i, a) => gr.addColorStop(i / (a.length - 1), col)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(W * .3, H * .35, 20, W * .3, H * .35, 700); rg.addColorStop(0, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }
  function draw() {
    drawBg();
    const pw = 500, ph = 640, m = 64, x = o.pos.endsWith("r") ? W - pw - m : m, y = o.pos.startsWith("t") ? m : H - ph - m;
    g.save(); g.shadowColor = "rgba(0,0,0,.18)"; g.shadowBlur = 40; g.shadowOffsetY = 12; g.fillStyle = "#ffffff"; rr(x, y, pw, ph, 36); g.fill(); g.restore();
    g.fillStyle = "#16171b"; g.font = "500 26px Geist, Arial, sans-serif"; g.textAlign = "center"; g.fillText("Scan to get my contact details", x + pw / 2, y + 62);
    if (qrImg) g.drawImage(qrImg, x + (pw - 330) / 2, y + 88, 330, 330);
    const name = [c.first_name, c.last_name].filter(Boolean).join(" "); g.font = "600 38px Geist, Arial, sans-serif"; g.fillText(name, x + pw / 2, y + 478, pw - 60);
    g.fillStyle = "#5f6370"; g.font = "400 26px Geist, Arial, sans-serif"; g.fillText([c.title, c.department].filter(Boolean).join(", "), x + pw / 2, y + 518, pw - 60);
    if (o.logo && logoImg) { const lh = 46, lw = Math.min(260, logoImg.naturalWidth * lh / logoImg.naturalHeight); g.drawImage(logoImg, x + (pw - lw) / 2, y + 550, lw, lh); }
    else if (c.company) { g.fillStyle = "#16171b"; g.font = "500 26px Geist, Arial, sans-serif"; g.fillText(c.company, x + pw / 2, y + 584, pw - 60); }
  }
  const pick = (k) => h("button", { type: "button", class: "vbopt" + (o.bg === k ? " on" : ""), "data-k": k, onclick: () => { if (k === "own" && !o.img) return file.click(); o.bg = k; $$(".vbopt", el).forEach((b) => b.classList.toggle("on", b.dataset.k === k)); draw(); } }, PRESETS.find((p) => p[0] === k)[1]);
  const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; o.img = await loadImg(URL.createObjectURL(f)); o.bg = "own"; $$(".vbopt", el).forEach((b) => b.classList.toggle("on", b.dataset.k === "own")); draw(); } });
  const posSel = h("select", { onchange: (e) => { o.pos = e.target.value; draw(); } }, [["tr", "Top right"], ["br", "Bottom right"], ["tl", "Top left"], ["bl", "Bottom left"]].map(([k, n]) => h("option", { value: k }, n)));
  el.replaceChildren(h("div", { class: "vbgrid" },
    h("div", { class: "vbstage" }, cv),
    h("div", { class: "panel form" }, h("div", { class: "sec" }, "Virtual background"),
      h("p", { class: "small muted" }, "People on your Zoom, Teams or Google Meet call scan the code to save your contact."),
      h("div", { class: "f" }, "Background", h("div", { class: "row", style: { gap: "6px" } }, PRESETS.map(([k]) => pick(k)), file)),
      h("label", { class: "f" }, "QR position", posSel),
      h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("span", { class: "switch" }, h("input", { type: "checkbox", checked: true, onchange: (e) => { o.logo = e.target.checked; draw(); } }), h("span")), "Show company logo"),
      h("button", { class: "btn dark", onclick: () => { try { download(`${c.slug}-background.png`, cv.toDataURL("image/png")); } catch { toast("Couldn't create the image. Try without your logo."); } } }, "Download background"),
      h("details", { class: "tip" }, h("summary", {}, "How to use it"), h("div", { class: "small muted", style: { display: "grid", gap: "6px", marginTop: "8px" } },
        h("p", {}, h("b", {}, "Zoom: "), "Settings → Backgrounds & effects → + → Add image."), h("p", {}, h("b", {}, "Teams: "), "Before joining → Effects → Background → Add new."),
        h("p", {}, h("b", {}, "Google Meet: "), "Apply visual effects → Backgrounds → + Upload."), h("p", {}, "Your own preview may look mirrored — the people on the call see it the right way round."))))));
  (async () => {
    try { const svg = qrSvg(cardUrl()).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="660" height="660" '); qrImg = await loadImg(URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))); } catch {}
    const lp = c.logo_path || S.org.logo_path; if (lp) { try { logoImg = await loadImg(photoUrl(lp) + "?cors=1"); } catch {} }
    try { await document.fonts.load("600 38px Geist"); } catch {}
    draw();
  })();
  draw();
}

// ---------------------------------------------------------------- integrations
async function integrations(v) {
  const s = S.settings || {};
  const { data: hasKey } = await sb.rpc("has_odoo_key", { p_org: S.org.id });
  const mark = (k, letters, col) => INTEG_ICON[k] ? h("span", { class: "ilogo", style: { color: INTEG_ICON[k].hex }, html: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${INTEG_ICON[k].d}"/></svg>` }) : h("span", { class: "ilogo txt", style: { background: col } }, letters);
  const hook = () => !!S.settings?.webhook_url;
  const tile = (logo, name, sub, status, onclick) => { const lk = rank() < 2; if (lk) { status = null; } return h("button", { type: "button", class: "itile", onclick: lk ? () => upgrade(/Contacts$/.test(name) ? "export" : "integrations") : onclick }, logo, h("span", { class: "it" }, h("b", {}, name), h("span", {}, sub)), status ? h("span", { class: "ist " + status[0] }, status[1]) : lk ? lockBadge(/Contacts$/.test(name) ? "export" : "integrations") : null); };
  async function saveSet(patch) { const { data, error } = await sb.from("org_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("org_id", S.org.id).select().single(); if (error) { toast(errMsg(error)); return false; } S.settings = data; return true; }
  function odooDrawer() {
    const of = h("form", { class: "form" },
      h("label", { class: "f" }, "Odoo URL", h("input", { name: "odoo_url", value: s.odoo_url || "", placeholder: "https://yourcompany.odoo.com" })),
      h("div", { class: "two" }, h("label", { class: "f" }, "Database", h("input", { name: "odoo_db", value: s.odoo_db || "" })), h("label", { class: "f" }, "Login email", h("input", { name: "odoo_login", value: s.odoo_login || "" }))),
      h("label", { class: "f" }, `API key ${hasKey ? "(saved — leave blank to keep)" : ""}`, h("input", { name: "key", type: "password", autocomplete: "off", placeholder: hasKey ? "••••••••" : "Odoo → Preferences → Account Security → New API key" })),
      h("label", { class: "f" }, "Tag for new leads", h("input", { name: "odoo_tag", value: s.odoo_tag || "Wasla" })),
      h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("span", { class: "switch" }, h("input", { name: "auto_odoo", type: "checkbox", checked: !!s.auto_odoo }), h("span")), "Send every scanned card to Odoo automatically"),
      h("div", { class: "row" }, h("button", { class: "btn dark sm" }, "Save connection"), h("button", { type: "button", class: "btn outline sm", onclick: async () => {
        const { data, error } = await sb.functions.invoke("odoo-sync", { body: { test: true, org_id: S.org.id } }); toast(error || data?.error ? "Couldn't connect: " + (data?.error || error.message) : `Connected to Odoo as user #${data.uid}`); } }, "Test")));
    of.onsubmit = async (e) => { e.preventDefault(); const fd = Object.fromEntries(new FormData(of));
      if (fd.odoo_url && !/^https:\/\//.test(fd.odoo_url)) return toast("The Odoo URL must start with https://");
      if (fd.key) { const { error } = await sb.rpc("set_odoo_key", { p_org: S.org.id, p_key: fd.key }); if (error) return toast(errMsg(error)); }
      if (await saveSet({ odoo_url: fd.odoo_url.trim().replace(/\/+$/, ""), odoo_db: fd.odoo_db.trim(), odoo_login: fd.odoo_login.trim(), odoo_tag: fd.odoo_tag.trim() || "Wasla", auto_odoo: !!fd.auto_odoo })) { toast("Saved"); closeDrawer(); route(); } };
    openDrawer(h("div", { class: "form", style: { marginTop: "44px" } }, h("div", { class: "row" }, mark("odoo"), h("h2", {}, "Odoo CRM")), h("p", { class: "small muted" }, "Every card you scan and every visitor who sends their details becomes an Odoo CRM lead, tagged with the event and their interests."), of));
  }
  function hookDrawer(app) {
    const url = h("input", { type: "url", value: S.settings?.webhook_url || "", placeholder: "https://hooks.zapier.com/hooks/catch/…" });
    const steps = app ? [`In Zapier, create a Zap. Trigger: “Webhooks by Zapier” → “Catch Hook”. Copy the URL it gives you.`, `Paste the URL below and press Save, then “Send a test contact”.`, `Back in Zapier, test the trigger — you'll see Omar Haddad from Example Trading.`, `Action: ${app} → Create or update contact. Map the fields (first_name, last_name, email, phone, company, title…).`, `Turn the Zap on. Every new Wasla contact now goes to ${app}.`]
      : ["Create a webhook trigger in Zapier (Catch Hook), Make (Custom webhook) or n8n (Webhook node) and copy its URL.", "Paste it below, Save, then send a test contact.", "Every new contact — scanned or sent from your card — is posted to it as JSON within seconds."];
    openDrawer(h("div", { class: "form", style: { marginTop: "44px" } },
      h("h2", {}, app ? `${app} via Zapier` : "Webhooks — Zapier, Make, n8n"),
      app ? h("p", { class: "small muted" }, `A direct ${app} connection is coming. Until then, Zapier links Wasla to ${app} in a few minutes — no code.`) : h("p", { class: "small muted" }, "Send each new contact to the tools you already use."),
      h("ol", { class: "steps small" }, steps.map((t) => h("li", {}, t))),
      h("label", { class: "f" }, "Webhook URL (https)", url),
      h("div", { class: "row" },
        h("button", { class: "btn dark sm", onclick: async () => { const u = url.value.trim(); if (u && !/^https:\/\/\S+$/.test(u)) return toast("The URL must start with https://"); if (await saveSet({ webhook_url: u })) { toast(u ? "Webhook saved" : "Webhook removed"); } } }, "Save"),
        h("button", { class: "btn outline sm", onclick: async () => { const { error } = await sb.rpc("test_webhook", { p_org: S.org.id }); toast(error ? ({ no_webhook: "Save a webhook URL first.", webhook_unavailable: "Webhooks aren't switched on for this workspace yet." }[error.message] || errMsg(error)) : "Test contact sent — check your Zap, scenario or workflow."); } }, "Send a test contact"),
        app ? h("a", { class: "btn soft sm", href: "https://zapier.com/app/zaps", target: "_blank", rel: "noopener" }, "Open Zapier ↗") : null)));
  }
  async function exportCsv(kind) {
    const { data, error } = await sb.from("leads").select("first_name,last_name,company,title,phone,phone2,email,website,notes,interests,created_at").order("created_at", { ascending: false }); if (error) return toast(errMsg(error));
    if (!data.length) return toast("No contacts to export yet.");
    const q = (x = "") => `"${String(x).replace(/"/g, '""')}"`;
    const head = kind === "google" ? ["First Name", "Last Name", "Organization Name", "Organization Title", "E-mail 1 - Value", "Phone 1 - Type", "Phone 1 - Value", "Phone 2 - Value", "Website 1 - Value", "Notes", "Labels"]
      : ["First Name", "Last Name", "Company", "Job Title", "E-mail Address", "Mobile Phone", "Business Phone", "Web Page", "Notes", "Categories"];
    const rows = data.map((l) => { const note = [l.notes, l.interests?.length ? "Interested in: " + l.interests.join(", ") : ""].filter(Boolean).join(" · ");
      return (kind === "google" ? [l.first_name, l.last_name, l.company, l.title, l.email, "Mobile", l.phone, l.phone2, l.website, note, "Wasla ::: * myContacts"] : [l.first_name, l.last_name, l.company, l.title, l.email, l.phone, l.phone2, l.website, note, "Wasla"]).map(q).join(","); });
    download(`wasla-contacts-${kind}.csv`, "data:text/csv;charset=utf-8," + encodeURIComponent("﻿" + [head.map(q).join(","), ...rows].join("\r\n")));
    toast(kind === "google" ? "Downloaded. In Google Contacts: Import → choose this file." : "Downloaded. In Outlook: People → Manage contacts → Import contacts.");
  }
  const ZAP = ["hook", "Via Zapier"];
  v.replaceChildren(header("Integrations", "Send your Wasla contacts to the tools your team already uses."),
    h("div", { class: "sec", style: { margin: "4px 0 10px" } }, "Automations and contacts"),
    h("div", { class: "igrid" },
      tile(mark("odoo"), "Odoo CRM", "Create CRM leads from every contact", hasKey && s.odoo_url ? ["ok", "Connected"] : ["", "Set up"], odooDrawer),
      tile(h("span", { class: "ilogo trio" }, mark("zapier"), mark("make"), mark("n8n")), "Webhooks", "Zapier, Make and n8n — any app", hook() ? ["ok", "Connected"] : ["", "Set up"], () => hookDrawer()),
      tile(h("span", { class: "ilogo txt", style: { background: "#1a73e8", borderRadius: "50%" }, html: '<svg viewBox="0 0 24 24" width="24" height="24" fill="#fff"><circle cx="12" cy="9" r="4"/><path d="M4.5 20c.9-3.8 4-5.6 7.5-5.6s6.6 1.8 7.5 5.6z"/></svg>' }), "Google Contacts", "Download contacts for Google", ["", "Export"], () => exportCsv("google")),
      tile(mark("ol", "O", "#0f6cbd"), "Outlook Contacts", "Download contacts for Outlook", ["", "Export"], () => exportCsv("outlook"))),
    h("div", { class: "sec", style: { margin: "26px 0 10px" } }, "CRMs"),
    h("div", { class: "igrid" },
      tile(mark("hubspot"), "HubSpot", "Sync Wasla contacts to HubSpot", ZAP, () => hookDrawer("HubSpot")),
      tile(mark("sf", "SF", "#00a1e0"), "Salesforce", "Sync Wasla contacts to Salesforce", ZAP, () => hookDrawer("Salesforce")),
      tile(mark("zoho"), "Zoho CRM", "Sync Wasla contacts to Zoho CRM", ZAP, () => hookDrawer("Zoho CRM")),
      tile(mark("d365", "D", "#0b53ce"), "Dynamics 365", "Sync Wasla contacts to Dynamics 365", ZAP, () => hookDrawer("Dynamics 365")),
      tile(mark("pd", "p", "#1f9e4c"), "Pipedrive", "Sync Wasla contacts to Pipedrive", ZAP, () => hookDrawer("Pipedrive")),
      tile(mark("hl", "HL", "#188bf6"), "HighLevel", "Sync Wasla contacts to HighLevel", ZAP, () => hookDrawer("HighLevel"))));
}

// ---------------------------------------------------------------- scanner
let ocrWorker;
async function ocr(canvas, onStatus) {
  if (!window.Tesseract) await new Promise((ok, no) => { const s = h("script", { src: BASE + "ocr/tesseract.min.js" }); s.onload = ok; s.onerror = no; document.head.append(s); });
  if (!ocrWorker) { onStatus("Loading reader (first time only)…"); ocrWorker = await Tesseract.createWorker(["eng", "ara"], 1, { workerPath: BASE + "ocr/worker.min.js", corePath: BASE + "ocr/", langPath: BASE + "ocr/lang", gzip: true }); }
  onStatus("Reading the card…"); const { data } = await ocrWorker.recognize(canvas); return data.text;
}
function scan(v) {
  const cam = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, onchange: (e) => e.target.files[0] && read(e.target.files[0]) });
  const box = h("div", { class: "scanbox", onclick: () => cam.click() }, h("div", { style: { textAlign: "center", padding: "20px" } }, h("div", { html: ICON.scan, style: { width: "44px", margin: "0 auto 8px" } }), "Tap to photograph a business card"));
  const msg = h("div", { class: "small muted" });
  const formWrap = h("div");
  let imgBlob = null;
  async function read(fileObj) {
    let img; try { img = await loadImg(URL.createObjectURL(fileObj)); } catch {
      cam.value = ""; msg.textContent = "This photo format can't be opened here. Take the photo again with the camera, or choose a JPG or PNG — or type the details below."; leadForm(formWrap, { source: "scan" }); return; }
    cam.value = ""; const cv = canvasOf(img, 1800); imgBlob = await toBlob(canvasOf(img, 1400), "image/jpeg", 0.82);
    box.replaceChildren(h("img", { src: cv.toDataURL("image/jpeg", 0.8), alt: "Card" }));
    msg.replaceChildren(h("span", { class: "spin" }), h("span", {}, " Reading…"));
    try { const text = await ocr(cv, (s) => (msg.lastChild.textContent = " " + s)); msg.textContent = "Check the details, then save."; leadForm(formWrap, { ...parseCard(text), source: "scan" }, () => imgBlob); }
    catch (e) { msg.textContent = "Couldn't read it automatically — type the details below."; leadForm(formWrap, { source: "scan" }, () => imgBlob); }
  }
  v.replaceChildren(header("Scan a card", "Photograph a paper card — Wasla reads it, saves the contact, and drafts your thank-you.", h("button", { class: "btn outline sm", onclick: () => leadForm(formWrap, { source: "manual" }) }, "Type it instead")),
    h("div", { class: "grid g2", style: { alignItems: "start" } }, h("div", { class: "form" }, box, cam, msg), formWrap));
}
function leadForm(wrap, d, getImg) {
  const inp = (k, label, attrs = {}) => h("label", { class: "f" }, label, h("input", { name: k, value: d[k] || "", ...attrs }));
  const ints = INTS.map((s) => h("label", { class: "chip", style: { cursor: "pointer" } }, h("input", { type: "checkbox", value: s, style: { width: "auto" } }), s));
  const f = h("form", { class: "panel form" },
    h("div", { class: "two" }, inp("first_name", "First name"), inp("last_name", "Last name")),
    h("div", { class: "two" }, inp("company", "Company"), inp("title", "Job title")),
    h("div", { class: "two" }, inp("phone", "Mobile", { type: "tel" }), inp("email", "Email", { type: "email" })),
    h("div", { class: "two" }, inp("phone2", "Other phone", { type: "tel" }), inp("website", "Website")),
    h("div", {}, h("div", { class: "sec" }, "Interested in"), h("div", { class: "row" }, ints)),
    h("label", { class: "f" }, "Notes", h("textarea", { name: "notes", rows: 2, placeholder: "What did you talk about?" })),
    h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("input", { type: "checkbox", name: "consent", style: { width: "auto" } }), "They agreed to be contacted"),
    h("button", { class: "btn dark", type: "submit" }, "Save contact"));
  f.onsubmit = async (e) => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(f));
    if (!(fd.first_name || fd.company) || !(fd.phone || fd.email)) return toast("Add a name or company, and a phone or email.");
    const b = $("button[type=submit]", f); b.disabled = true;
    const row = { org_id: S.org.id, owner_id: S.user.id, card_id: S.card?.id, event_id: S.card?.event_id || null, source: d.source || "manual",
      first_name: fd.first_name.trim(), last_name: fd.last_name.trim(), company: fd.company.trim(), title: fd.title.trim(), phone: fd.phone.trim(), phone2: fd.phone2.trim(),
      email: fd.email.trim().toLowerCase(), website: fd.website.trim(), notes: fd.notes.trim(), consent: !!fd.consent, interests: $$("input[type=checkbox][value]", f).filter((i) => i.checked).map((i) => i.value) };
    const { data: lead, error } = await sb.from("leads").insert(row).select().single();
    if (error) { b.disabled = false; return toast(errMsg(error)); }
    const blob = getImg?.(); if (blob) { const p = `${S.org.id}/${lead.id}.jpg`; const up = await sb.storage.from("scans").upload(p, blob, { contentType: "image/jpeg" }); if (!up.error) { await sb.from("leads").update({ card_image_path: p }).eq("id", lead.id); lead.card_image_path = p; } }
    if (S.settings.auto_odoo) sb.functions.invoke("odoo-sync", { body: { lead_id: lead.id } });
    toast("Contact saved"); afterSave(wrap, lead);
  };
  wrap.replaceChildren(f);
}
function tpl(s, l) {
  const ev = S.events.find((e) => e.id === (l.event_id || S.card?.event_id));
  return s.replace(/\{first_name\}/g, l.first_name || "there").replace(/\{company\}/g, l.company || "your company").replace(/\{my_name\}/g, `${S.card?.first_name || ""} ${S.card?.last_name || ""}`.trim())
    .replace(/\{my_company\}/g, S.org.name).replace(/\{event\}/g, ev?.name || "the event").replace(/\{card_link\}/g, cardUrl());
}
const DEF_WA = "Hi {first_name}, it was great meeting you at {event}! This is {my_name} from {my_company}. Here's my card so you have my details: {card_link}";
const DEF_MAIL = "Hi {first_name},\n\nThank you for your time at {event} — it was a pleasure meeting you.\n\nAs promised, here are my details: {card_link}\n\nI'll follow up shortly. Looking forward to staying in touch.\n\nBest regards,\n{my_name}\n{my_company}";
function followUps(l, onDone) {
  const waText = tpl(S.settings.wa_template || DEF_WA, l), subj = tpl(S.settings.email_subject || "Great meeting you", l), body = tpl(S.settings.email_body || DEF_MAIL, l);
  const mark = async (col) => { const { data } = await sb.from("leads").update({ [col]: new Date().toISOString(), status: l.status === "new" ? "contacted" : l.status }).eq("id", l.id).select().single(); if (data) { Object.assign(l, data); onDone?.(l); } };
  const name = `${l.first_name} ${l.last_name}`.trim() || l.company;
  return h("div", { class: "form" },
    h("button", { class: "btn dark", type: "button", onclick: () => download(`${name || "contact"}.vcf`, URL.createObjectURL(new Blob([leadVcard({ ...l, met: `Met at ${S.events.find((e) => e.id === l.event_id)?.name || "an event"} by ${S.card?.first_name || ""}` })], { type: "text/vcard" }))) }, "Save to my phone contacts"),
    l.phone ? h("a", { class: "btn mint", href: waLink(l.phone, waText), target: "_blank", rel: "noopener", onclick: () => mark("wa_sent_at") }, l.wa_sent_at ? "WhatsApp again ✓" : "Send WhatsApp thank-you") : null,
    l.email ? h("a", { class: "btn outline", href: `mailto:${l.email}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`, onclick: () => mark("email_sent_at") }, l.email_sent_at ? "Email again ✓" : "Send email thank-you") : null);
}
function afterSave(wrap, l) {
  wrap.replaceChildren(h("div", { class: "panel form" },
    h("div", { class: "row" }, h("div", { class: "av", style: { width: "48px", height: "48px", borderRadius: "50%", background: "var(--mint)", display: "grid", placeItems: "center" } }, "✓"),
      h("div", {}, h("b", {}, `${l.first_name} ${l.last_name}`.trim() || l.company), h("div", { class: "small muted" }, l.company))),
    followUps(l), S.settings.auto_odoo ? h("p", { class: "small muted" }, "Sending to Odoo CRM in the background.") : null,
    h("div", { class: "row" }, h("button", { class: "btn soft sm", onclick: () => route() }, "Scan another"), h("a", { class: "btn soft sm", href: appLink("#leads") }, "All contacts"))));
}

// ---------------------------------------------------------------- leads
async function leads(v) {
  const { data, error } = await sb.from("leads").select("id,first_name,last_name,company,title,phone,phone2,email,website,interests,notes,source,status,odoo_id,created_at").eq("org_id", S.org.id).order("created_at", { ascending: false }).limit(1000);
  if (error) return v.replaceChildren(h("p", {}, errMsg(error)));
  let rows = data; const q = h("input", { placeholder: "Search name, company, email…", style: { maxWidth: "320px" } });
  const st = h("select", { style: { maxWidth: "160px" } }, h("option", { value: "" }, "All statuses"), Object.entries(STATUS).map(([k, [l]]) => h("option", { value: k }, l)));
  const body = h("tbody"); const count = h("span", { class: "small muted" }); const PAGE = 50; let shown = PAGE;
  const more = h("button", { class: "btn soft sm", style: { margin: "12px auto 4px", display: "none" }, onclick: () => { shown += PAGE; draw(true); } });
  const draw = (keep) => { if (keep !== true) shown = PAGE;
    const s = q.value.toLowerCase(); rows = data.filter((l) => (!st.value || l.status === st.value) && (!s || [l.first_name, l.last_name, l.company, l.email, l.phone].join(" ").toLowerCase().includes(s)));
    count.textContent = `${rows.length} contact${rows.length === 1 ? "" : "s"}`;
    more.style.display = rows.length > shown ? "block" : "none"; more.textContent = `Show more (${rows.length - shown} left)`;
    body.replaceChildren(...rows.slice(0, shown).map((l) => { const [sl, cls] = STATUS[l.status] || STATUS.new; return h("tr", { class: "click", onclick: () => openLead(l.id, (u) => { Object.assign(l, u); draw(); }) },
      h("td", {}, h("b", { style: { fontWeight: 500 } }, `${l.first_name} ${l.last_name}`.trim() || "—"), h("div", { class: "small muted" }, l.title)),
      h("td", {}, l.company), h("td", { class: "hide-m" }, l.phone || l.email), h("td", { class: "hide-m" }, { swap: "Sent details", scan: "Scanned", qr: "QR", manual: "Added" }[l.source]),
      h("td", {}, h("span", { class: "chip " + cls }, sl), l.odoo_id ? h("span", { class: "chip ok", style: { marginLeft: "4px" } }, "Odoo") : null), h("td", { class: "hide-m small muted" }, fmtDate(l.created_at))); }));
  };
  let qt; q.oninput = () => { clearTimeout(qt); qt = setTimeout(draw, 200); }; st.onchange = draw;
  const csv = () => { const cols = ["first_name", "last_name", "company", "title", "phone", "phone2", "email", "website", "interests", "notes", "source", "status", "created_at"];
    const esc = (x) => `"${String(Array.isArray(x) ? x.join("; ") : x ?? "").replace(/"/g, '""')}"`;
    download("wasla-contacts.csv", URL.createObjectURL(new Blob(["﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n")], { type: "text/csv" }))); };
  v.replaceChildren(header("Contacts", isAdmin() ? "Everyone your team met" : "People you met", h("button", { class: "btn outline sm", onclick: () => (rank() < 2 ? upgrade("export") : csv()) }, rank() < 2 ? lockBadge("export") : null, " Export CSV"), h("a", { class: "btn dark sm", href: appLink("#scan") }, "Add")),
    h("div", { class: "row", style: { marginBottom: "12px" } }, q, st, count),
    data.length ? h("div", { class: "panel", style: { padding: "6px 10px", overflowX: "auto" } }, h("table", {}, h("thead", {}, h("tr", {}, ["Name", "Company", "Contact", "How", "Status", "Date"].map((x, i) => h("th", { class: i === 2 || i === 3 || i === 5 ? "hide-m" : "" }, x)))), body), more)
      : h("div", { class: "panel empty" }, "No contacts yet. Share your card, or scan a paper card."));
  draw();
}
async function openLead(id, onChange) {
  const { data: l } = await sb.from("leads").select("*").eq("id", id).single(); if (!l) return;
  const stSel = h("select", {}, Object.entries(STATUS).map(([k, [lb]]) => h("option", { value: k, selected: l.status === k }, lb)));
  const notes = h("textarea", { rows: 4 }, l.notes);
  const save = async (patch) => { const { data, error } = await sb.from("leads").update(patch).eq("id", l.id).select().single(); if (error) return toast(errMsg(error)); Object.assign(l, data); onChange?.(data); toast("Saved"); };
  stSel.onchange = () => save({ status: stSel.value });
  let img = null; if (l.card_image_path) { const { data } = await sb.storage.from("scans").createSignedUrl(l.card_image_path, 600); if (data) img = h("img", { src: data.signedUrl, alt: "Business card", style: { width: "100%", borderRadius: "16px" } }); }
  const odooBtn = h("button", { class: "btn soft sm", onclick: async () => { odooBtn.disabled = true; const { data, error } = await sb.functions.invoke("odoo-sync", { body: { lead_id: l.id } }); odooBtn.disabled = false;
    if (error || data?.error) return toast("Odoo: " + (data?.error || error.message)); toast(`In Odoo CRM (#${data.odoo_id})`); Object.assign(l, { odoo_id: data.odoo_id }); onChange?.(l); } }, l.odoo_id ? `Update in Odoo (#${l.odoo_id})` : "Send to Odoo CRM");
  const kv = (k, v) => v ? h("div", { class: "li" }, h("div", { class: "t" }, h("span", {}, k), h("b", { style: { whiteSpace: "normal" } }, v))) : null;
  openDrawer(h("div", { class: "form", style: { marginTop: "48px" } },
    h("h2", {}, `${l.first_name} ${l.last_name}`.trim() || l.company), h("p", { class: "muted" }, [l.title, l.company].filter(Boolean).join(" · ")),
    img, h("div", { class: "list" }, kv("Mobile", l.phone), kv("Other phone", l.phone2), kv("Email", l.email), kv("Website", l.website), kv("Interested in", l.interests?.join(", ")),
      kv("Met", fmtDate(l.created_at) + " · " + ({ swap: "They sent their details", scan: "Scanned card", qr: "QR", manual: "Added by hand" }[l.source])), kv("Consent", l.consent ? "Agreed to be contacted" : "Not recorded"),
      l.odoo_error ? kv("Odoo error", l.odoo_error) : null),
    h("label", { class: "f" }, "Status", stSel), h("label", { class: "f" }, "Notes", notes), h("button", { class: "btn soft sm", onclick: () => save({ notes: notes.value }) }, "Save notes"),
    h("div", { class: "sec" }, "Follow up"), followUps(l, onChange), odooBtn,
    h("button", { class: "btn danger sm", onclick: async () => { if (!confirm("Delete this contact? This can't be undone.")) return; const { error } = await sb.from("leads").delete().eq("id", l.id); if (error) return toast(errMsg(error)); closeDrawer(); route(); } }, "Delete contact")));
}

// ---------------------------------------------------------------- team
async function team(v) {
  if (rank() < 3) return v.replaceChildren(header("Team", "Invite colleagues, give everyone a matching card and see every rep's contacts in one place."), h("div", { class: "panel upsell", style: { maxWidth: "620px" } }, lockBadge("team"), h("h2", {}, "Available on the Business plan"), h("p", { class: "muted" }, "Invite colleagues, give everyone a matching card and see every rep's contacts in one place."), h("div", { class: "row" }, h("button", { class: "btn dark", onclick: () => upgrade("team") }, "See what Business includes"))));
  const [{ data: mem }, { data: cards }, { data: inv }] = await Promise.all([
    sb.from("members").select("user_id, role, created_at").eq("org_id", S.org.id),
    sb.from("cards").select("id, user_id, slug, first_name, last_name, title, email, photo_path, published").eq("org_id", S.org.id),
    sb.from("invites").select("*").eq("org_id", S.org.id).is("used_at", null).gt("expires_at", new Date().toISOString()),
  ]);
  const seatsLeft = Math.max(0, (S.org.seats || 1) - (mem?.length || 0));
  const invite = async () => {
    if (!seatsLeft) return toast("No free seats. Upgrade your plan in Settings to add people.");
    const { data, error } = await sb.from("invites").insert({ org_id: S.org.id, role: "member", created_by: S.user.id }).select().single(); if (error) return toast(errMsg(error));
    const url = joinLink(data.code); try { await navigator.clipboard.writeText(url); toast("Invite link copied — send it to your colleague"); } catch { toast(url); } route();
  };
  v.replaceChildren(header("Team", `${mem?.length || 0} of ${S.org.seats || 1} seats used`, h("button", { class: "btn dark sm", onclick: invite }, "Invite someone")),
    h("div", { class: "panel" }, h("div", { class: "list" }, (mem || []).map((m) => { const c = cards?.find((x) => x.user_id === m.user_id) || {};
      return h("div", { class: "li" }, c.photo_path ? h("img", { src: photoUrl(c.photo_path), class: "av", style: { objectFit: "cover" } }) : h("div", { class: "av" }, initials(c.first_name, c.last_name)),
        h("div", { class: "t" }, h("b", {}, `${c.first_name || ""} ${c.last_name || ""}`.trim() || c.email || "Member"), h("span", {}, [c.title, c.slug ? `/c/${c.slug}` : ""].filter(Boolean).join(" · "))),
        h("span", { class: "chip" + (m.role === "owner" ? " ok" : "") }, m.role),
        c.slug ? h("a", { class: "btn soft sm", href: cardUrl(c.slug), target: "_blank", rel: "noopener" }, "Card") : null,
        m.role !== "owner" && m.user_id !== S.user.id ? h("button", { class: "btn soft sm", onclick: async () => { if (!confirm("Remove this person from the team? Their card stops working.")) return;
          if (c.id) await sb.from("cards").update({ published: false }).eq("id", c.id); const { error } = await sb.from("members").delete().eq("org_id", S.org.id).eq("user_id", m.user_id); if (error) return toast(errMsg(error)); route(); } }, "Remove") : null); }))),
    inv?.length ? h("div", { class: "panel", style: { marginTop: "14px" } }, h("div", { class: "sec" }, "Open invites"), h("div", { class: "list" }, inv.map((i) => h("div", { class: "li" },
      h("div", { class: "t" }, h("b", { style: { fontFamily: "monospace", fontSize: "13px" } }, joinLink(i.code).replace(/^https?:\/\//, "")), h("span", {}, `Expires ${fmtDate(i.expires_at)}`)),
      h("button", { class: "btn soft sm", onclick: async () => { try { await navigator.clipboard.writeText(joinLink(i.code)); toast("Copied"); } catch {} } }, "Copy"),
      h("button", { class: "btn soft sm", onclick: async () => { await sb.from("invites").delete().eq("code", i.code); route(); } }, "Cancel"))))) : null);
}

// ---------------------------------------------------------------- platform owner console (Wasla admins only)
const PLAN_LIST = ["free", "premium", "pro", "business", "enterprise"];
const PLAN_CHIP = { free: "", premium: "sky", pro: "ok", business: "hot", enterprise: "yel", teams: "hot", odoo: "hot" };
const planName = (p) => ({ free: "Free", premium: "Premium", pro: "Pro", business: "Business", enterprise: "Enterprise", teams: "Business", odoo: "Business" }[p] || p);
const ago = (d) => { if (!d) return "Never"; const s = (Date.now() - new Date(d)) / 1000; if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago"; if (s < 86400 * 30) return Math.round(s / 86400) + " d ago"; return fmtDate(d); };
const csvOf = (name, cols, rows) => { const esc = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
  download(name, URL.createObjectURL(new Blob(["\ufeff" + [cols.map((c) => c[0]).join(","), ...rows.map((r) => cols.map((c) => esc(c[1](r))).join(","))].join("\n")], { type: "text/csv" }))); };
const OWNER_TABS = [["overview", "Overview"], ["workspaces", "Workspaces"], ["people", "People"], ["orders", "Orders"]];
async function owner(v) {
  if (!S.platform) { location.hash = "#home"; return; }
  const q = new URLSearchParams(location.hash.split("?")[1] || ""); const tab = OWNER_TABS.some(([k]) => k === q.get("tab")) ? q.get("tab") : "overview";
  const tabs = h("div", { class: "tabs sharetabs otabs" }, OWNER_TABS.map(([k, n]) => h("a", { href: appLink("#owner?tab=" + k), class: k === tab ? "on" : "" }, n)));
  const body = h("div", {}, h("div", { class: "empty" }, h("span", { class: "spin" })));
  v.replaceChildren(header("Wasla admin", "Everyone registered on Wasla, their workspaces and the website orders. Only Wasla admins see this."), tabs, body);
  ({ overview: ownerOverview, workspaces: ownerOrgs, people: ownerPeople, orders: ownerOrders })[tab](body);
}
async function ownerOverview(el) {
  const { data: o, error } = await sb.rpc("admin_overview"); if (error) return el.replaceChildren(h("p", {}, errMsg(error)));
  const tile = (n, label, sub, href) => h(href ? "a" : "div", { class: "otile", href: href ? appLink(href) : null }, h("b", {}, String(n ?? 0)), h("span", {}, label), sub ? h("small", {}, sub) : null);
  const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); const r = (o.signups || []).find((x) => x.d === d); days.push({ d, n: r ? r.n : 0 }); }
  const mx = Math.max(1, ...days.map((x) => x.n)), bp = o.by_plan || {}, tot = Math.max(1, o.orgs);
  el.replaceChildren(
    h("div", { class: "otiles" },
      tile(o.users, "People registered", `+${o.users_7d} this week · +${o.users_30d} in 30 days`, "#owner?tab=people"),
      tile(o.orgs, "Workspaces", `${o.paid} paying${o.suspended ? ` · ${o.suspended} suspended` : ""}`, "#owner?tab=workspaces"),
      tile(o.cards, "Cards"), tile(o.contacts, "Contacts collected"), tile(o.views_30d, "Card views", "last 30 days"),
      tile(o.orders_new, "New website orders", o.orders_new ? "waiting for a reply" : "all answered", "#owner?tab=orders")),
    h("div", { class: "split2" },
      h("div", { class: "panel" }, h("div", { class: "sec" }, "Sign-ups, last 30 days"),
        h("div", { class: "obars" }, days.map((x) => h("i", { title: `${x.d}: ${x.n}`, style: { height: Math.max(3, (x.n / mx) * 100) + "%" } }))),
        h("div", { class: "row small muted", style: { justifyContent: "space-between" } }, h("span", {}, fmtDate(days[0].d)), h("span", {}, "Today"))),
      h("div", { class: "panel" }, h("div", { class: "sec" }, "Workspaces by plan"),
        h("div", { class: "list" }, PLAN_LIST.map((p) => { const n = (bp[p] || 0) + (p === "business" ? (bp.teams || 0) + (bp.odoo || 0) : 0);
          return h("div", { class: "oplan" }, h("span", { class: "chip " + PLAN_CHIP[p] }, planName(p)), h("div", { class: "ubar" }, h("i", { style: { width: (n / tot) * 100 + "%" } })), h("b", {}, String(n))); })))));
}
async function ownerOrgs(el) {
  const { data, error } = await sb.rpc("admin_orgs"); if (error) return el.replaceChildren(h("p", {}, errMsg(error)));
  const qi = h("input", { placeholder: "Search workspace or owner email…", style: { maxWidth: "320px" } });
  const pf = h("select", { style: { maxWidth: "170px" } }, h("option", { value: "" }, "All plans"), PLAN_LIST.map((p) => h("option", { value: p }, planName(p))), h("option", { value: "suspended" }, "Suspended"));
  const body = h("tbody"), count = h("span", { class: "small muted" }); let rows = data;
  const draw = () => { const s = qi.value.toLowerCase();
    rows = data.filter((o) => (!pf.value || (pf.value === "suspended" ? o.suspended_at : planName(o.plan) === planName(pf.value))) && (!s || [o.name, o.owner_email].join(" ").toLowerCase().includes(s)));
    count.textContent = `${rows.length} workspace${rows.length === 1 ? "" : "s"}`;
    body.replaceChildren(...rows.map((o) => h("tr", { class: "click", onclick: () => ownerOrg(o.id, draw) },
      h("td", {}, h("b", { style: { fontWeight: 500 } }, o.name), h("div", { class: "small muted" }, o.owner_email || "—")),
      h("td", {}, h("span", { class: "chip " + (PLAN_CHIP[o.plan] || "") }, planName(o.plan)), o.suspended_at ? h("span", { class: "chip warn", style: { marginLeft: "4px" } }, "Suspended") : null),
      h("td", { class: "hide-m" }, String(o.members)), h("td", { class: "hide-m" }, String(o.cards)), h("td", { class: "hide-m" }, String(o.contacts)), h("td", { class: "hide-m" }, String(o.views_30d)),
      h("td", { class: "small muted" }, ago(o.last_active)), h("td", { class: "hide-m small muted" }, fmtDate(o.created_at)))));
  };
  qi.oninput = pf.onchange = draw;
  const exp = h("button", { class: "btn outline sm", onclick: () => csvOf("wasla-workspaces.csv", [["Workspace", (o) => o.name], ["Owner", (o) => o.owner_email], ["Plan", (o) => planName(o.plan)], ["Seats", (o) => o.seats], ["People", (o) => o.members], ["Cards", (o) => o.cards], ["Contacts", (o) => o.contacts], ["Views 30d", (o) => o.views_30d], ["Suspended", (o) => (o.suspended_at ? "yes" : "")], ["Last active", (o) => o.last_active], ["Created", (o) => o.created_at]], rows) }, "Export CSV");
  el.replaceChildren(h("div", { class: "row", style: { marginBottom: "12px" } }, qi, pf, count, h("div", { class: "grow" }), exp),
    h("div", { class: "panel", style: { padding: "6px 10px", overflowX: "auto" } }, h("table", {}, h("thead", {}, h("tr", {}, ["Workspace", "Plan", "People", "Cards", "Contacts", "Views 30d", "Last active", "Created"].map((x, i) => h("th", { class: [2, 3, 4, 5, 7].includes(i) ? "hide-m" : "" }, x)))), body)));
  draw();
  const open = new URLSearchParams(location.hash.split("?")[1] || "").get("org"); if (open) ownerOrg(open, draw);
}
async function ownerOrg(id, redraw) {
  const { data: d, error } = await sb.rpc("admin_org", { p_org: id }); if (error) return toast(errMsg(error)); const o = d.org; if (!o) return toast("Workspace not found");
  const refresh = async () => { const { data } = await sb.rpc("admin_orgs"); const fresh = (data || []).find((x) => x.id === id); return fresh; };
  const plan = h("select", {}, PLAN_LIST.map((p) => h("option", { value: p, selected: planName(o.plan) === planName(p) }, planName(p))));
  const seats = h("input", { type: "number", min: 1, max: 5000, value: o.seats });
  const note = h("textarea", { rows: 3, placeholder: "Private note, e.g. paid by bank transfer until 31 Dec" }, o.admin_note || "");
  const after = async (msg) => { toast(msg); redraw && route(); ownerOrg(id, redraw); };
  const savePlan = async () => { const { error } = await sb.rpc("admin_set_plan", { p_org: id, p_plan: plan.value, p_seats: +seats.value || 1 }); if (error) return toast(errMsg(error)); after(`Plan changed to ${planName(plan.value)}`); };
  const suspend = async () => { const on = !o.suspended_at;
    if (!confirm(on ? `Suspend "${o.name}"? Their cards stop opening and new contacts are refused until you restore it.` : `Restore "${o.name}"? Their cards open again.`)) return;
    const { error } = await sb.rpc("admin_suspend", { p_org: id, p_on: on, p_note: note.value }); if (error) return toast(errMsg(error)); after(on ? "Workspace suspended" : "Workspace restored"); };
  const kv = (k, val) => h("div", { class: "li" }, h("div", { class: "t" }, h("span", {}, k), h("b", { style: { whiteSpace: "normal" } }, val)));
  openDrawer(h("div", { class: "form", style: { marginTop: "48px" } },
    h("h2", {}, o.name), h("p", { class: "muted" }, `Created ${fmtDate(o.created_at)}`, o.suspended_at ? h("span", { class: "chip warn", style: { marginLeft: "8px" } }, `Suspended ${fmtDate(o.suspended_at)}`) : null),
    h("div", { class: "list" }, kv("Plan", `${planName(o.plan)} · ${o.seats} seat${o.seats === 1 ? "" : "s"}`), kv("Contacts", `${d.contacts}${o.missed_contacts ? ` (+${o.missed_contacts} missed on Free)` : ""}`), kv("Events", String(d.events))),
    h("div", { class: "sec" }, "Change plan"),
    h("div", { class: "two" }, h("label", { class: "f" }, "Plan", plan), h("label", { class: "f" }, "Seats", seats)),
    h("p", { class: "small muted" }, "Use this after a customer pays you outside the app, or to give a free upgrade. Business needs at least 5 seats."),
    h("button", { class: "btn dark sm", onclick: savePlan }, "Save plan"),
    h("div", { class: "sec" }, `People (${d.members.length})`),
    h("div", { class: "list" }, d.members.map((m) => h("div", { class: "li" }, h("div", { class: "av" }, initials(m.name || m.email)), h("div", { class: "t" }, h("b", {}, m.name || m.email), h("span", {}, `${m.name ? m.email + " · " : ""}last sign-in ${ago(m.last_sign_in)}`)), h("span", { class: "chip" + (m.role === "owner" ? " ok" : "") }, m.role),
      h("a", { class: "btn soft sm", href: `mailto:${m.email}` }, "Email")))),
    h("div", { class: "sec" }, `Cards (${d.cards.length})`),
    h("div", { class: "list" }, d.cards.length ? d.cards.map((c) => h("div", { class: "li" }, h("div", { class: "t" }, h("b", {}, c.name || c.slug), h("span", {}, `/c/${c.slug} · ${c.views} views${c.published ? "" : " · hidden"}`)), h("a", { class: "btn soft sm", href: cardUrl(c.slug), target: "_blank", rel: "noopener" }, "Open"))) : h("p", { class: "small muted" }, "No cards yet.")),
    h("div", { class: "sec" }, "Admin note"), note,
    h("div", { class: "row" }, h("button", { class: "btn soft sm", onclick: async () => { const { error } = await sb.rpc("admin_set_note", { p_org: id, p_note: note.value }); toast(error ? errMsg(error) : "Note saved"); } }, "Save note"),
      h("button", { class: "btn " + (o.suspended_at ? "dark" : "danger") + " sm", onclick: suspend }, o.suspended_at ? "Restore workspace" : "Suspend workspace"))));
}
async function ownerPeople(el) {
  const { data, error } = await sb.rpc("admin_users"); if (error) return el.replaceChildren(h("p", {}, errMsg(error)));
  const qi = h("input", { placeholder: "Search name, email or workspace…", style: { maxWidth: "320px" } });
  const via = h("select", { style: { maxWidth: "170px" } }, h("option", { value: "" }, "Any sign-in"), ["email", "google", "azure", "apple"].map((p) => h("option", { value: p }, { email: "Email", google: "Google", azure: "Microsoft", apple: "Apple" }[p])), h("option", { value: "none" }, "No workspace yet"));
  const body = h("tbody"), count = h("span", { class: "small muted" }); let rows = data;
  const VIA = { email: "Email", google: "Google", azure: "Microsoft", apple: "Apple" };
  const draw = () => { const s = qi.value.toLowerCase();
    rows = data.filter((u) => (!via.value || (via.value === "none" ? !u.workspaces.length : u.provider === via.value)) && (!s || [u.email, u.name, ...u.workspaces.map((w) => w.name)].join(" ").toLowerCase().includes(s)));
    count.textContent = `${rows.length} ${rows.length === 1 ? "person" : "people"}`;
    body.replaceChildren(...rows.map((u) => h("tr", { class: "click", onclick: () => ownerPerson(u) },
      h("td", {}, h("b", { style: { fontWeight: 500 } }, u.name || u.email), u.is_admin ? h("span", { class: "chip ok", style: { marginLeft: "6px" } }, "Wasla admin") : null, h("div", { class: "small muted" }, u.name ? u.email : "")),
      h("td", {}, u.workspaces.length ? u.workspaces.map((w) => h("div", { class: "small" }, `${w.name} `, h("span", { class: "muted" }, `· ${w.role} · ${planName(w.plan)}`))) : h("span", { class: "small muted" }, "No workspace yet")),
      h("td", { class: "hide-m small" }, VIA[u.provider] || u.provider), h("td", { class: "hide-m small muted" }, fmtDate(u.created_at)), h("td", { class: "small muted" }, ago(u.last_sign_in_at)))));
  };
  qi.oninput = via.onchange = draw;
  const exp = h("button", { class: "btn outline sm", onclick: () => csvOf("wasla-people.csv", [["Name", (u) => u.name], ["Email", (u) => u.email], ["Sign-in", (u) => VIA[u.provider] || u.provider], ["Workspaces", (u) => u.workspaces.map((w) => `${w.name} (${w.role}, ${planName(w.plan)})`).join("; ")], ["Joined", (u) => u.created_at], ["Last sign-in", (u) => u.last_sign_in_at]], rows) }, "Export CSV");
  el.replaceChildren(h("div", { class: "row", style: { marginBottom: "12px" } }, qi, via, count, h("div", { class: "grow" }), exp),
    h("div", { class: "panel", style: { padding: "6px 10px", overflowX: "auto" } }, h("table", {}, h("thead", {}, h("tr", {}, ["Person", "Workspace", "Signs in with", "Joined", "Last sign-in"].map((x, i) => h("th", { class: i === 2 || i === 3 ? "hide-m" : "" }, x)))), body)));
  draw();
}
function ownerPerson(u) {
  const toggle = async () => { if (!confirm(u.is_admin ? `Remove ${u.email} as a Wasla admin?` : `Make ${u.email} a Wasla admin? They will see every person, workspace and order on Wasla.`)) return;
    const { error } = await sb.rpc("admin_grant", { p_email: u.email, p_on: !u.is_admin }); if (error) return toast(errMsg(error) === "cannot_remove_self" ? "You can't remove yourself." : errMsg(error)); toast("Saved"); route(); };
  openDrawer(h("div", { class: "form", style: { marginTop: "48px" } },
    h("h2", {}, u.name || u.email), h("p", { class: "muted" }, u.email),
    h("div", { class: "list" },
      h("div", { class: "li" }, h("div", { class: "t" }, h("span", {}, "Joined"), h("b", {}, fmtDate(u.created_at)))),
      h("div", { class: "li" }, h("div", { class: "t" }, h("span", {}, "Last sign-in"), h("b", {}, ago(u.last_sign_in_at))))),
    h("div", { class: "sec" }, "Workspaces"),
    h("div", { class: "list" }, u.workspaces.length ? u.workspaces.map((w) => h("div", { class: "li" }, h("div", { class: "t" }, h("b", {}, w.name), h("span", {}, `${w.role} · ${planName(w.plan)}`)),
      h("a", { class: "btn soft sm", href: appLink(`#owner?tab=workspaces&org=${w.id}`) }, "Manage"))) : h("p", { class: "small muted" }, "Signed up but hasn't created a workspace yet.")),
    h("div", { class: "row" }, h("a", { class: "btn soft sm", href: `mailto:${u.email}` }, "Email them"),
      h("button", { class: "btn " + (u.is_admin ? "danger" : "outline") + " sm", onclick: toggle }, u.is_admin ? "Remove Wasla admin" : "Make Wasla admin"))));
}
async function ownerOrders(el) {
  const { data, error } = await sb.rpc("admin_inquiries"); if (error) return el.replaceChildren(h("p", {}, errMsg(error)));
  const ST = { new: ["New", "yel"], contacted: ["Contacted", "sky"], won: ["Won", "ok"], lost: ["Lost", "warn"] };
  const sf = h("select", { style: { maxWidth: "170px" } }, h("option", { value: "" }, "All statuses"), Object.entries(ST).map(([k, [l]]) => h("option", { value: k }, l)));
  const list = h("div", { class: "list olist" });
  const what = (i) => [i.plan === "nfc" ? "NFC cards" : i.plan ? planName(i.plan === "ent" ? "enterprise" : i.plan) : { demo: "Demo request", question: "Question" }[i.kind] || "Order",
    i.plan && i.plan !== "nfc" && i.billing ? i.billing : "", i.seats > 1 ? `${i.seats} people` : "", i.nfc_qty ? `${i.nfc_qty} NFC card${i.nfc_qty === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
  const draw = () => list.replaceChildren(...(data.filter((i) => !sf.value || i.status === sf.value).map((i) => {
    const s = h("select", { style: { maxWidth: "140px" } }, Object.entries(ST).map(([k, [l]]) => h("option", { value: k, selected: i.status === k }, l)));
    s.onchange = async () => { const { error } = await sb.rpc("admin_inquiry_status", { p_id: i.id, p_status: s.value }); if (error) return toast(errMsg(error)); i.status = s.value; toast("Saved"); };
    return h("div", { class: "li", style: { alignItems: "flex-start" } },
      h("div", { class: "t" }, h("b", {}, `${i.name}${i.company ? " · " + i.company : ""}`), h("span", {}, `${what(i)} · ${fmtDate(i.created_at)}`),
        i.message ? h("span", { style: { whiteSpace: "normal", color: "var(--ink)" } }, i.message) : null,
        h("span", {}, i.email ? h("a", { href: `mailto:${i.email}` }, i.email) : null, i.email && i.phone ? " · " : "", i.phone ? h("a", { href: waLink(i.phone) || `tel:${i.phone}`, target: "_blank", rel: "noopener" }, i.phone) : null)),
      h("span", { class: "chip " + ST[i.status][1] }, ST[i.status][0]), s); })));
  sf.onchange = draw;
  el.replaceChildren(h("div", { class: "row", style: { marginBottom: "12px" } }, sf, h("span", { class: "small muted" }, `${data.length} order${data.length === 1 ? "" : "s"} and enquiries from waslacard.com`)),
    data.length ? h("div", { class: "panel" }, list) : h("div", { class: "panel empty" }, "No orders from the website yet."));
  draw();
}

// ---------------------------------------------------------------- events
async function events(v) {
  if (rank() < 3) return v.replaceChildren(header("Events", "Tag every contact with the event, show your hall and stand on cards, and see results per event."), h("div", { class: "panel upsell", style: { maxWidth: "620px" } }, lockBadge("events"), h("h2", {}, "Available on the Business plan"), h("p", { class: "muted" }, "Tag every contact with the event, show your hall and stand on cards, and see results per event."), h("div", { class: "row" }, h("button", { class: "btn dark", onclick: () => upgrade("events") }, "See what Business includes"))));
  const { data } = await sb.from("events").select("*").eq("org_id", S.org.id).order("starts_on", { ascending: false }); S.events = data || [];
  const f = h("form", { class: "panel form" }, h("div", { class: "sec" }, "New event"),
    h("label", { class: "f" }, "Name", h("input", { name: "name", required: true, placeholder: "GITEX Global 2026" })),
    h("label", { class: "f" }, "Where", h("input", { name: "location", placeholder: "Dubai Exhibition Centre, Expo City" })),
    h("div", { class: "two" }, h("label", { class: "f" }, "Starts", h("input", { type: "date", name: "starts_on" })), h("label", { class: "f" }, "Ends", h("input", { type: "date", name: "ends_on" }))),
    h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("input", { type: "checkbox", name: "all", checked: true, style: { width: "auto" } }), "Show it on everyone's card"),
    h("button", { class: "btn dark" }, "Add event"));
  f.onsubmit = async (e) => { e.preventDefault(); const fd = Object.fromEntries(new FormData(f));
    const { data: ev, error } = await sb.from("events").insert({ org_id: S.org.id, name: fd.name.trim(), location: fd.location.trim(), starts_on: fd.starts_on || null, ends_on: fd.ends_on || null }).select().single();
    if (error) return toast(errMsg(error)); if (fd.all) { await sb.from("cards").update({ event_id: ev.id }).eq("org_id", S.org.id); if (S.card) S.card.event_id = ev.id; } toast("Event added"); route(); };
  v.replaceChildren(header("Events", "Contacts you collect are tagged with the event on your card."),
    h("div", { class: "grid g2", style: { alignItems: "start" } },
      h("div", { class: "panel" }, S.events.length ? h("div", { class: "list" }, S.events.map((e) => h("div", { class: "li" },
        h("div", { class: "t" }, h("b", {}, e.name), h("span", {}, [e.location, e.starts_on && fmtDate(e.starts_on) + (e.ends_on ? " – " + fmtDate(e.ends_on) : "")].filter(Boolean).join(" · "))),
        h("label", { class: "switch", title: "Active" }, h("input", { type: "checkbox", checked: e.active, onchange: async (x) => { await sb.from("events").update({ active: x.target.checked }).eq("id", e.id); } }), h("span"))))) : h("div", { class: "empty" }, "No events yet.")),
      f));
}

// ---------------------------------------------------------------- settings
async function settings(v) {
  const s = S.settings; const admin = isAdmin();
  const { data: hasKey } = admin ? await sb.rpc("has_odoo_key", { p_org: S.org.id }) : { data: false };
  const sw = (k, label, sub) => h("div", { class: "set" }, h("div", {}, h("b", { style: { fontWeight: 500 } }, label), h("div", { class: "small muted" }, sub)),
    h("label", { class: "switch" }, h("input", { type: "checkbox", checked: !!s[k], disabled: !admin, onchange: (e) => saveSet({ [k]: e.target.checked }) }), h("span")));
  async function saveSet(patch) { const { data, error } = await sb.from("org_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("org_id", S.org.id).select().single(); if (error) return toast(errMsg(error)); S.settings = data; toast("Saved"); }
  const of = h("form", { class: "form" },
    h("label", { class: "f" }, "Odoo URL", h("input", { name: "odoo_url", value: s.odoo_url || "", placeholder: "https://yourcompany.odoo.com" })),
    h("div", { class: "two" }, h("label", { class: "f" }, "Database", h("input", { name: "odoo_db", value: s.odoo_db || "" })), h("label", { class: "f" }, "Login email", h("input", { name: "odoo_login", value: s.odoo_login || "" }))),
    h("label", { class: "f" }, `API key ${hasKey ? "(saved — leave blank to keep)" : ""}`, h("input", { name: "key", type: "password", autocomplete: "off", placeholder: hasKey ? "••••••••" : "Odoo → Preferences → Account Security → New API key" })),
    h("label", { class: "f" }, "Tag for new leads", h("input", { name: "odoo_tag", value: s.odoo_tag || "Wasla" })),
    h("div", { class: "row" }, h("button", { class: "btn dark sm" }, "Save connection"), h("button", { type: "button", class: "btn outline sm", onclick: async () => {
      const { data, error } = await sb.functions.invoke("odoo-sync", { body: { test: true, org_id: S.org.id } }); toast(error || data?.error ? "Couldn't connect: " + (data?.error || error.message) : `Connected to Odoo as user #${data.uid}`); } }, "Test")));
  of.onsubmit = async (e) => { e.preventDefault(); const fd = Object.fromEntries(new FormData(of));
    if (fd.odoo_url && !/^https:\/\//.test(fd.odoo_url)) return toast("The Odoo URL must start with https://");
    if (fd.key) { const { error } = await sb.rpc("set_odoo_key", { p_org: S.org.id, p_key: fd.key }); if (error) return toast(errMsg(error)); }
    saveSet({ odoo_url: fd.odoo_url.trim().replace(/\/+$/, ""), odoo_db: fd.odoo_db.trim(), odoo_login: fd.odoo_login.trim(), odoo_tag: fd.odoo_tag.trim() || "Wasla" }); };
  const tf = h("form", { class: "form" },
    h("label", { class: "f" }, "WhatsApp message", h("textarea", { name: "wa_template", rows: 3 }, s.wa_template || DEF_WA)),
    h("label", { class: "f" }, "Email subject", h("input", { name: "email_subject", value: s.email_subject || "Great meeting you" })),
    h("label", { class: "f" }, "Email message", h("textarea", { name: "email_body", rows: 8 }, s.email_body || DEF_MAIL)),
    h("p", { class: "small muted" }, "You can use {first_name}, {company}, {event}, {my_name}, {my_company}, {card_link}."), h("button", { class: "btn dark sm", disabled: !admin }, "Save messages"));
  tf.onsubmit = (e) => { e.preventDefault(); saveSet(Object.fromEntries(new FormData(tf))); };
  const nameIn = h("input", { value: S.org.name, disabled: !admin });
  const logo = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true, onchange: async (e) => { const fl = e.target.files[0]; if (!fl) return;
    const b = await toBlob(canvasOf(await loadImg(URL.createObjectURL(fl)), 600), "image/png"); const p = `${S.org.id}/logo-${Date.now()}.png`;
    const { error } = await sb.storage.from("photos").upload(p, b, { contentType: "image/png" }); if (error) return toast(errMsg(error));
    const r = await sb.from("orgs").update({ logo_path: p }).eq("id", S.org.id).select().single(); if (r.error) return toast(errMsg(r.error)); S.org = r.data; toast("Logo updated"); route(); } });
  const PLANS = [["free", "Free", "AED 0", "For individuals", "1 card, wallet, QR, email signature, backgrounds, scanner, 50 contacts"],
    ["premium", "Premium", "AED 19/mo", "For individuals", "5 cards, your logo and colours, cover and studio photo, no Wasla branding"],
    ["pro", "Pro", "AED 39/mo", "For individuals", "Follow-up templates, exports, Odoo CRM, Zapier/Make/n8n webhooks"],
    ["business", "Business", "AED 20/person/mo", "For teams", "Team cards, company branding, events, team dashboard — from 5 people"],
    ["enterprise", "Enterprise", "Custom", "For organisations", "Volume pricing, Odoo set up for you, onboarding, NFC printing"]];
  v.replaceChildren(header("Settings", S.org.name, S.platform ? h("a", { class: "btn dark sm", href: appLink("#owner") }, "Wasla admin") : null),
    h("div", { class: "grid g2", style: { alignItems: "start" } },
      h("div", { class: "form" },
        h("div", { class: "panel form" }, h("div", { class: "sec" }, "Company"), h("label", { class: "f" }, "Name", nameIn),
          h("div", { class: "row" }, S.org.logo_path ? h("img", { src: photoUrl(S.org.logo_path), style: { maxHeight: "40px", maxWidth: "160px" } }) : null,
            admin ? h("button", { class: "btn soft sm", onclick: () => logo.click() }, S.org.logo_path ? "Change logo" : "Upload logo") : null, logo,
            admin ? h("button", { class: "btn dark sm", onclick: async () => { const r = await sb.from("orgs").update({ name: nameIn.value.trim() }).eq("id", S.org.id).select().single(); if (r.error) return toast(errMsg(r.error)); S.org = r.data; toast("Saved"); } }, "Save name") : null)),
        admin ? h("a", { class: "panel row", href: appLink("#integrations"), style: { justifyContent: "space-between" } }, h("span", {}, h("b", { style: { fontWeight: 500 } }, "Integrations"), h("br"), h("span", { class: "small muted" }, "Odoo CRM, Zapier, Make, n8n, Google and Outlook contacts")), h("span", {}, "→")) : null),
      h("div", { class: "form" },
        h("div", { class: "panel form" }, h("div", { class: "sec" }, "Thank-you messages"), tf),
        h("div", { class: "panel form" }, h("div", { class: "sec" }, "Plan"),
          h("div", { class: "grid g2" }, PLANS.map(([k, n, p, u, d]) => h("div", { class: "plan" + ((S.org.plan === k || (k === "business" && ["teams", "odoo"].includes(S.org.plan))) ? " cur" : "") }, h("div", { class: "row", style: { justifyContent: "space-between" } }, h("span", { class: "small muted" }, n), h("span", { class: "chip" }, u)), h("b", {}, p), h("span", { class: "small" }, d),
            S.org.plan === k ? h("span", { class: "chip ok" }, "Your plan") : k === "free" ? null : h("a", { class: "btn " + (k === "enterprise" ? "outline" : "dark") + " sm", href: "https://waslacard.com/#order", target: "_blank", rel: "noopener" }, k === "enterprise" ? "Contact sales" : "Upgrade")))),
          h("p", { class: "small muted" }, "Online checkout is coming soon. To upgrade now, contact the Wasla team.")),
        h("div", { class: "panel row" }, h("span", { class: "small muted", style: { flex: 1 } }, S.user.email), h("button", { class: "btn outline sm", onclick: () => sb.auth.signOut() }, "Sign out")))));
}

// Wasla dashboard: sign-in, onboarding, card editor, scanner, leads, team, events, settings.
import { cardLink, joinLink, appLink, BASE, sb, FN, photoUrl, h, $, $$, toast, waLink, digits, qrSvg, qrPng, download, leadVcard, parseCard, loadImg, canvasOf, toBlob, composePortrait, cropPortrait } from "./lib.js?v=16";
import { SUPABASE_ANON_KEY } from "./config.js?v=16";

const S = { user: null, org: null, role: "member", card: null, settings: null, events: [], fx: {} };
const isAdmin = () => S.role === "owner" || S.role === "admin";
const cardUrl = (slug = S.card?.slug) => cardLink(slug);
const app = () => $("#app");
const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2.2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M15 10h3M15 13h3"/></svg>',
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/></svg>',
  leads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c1.8.6 3 2.4 3.5 5"/></svg>',
  team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M7 20c.6-3 2.6-5 5-5s4.4 2 5 5M1.5 18c.4-1.8 1.6-3 3.5-3M22.5 18c-.4-1.8-1.6-3-3.5-3"/></svg>',
  events: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
};
const NAV = [["home", "Home"], ["card", "My card"], ["scan", "Scan"], ["leads", "Leads"], ["team", "Team", 1], ["events", "Events", 1], ["settings", "Settings"]];
const STATUS = { new: ["New", "yel"], contacted: ["Contacted", "sky"], hot: ["Hot", "hot"], won: ["Won", "ok"], lost: ["Lost", "warn"] };
const INTS = ["Our services", "Partnership", "Pricing", "A demo", "Careers"];
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const initials = (a = "", b = "") => ((a[0] || "") + (b[0] || "")).toUpperCase() || "•";
const errMsg = (e) => ({ slug_taken: "That link is taken — try another.", invite_invalid: "This invite link has expired or was already used.", no_seats: "This team has no free seats. Ask the owner to add one.", "not signed in": "Please sign in again." }[e?.message] || e?.message || "Something went wrong.");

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

async function boot(session) {
  S.user = session.user;
  const { data: mem } = await sb.from("members").select("org_id, role, orgs(*)").eq("user_id", S.user.id).limit(1);
  if (!mem?.length) return onboard();
  S.org = mem[0].orgs; S.role = mem[0].role;
  const [{ data: card }, { data: st }, { data: ev }] = await Promise.all([
    sb.from("cards").select("*").eq("org_id", S.org.id).eq("user_id", S.user.id).order("created_at"),
    sb.from("org_settings").select("*").eq("org_id", S.org.id).maybeSingle(),
    sb.from("events").select("*").eq("org_id", S.org.id).order("starts_on", { ascending: false }),
  ]);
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
const QS = new URLSearchParams(location.search);
const PREFILL = { name: QS.get("name") || "", email: QS.get("email") || "", phone: QS.get("phone") || "", company: QS.get("company") || "", ref: QS.get("ref") || "" };
if (PREFILL.ref) try { localStorage.setItem("wl-ref", PREFILL.ref); } catch {}
function authView(mode = joinCode || location.hash === "#signup" || QS.has("signup") ? "up" : "in") {
  const err = h("div", { class: "small", style: { color: "var(--bad)" }, hidden: true });
  const email = h("input", { type: "email", autocomplete: "email", required: true, placeholder: "you@company.com", value: PREFILL.email || null });
  const pass = h("input", { type: "password", autocomplete: mode === "up" ? "new-password" : "current-password", required: true, minlength: 8, placeholder: "At least 8 characters" });
  const btn = h("button", { class: "btn dark", type: "submit" }, mode === "up" ? "Create account" : "Sign in");
  const f = h("form", { class: "form" },
    h("label", { class: "f" }, "Work email", email), h("label", { class: "f" }, "Password", pass), err, btn,
    mode === "in" ? h("button", { type: "button", class: "small muted", onclick: forgot }, "Forgot password?") : null);
  async function forgot() {
    if (!email.value) { err.hidden = false; err.textContent = "Type your email first."; return; }
    await sb.auth.resetPasswordForEmail(email.value, { redirectTo: appLink() }); toast("Check your email for a reset link.");
  }
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true; btn.disabled = true;
    const r = mode === "up" ? await sb.auth.signUp({ email: email.value, password: pass.value, options: { emailRedirectTo: joinCode ? joinLink(joinCode) : appLink(), data: { full_name: PREFILL.name || undefined, company: PREFILL.company || undefined, phone: PREFILL.phone || undefined, ref: (() => { try { return localStorage.getItem("wl-ref") || undefined; } catch { return undefined; } })() } } })
                            : await sb.auth.signInWithPassword({ email: email.value, password: pass.value });
    btn.disabled = false;
    if (r.error) { err.hidden = false; err.textContent = r.error.message; return; }
    if (mode === "up" && !r.data.session) app().replaceChildren(h("div", { class: "auth" }, h("div", { class: "panel" }, h("h2", {}, "Check your inbox"), h("p", { class: "muted" }, `We sent a confirmation link to ${email.value}. Open it on this device to continue.`))));
  };
  app().replaceChildren(h("div", { class: "auth" }, h("div", { class: "panel" },
    h("div", { class: "brand", style: { padding: 0 } }, h("img", { src: "assets/mark.svg?v=2", alt: "" }), "wasla"),
    h("h2", { style: { fontSize: "26px", fontWeight: 400 } }, joinCode ? "Join your team" : mode === "up" ? "Create your free digital card" : "Welcome back"),
    mode === "up" && PREFILL.ref && !joinCode ? h("p", { class: "small muted" }, "Share your details with a tap, scan paper cards and follow up on WhatsApp. Free, no app needed.") : null,
    h("div", { class: "tabs" }, h("button", { class: mode === "in" ? "on" : "", onclick: () => authView("in") }, "Sign in"), h("button", { class: mode === "up" ? "on" : "", onclick: () => authView("up") }, "New account")),
    f)));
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
  const items = NAV.filter(([, , adm]) => !adm || isAdmin());
  const link = ([k, label]) => h("a", { href: appLink("#" + k), "data-k": k, class: k === "scan" ? "scanbtn" : "" , html: ICON[k] + `<span>${label}</span>` });
  app().replaceChildren(h("div", { class: "shell" },
    h("nav", { class: "side" }, h("div", { class: "brand" }, h("img", { src: "assets/mark.svg?v=2", alt: "" }), "wasla"), items.map(link), h("div", { class: "grow" }),
      h("a", { href: cardUrl(), target: "_blank", rel: "noopener", html: ICON.card + "<span>View my card ↗</span>" }),
      h("div", { class: "who" }, h("b", { style: { color: "var(--ink)", fontWeight: 500 } }, S.org.name), h("br"), S.user.email)),
    h("main", { id: "view" }),
    h("nav", { class: "tabbar" }, ["home", "card", "scan", "leads", "settings"].map((k) => link(NAV.find((n) => n[0] === k))))));
}
const VIEWS = { home, card: cardView, scan, leads, team, events, settings };
function route() {
  let k = (location.hash || "#home").slice(1).split("?")[0]; if (!VIEWS[k] || ((k === "team" || k === "events") && !isAdmin())) k = "home";
  $$("nav a[data-k]").forEach((a) => a.classList.toggle("on", a.dataset.k === k)); closeDrawer();
  const v = $("#view"); v.replaceChildren(h("div", { class: "empty" }, h("span", { class: "spin" }))); window.scrollTo(0, 0); VIEWS[k](v);
}
const header = (title, sub, ...actions) => h("div", { class: "hd" }, h("div", {}, h("h1", {}, title), sub ? h("p", { class: "muted small", style: { marginTop: "4px" } }, sub) : null), h("div", { class: "row" }, actions));
function openDrawer(...kids) { $("#drawer").replaceChildren(h("button", { class: "btn soft sm", style: { float: "right" }, onclick: closeDrawer }, "Close"), ...kids); $("#drawer").classList.add("on"); $("#scrim").classList.add("on"); }
function closeDrawer() { $("#drawer").classList.remove("on"); $("#scrim").classList.remove("on"); }
$("#scrim").onclick = closeDrawer;

// ---------------------------------------------------------------- home
async function home(v) {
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
  v.replaceChildren(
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
function shareSheet() {
  const url = cardUrl();
  openDrawer(h("div", { class: "form", style: { marginTop: "40px" } },
    h("h2", {}, "Share my card"), h("div", { class: "panel", style: { padding: "16px" }, html: qrSvg(url) }),
    h("input", { value: url, readonly: true, onclick: (e) => e.target.select() }),
    h("div", { class: "row" },
      h("button", { class: "btn dark sm", onclick: async () => { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast(url); } } }, "Copy link"),
      h("button", { class: "btn outline sm", onclick: () => download(`${S.card.slug}-qr.png`, qrPng(url)) }, "Download QR"),
      h("a", { class: "btn soft sm", href: url, target: "_blank", rel: "noopener" }, "Open card")),
    S.fx.wallet ? h("a", { class: "btn dark", href: `${FN("wallet-pass")}?slug=${S.card.slug}&site=${encodeURIComponent(url)}` }, " Add to Apple Wallet") :
      h("div", { class: "panel small", style: { background: "var(--mint)", boxShadow: "none" } }, h("b", {}, "Quick share from your iPhone: "),
        "Settings → Accessibility → Touch → Back Tap → Double Tap → choose a Shortcut that opens ", h("code", {}, url + "#qr"), ". Double-tap the back of your phone and your QR is on screen."),
    h("p", { class: "small muted" }, "Tip: add your link to your email signature and LinkedIn profile too.")));
}

// ---------------------------------------------------------------- my card editor
async function cardView(v) {
  if (S.card) { const { data: fresh } = await sb.from("cards").select("*").eq("id", S.card.id).maybeSingle(); if (fresh) { Object.assign(S.card, fresh); const i = S.cards.findIndex((x) => x.id === fresh.id); if (i >= 0) S.cards[i] = S.card; } }
  const c = S.card; if (!c) return v.replaceChildren(h("p", {}, "No card yet."));
  const frame = h("iframe", { src: cardUrl() + (cardUrl().includes("?") ? "&" : "?") + "preview=" + Date.now(), title: "Card preview" });
  const previewBox = h("div", { class: "preview" }, h("div", { class: "sec", style: { marginBottom: "8px" } }, "Live preview"), frame);
  const inp = (k, label, extra = {}) => h("label", { class: "f" }, label, h(extra.textarea ? "textarea" : "input", { name: k, value: extra.textarea ? null : c[k] ?? "", rows: extra.textarea ? 3 : null, ...extra.attrs }, extra.textarea ? c[k] ?? "" : null));
  const photoBox = h("div", { class: "ph" }, c.photo_path ? h("img", { src: photoUrl(c.photo_path, Date.now()), alt: "" }) : h("div", { class: "empty" }, initials(c.first_name, c.last_name)));
  const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: (e) => e.target.files[0] && uploadPhoto(e.target.files[0]) });
  const enhance = h("input", { type: "checkbox", checked: true });
  const status = h("div", { class: "small muted" });
  const evSel = h("select", { name: "event_id" }, h("option", { value: "" }, "— none —"), S.events.filter((e) => e.active).map((e) => h("option", { value: e.id, selected: e.id === c.event_id }, e.name)));
  const layout = { value: c.layout || "framed" };
  const stylePanel = buildStylePanel(c, async (patch) => {
    const { data, error } = await sb.from("cards").update(patch).eq("id", c.id).select().single(); if (error) return toast(errMsg(error));
    Object.assign(c, data); S.card = c; layout.value = c.layout; frame.src = cardUrl() + (cardUrl().includes("?") ? "&" : "?") + "preview=" + Date.now();
  });
  const f = h("form", { class: "form" },
    stylePanel,
    h("div", { class: "panel form" }, h("div", { class: "sec" }, "Photo"),
      h("div", { class: "row", style: { alignItems: "flex-start", flexWrap: "nowrap" } }, photoBox,
        h("div", { class: "form", style: { flex: 1 } },
          h("button", { type: "button", class: "btn dark sm", onclick: () => file.click() }, c.photo_path ? "Change photo" : "Upload photo"), file,
          h("label", { class: "row small", style: { flexWrap: "nowrap" } }, h("span", { class: "switch" }, enhance, h("span")), h("span", {}, "Studio finish: remove the background and add a soft backdrop that matches you")),
          h("p", { class: "small muted" }, "Best: a sharp phone photo from the chest up, facing a window, no filters."), status))),
    h("div", { class: "panel form" }, h("div", { class: "sec" }, "About you"),
      h("div", { class: "two" }, inp("first_name", "First name"), inp("last_name", "Last name")),
      h("div", { class: "two" }, inp("title", "Job title"), inp("company", "Company")),
      h("div", { class: "two" }, inp("name_ar", "Name in Arabic", { attrs: { dir: "rtl" } }), inp("title_ar", "Title in Arabic", { attrs: { dir: "rtl" } })),
      inp("company_ar", "Company in Arabic", { attrs: { dir: "rtl" } }),
      inp("status_line", "Status line", { attrs: { placeholder: "At GITEX · Hall 5, Stand B12" } }),
      inp("bio", "Short bio", { textarea: true })),
    h("div", { class: "panel form" }, h("div", { class: "sec" }, "Contact"),
      h("div", { class: "two" }, inp("phone", "Mobile", { attrs: { type: "tel", placeholder: "+971 5…" } }), inp("whatsapp", "WhatsApp number", { attrs: { type: "tel", placeholder: "Same as mobile" } })),
      h("div", { class: "two" }, inp("email", "Email", { attrs: { type: "email" } }), inp("website", "Website")),
      inp("linkedin", "LinkedIn URL"), inp("address", "Address")),
    h("div", { class: "panel form" }, h("div", { class: "sec" }, "Card"),
      h("div", { class: "two" }, inp("label", "Card name (only you see it)", { attrs: { placeholder: "Business, Personal, GITEX…" } }), h("label", { class: "f" }, "Event", evSel)),
      h("div", { class: "two" }, inp("guide_label", "Download button text", { attrs: { placeholder: "Company profile (PDF)" } }), inp("guide_url", "Download link (https://…)"))),
    h("div", { class: "row savebar", style: { position: "sticky", bottom: "16px", zIndex: 5 } }, h("button", { class: "btn dark", type: "submit" }, "Save changes"), h("a", { class: "btn outline", href: cardUrl(), target: "_blank", rel: "noopener" }, "Open card ↗")));
  f.onsubmit = async (e) => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(f));
    const keys = ["label", "first_name", "last_name", "name_ar", "title", "title_ar", "company", "company_ar", "phone", "whatsapp", "email", "website", "linkedin", "address", "bio", "status_line", "guide_label", "guide_url"];
    const patch = Object.fromEntries(keys.map((k) => [k, (fd[k] ?? "").trim()])); patch.event_id = fd.event_id || null;
    if (patch.whatsapp === "" && patch.phone) patch.whatsapp = patch.phone;
    if (patch.guide_url && !/^https:\/\//.test(patch.guide_url)) return toast("The download link must start with https://");
    const { data, error } = await sb.from("cards").update(patch).eq("id", c.id).select().single();
    if (error) return toast(errMsg(error)); Object.assign(c, data); S.card = c; toast("Saved"); frame.src = cardUrl() + (cardUrl().includes("?") ? "&" : "?") + "preview=" + Date.now();
  };
  async function uploadPhoto(fileObj) {
    try {
      status.replaceChildren(h("span", { class: "spin" }), " Preparing your photo…");
      const lay = layout.value; let out, studio = false;
      const probe = await loadImg(URL.createObjectURL(fileObj));
      if (Math.min(probe.naturalWidth, probe.naturalHeight) < 600) toast("This photo is quite small, so it may look blurry. A recent phone photo works best.");
      if (enhance.checked && S.fx.enhance) {
        status.lastChild.textContent = " Removing background…";
        const fd = new FormData(); fd.append("image", await toBlob(canvasOf(await loadImg(URL.createObjectURL(fileObj)), 1600)), "photo.jpg");
        const { data: sess } = await sb.auth.getSession();
        const r = await fetch(FN("enhance"), { method: "POST", headers: { Authorization: `Bearer ${sess.session.access_token}`, apikey: SUPABASE_ANON_KEY }, body: fd });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Enhance failed");
        out = await composePortrait(await loadImg(URL.createObjectURL(await r.blob())), { layout: lay }); studio = true;
      } else {
        if (enhance.checked) toast("Studio finish isn't switched on for this workspace yet — using your photo as is.");
        out = await cropPortrait(await loadImg(URL.createObjectURL(fileObj)), lay);
      }
      status.lastChild.textContent = " Uploading…";
      const path = `${S.org.id}/${c.id}/${studio ? "studio" : "photo"}-${Date.now()}.jpg`;
      for (const [p, b] of [[path, out.main], [path.replace(/\.jpg$/, ".vcf.jpg"), out.thumb]]) { const { error } = await sb.storage.from("photos").upload(p, b, { contentType: "image/jpeg", upsert: true }); if (error) throw error; }
      const old = c.photo_path; const { data, error } = await sb.from("cards").update({ photo_path: path }).eq("id", c.id).select().single(); if (error) throw error;
      if (old) sb.storage.from("photos").remove([old, old.replace(/\.(\w+)$/, ".vcf.jpg")]);
      Object.assign(c, data); S.card = c; photoBox.replaceChildren(h("img", { src: photoUrl(path), alt: "" })); status.textContent = "Photo updated ✓"; frame.src = cardUrl() + (cardUrl().includes("?") ? "&" : "?") + "preview=" + Date.now();
    } catch (e) {
      status.textContent = "";
      const bad = e instanceof Event || /decode|load/i.test(e?.message || "");
      toast(bad ? "This photo format can't be read here. Please choose a JPG or PNG photo." : "Couldn't upload the photo: " + errMsg(e));
    }
  }
  const KIND = { business: "Business", personal: "Personal", event: "Event" };
  const switcher = h("select", { style: { maxWidth: "240px" }, onchange: (e) => { if (e.target.value === "__new") { e.target.value = c.id; return newCard(); } selectCard(e.target.value); } },
    S.cards.map((x) => h("option", { value: x.id, selected: x.id === c.id }, `${x.label || KIND[x.kind] || "Card"} · /${x.slug}`)), h("option", { value: "__new" }, "+ New card…"));
  v.replaceChildren(header("My card", cardUrl(), switcher, h("button", { class: "btn soft sm", onclick: newCard }, "New card"), h("button", { class: "btn outline sm", onclick: shareSheet }, "Share"),
      S.cards.length > 1 ? h("button", { class: "btn danger sm", onclick: async () => { if (!confirm(`Delete the card /${c.slug}? Its link and QR stop working. Contacts you collected stay.`)) return;
        const { error } = await sb.from("cards").delete().eq("id", c.id); if (error) return toast(errMsg(error)); S.cards = S.cards.filter((x) => x.id !== c.id); selectCard(S.cards[0].id); } }, "Delete") : null),
    h("div", { style: { display: "grid", gridTemplateColumns: "minmax(0,1fr) 380px", gap: "20px", alignItems: "start" }, class: "cardgrid" }, f, previewBox));
  const placePreview = () => { const narrow = matchMedia("(max-width:1100px)").matches; const g = $(".cardgrid", v); if (!g) return;
    g.style.gridTemplateColumns = narrow ? "1fr" : "minmax(0,1fr) 380px"; previewBox.classList.toggle("inline", narrow);
    if (narrow) stylePanel.after(previewBox); else g.append(previewBox); };
  placePreview(); matchMedia("(max-width:1100px)").addEventListener("change", placePreview);
}

function selectCard(id) {
  S.card = S.cards.find((x) => x.id === id) || S.cards[0]; try { localStorage.setItem("wl-card", S.card.id); } catch {}
  $$('nav.side a[target=_blank]').forEach((a) => (a.href = cardUrl())); route();
}
function newCard() {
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
const LAYOUTS = [["framed", "Portrait", '<rect x="6" y="4" width="36" height="38" rx="7" fill="var(--sage-l)"/><circle cx="24" cy="22" r="7" fill="var(--sage)"/><path d="M12 42c2-8 7-11 12-11s10 3 12 11" fill="var(--sage)"/><rect x="6" y="48" width="18" height="3" rx="1.5" fill="var(--ink)"/><rect x="28" y="46" width="14" height="7" rx="3.5" fill="var(--ink)"/>'],
  ["full", "Full photo", '<rect x="4" y="2" width="40" height="56" rx="7" fill="var(--sage)"/><circle cx="24" cy="20" r="8" fill="var(--sage-l)"/><rect x="4" y="34" width="40" height="24" rx="0" fill="var(--ink)" opacity=".75"/><rect x="9" y="40" width="22" height="4" rx="2" fill="#fff"/><rect x="9" y="48" width="14" height="5" rx="2.5" fill="#fff"/>'],
  ["classic", "Classic", '<rect x="4" y="2" width="40" height="18" rx="6" fill="var(--sage)"/><circle cx="24" cy="21" r="8" fill="var(--sage-l)" stroke="#fff" stroke-width="2"/><rect x="13" y="33" width="22" height="3" rx="1.5" fill="var(--ink)"/><rect x="8" y="40" width="32" height="4" rx="2" fill="var(--ink)"/><rect x="8" y="48" width="32" height="2" rx="1" fill="var(--line)"/><rect x="8" y="53" width="32" height="2" rx="1" fill="var(--line)"/>'],
  ["minimal", "Minimal", '<rect x="6" y="6" width="13" height="13" rx="4" fill="var(--sage-l)"/><rect x="22" y="8" width="18" height="4" rx="2" fill="var(--ink)"/><rect x="22" y="15" width="12" height="2.5" rx="1.25" fill="var(--muted)"/><rect x="6" y="26" width="8" height="2" rx="1" fill="var(--sage)"/><rect x="6" y="33" width="34" height="2" rx="1" fill="var(--line)"/><rect x="6" y="40" width="34" height="2" rx="1" fill="var(--line)"/><rect x="6" y="47" width="34" height="2" rx="1" fill="var(--line)"/>']];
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
    const img = await loadImg(URL.createObjectURL(fileObj)); const cv = canvasOf(img, 1800); imgBlob = await toBlob(canvasOf(img, 1400), "image/jpeg", 0.82);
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
  const { data, error } = await sb.from("leads").select("*").eq("org_id", S.org.id).order("created_at", { ascending: false }).limit(1000);
  if (error) return v.replaceChildren(h("p", {}, errMsg(error)));
  let rows = data; const q = h("input", { placeholder: "Search name, company, email…", style: { maxWidth: "320px" } });
  const st = h("select", { style: { maxWidth: "160px" } }, h("option", { value: "" }, "All statuses"), Object.entries(STATUS).map(([k, [l]]) => h("option", { value: k }, l)));
  const body = h("tbody"); const count = h("span", { class: "small muted" });
  const draw = () => {
    const s = q.value.toLowerCase(); rows = data.filter((l) => (!st.value || l.status === st.value) && (!s || [l.first_name, l.last_name, l.company, l.email, l.phone].join(" ").toLowerCase().includes(s)));
    count.textContent = `${rows.length} contact${rows.length === 1 ? "" : "s"}`;
    body.replaceChildren(...rows.map((l) => { const [sl, cls] = STATUS[l.status] || STATUS.new; return h("tr", { class: "click", onclick: () => openLead(l.id, (u) => { Object.assign(l, u); draw(); }) },
      h("td", {}, h("b", { style: { fontWeight: 500 } }, `${l.first_name} ${l.last_name}`.trim() || "—"), h("div", { class: "small muted" }, l.title)),
      h("td", {}, l.company), h("td", { class: "hide-m" }, l.phone || l.email), h("td", { class: "hide-m" }, { swap: "Sent details", scan: "Scanned", qr: "QR", manual: "Added" }[l.source]),
      h("td", {}, h("span", { class: "chip " + cls }, sl), l.odoo_id ? h("span", { class: "chip ok", style: { marginLeft: "4px" } }, "Odoo") : null), h("td", { class: "hide-m small muted" }, fmtDate(l.created_at))); }));
  };
  q.oninput = st.onchange = draw;
  const csv = () => { const cols = ["first_name", "last_name", "company", "title", "phone", "phone2", "email", "website", "interests", "notes", "source", "status", "created_at"];
    const esc = (x) => `"${String(Array.isArray(x) ? x.join("; ") : x ?? "").replace(/"/g, '""')}"`;
    download("wasla-contacts.csv", URL.createObjectURL(new Blob(["﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n")], { type: "text/csv" }))); };
  v.replaceChildren(header("Contacts", isAdmin() ? "Everyone your team met" : "People you met", h("button", { class: "btn outline sm", onclick: csv }, "Export CSV"), h("a", { class: "btn dark sm", href: appLink("#scan") }, "Add")),
    h("div", { class: "row", style: { marginBottom: "12px" } }, q, st, count),
    data.length ? h("div", { class: "panel", style: { padding: "6px 10px", overflowX: "auto" } }, h("table", {}, h("thead", {}, h("tr", {}, ["Name", "Company", "Contact", "How", "Status", "Date"].map((x, i) => h("th", { class: i === 2 || i === 3 || i === 5 ? "hide-m" : "" }, x)))), body))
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

// ---------------------------------------------------------------- events
async function events(v) {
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
  const PLANS = [["free", "Free", "$0", "1 card · scanner · contacts"], ["pro", "Pro", "$6/mo", "No Wasla footer · Wallet pass · photo studio"], ["teams", "Teams", "$5/seat/mo", "Team cards · events · shared contacts"], ["odoo", "Teams + Odoo", "$9/seat/mo", "Everything + Odoo CRM sync"]];
  v.replaceChildren(header("Settings", S.org.name),
    h("div", { class: "grid g2", style: { alignItems: "start" } },
      h("div", { class: "form" },
        h("div", { class: "panel form" }, h("div", { class: "sec" }, "Company"), h("label", { class: "f" }, "Name", nameIn),
          h("div", { class: "row" }, S.org.logo_path ? h("img", { src: photoUrl(S.org.logo_path), style: { maxHeight: "40px", maxWidth: "160px" } }) : null,
            admin ? h("button", { class: "btn soft sm", onclick: () => logo.click() }, S.org.logo_path ? "Change logo" : "Upload logo") : null, logo,
            admin ? h("button", { class: "btn dark sm", onclick: async () => { const r = await sb.from("orgs").update({ name: nameIn.value.trim() }).eq("id", S.org.id).select().single(); if (r.error) return toast(errMsg(r.error)); S.org = r.data; toast("Saved"); } }, "Save name") : null)),
        h("div", { class: "panel" }, h("div", { class: "sec" }, "Automations"),
          sw("auto_odoo", "Send scanned cards to Odoo", "Each card you scan becomes a CRM lead automatically. Others can be sent from the contact page.")),
        admin ? h("div", { class: "panel form" }, h("div", { class: "sec" }, "Odoo CRM"), of) : null),
      h("div", { class: "form" },
        h("div", { class: "panel form" }, h("div", { class: "sec" }, "Thank-you messages"), tf),
        h("div", { class: "panel form" }, h("div", { class: "sec" }, "Plan"),
          h("div", { class: "grid g2" }, PLANS.map(([k, n, p, d]) => h("div", { class: "plan" + (S.org.plan === k ? " cur" : "") }, h("span", { class: "small muted" }, n), h("b", {}, p), h("span", { class: "small" }, d), S.org.plan === k ? h("span", { class: "chip ok" }, "Current") : null))),
          h("p", { class: "small muted" }, "Online checkout is coming soon. To upgrade now, contact the Wasla team.")),
        h("div", { class: "panel row" }, h("span", { class: "small muted", style: { flex: 1 } }, S.user.email), h("button", { class: "btn outline sm", onclick: () => sb.auth.signOut() }, "Sign out")))));
}

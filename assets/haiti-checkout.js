"use strict";
(() => {
  // Both values are public by design. No secret belongs in this file.
  const API = "https://rsarqljktqecndsfklyf.supabase.co";
  const KEY = "sb_publishable_54kw0Xak6mnPxGZ6RSQ9tQ_qClVhFQ-";
  const $ = (id) => document.getElementById(id);
  const sb = window.supabase.createClient(API, KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } });
  const params = new URLSearchParams(location.search);
  const tx = params.get("transaction_id") || undefined;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

  const guess = [params.get("lang"), store.get("kx_lang"), ...(navigator.languages || [])].map((x) => (x || "").slice(0, 2)).find((x) => window.KX_T[x]);
  let lang = guess || "en", quote = null, picked = "monthly", view = "haiti", busy = false, notice = null, attempt = null, session = null, email = "", polling = false;

  const t = (k, v = {}) => (window.KX_T[lang][k] ?? window.KX_T.en[k] ?? k).replace(/\{(\w)\}/g, (_, x) => v[x] ?? "");
  const errText = (c) => t(window.KX_T.en["e_" + c] ? "e_" + c : "e_DEFAULT");
  const num = (n, o) => new Intl.NumberFormat({ en: "en-US", fr: "fr-FR", ht: "en-US", es: "es-MX" }[lang], { useGrouping: true, ...o }).format(n);
  const htg = (n) => num(n) + " HTG";
  const day = (d) => new Intl.DateTimeFormat({ en: "en-US", fr: "fr-FR", ht: "fr-FR", es: "es-MX" }[lang], lang === "ht" ? { day: "2-digit", month: "2-digit", year: "numeric" } : { dateStyle: "long" }).format(new Date(d));
  const nCredits = (n) => (n === 1 ? t("credit1") : t("creditN", { n }));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const usd = (c) => "$" + (c / 100).toFixed(2);

  function say(key, tone = "", v = {}) { notice = key ? { key, tone, v } : null; drawNotice(); }
  function drawNotice() {
    const n = $("notice"); n.hidden = !notice; if (!notice) return;
    const v = { ...notice.v }; if (v.date) v.d = day(v.date); if (v.credits) v.n = nCredits(v.credits);
    n.className = "notice " + notice.tone; n.textContent = notice.key.startsWith("e_") ? errText(notice.key.slice(2)) : t(notice.key, v);
  }

  async function call(fn, body) {
    const { data } = await sb.auth.getSession();
    if (!data.session) return { error: "UNAUTHORIZED" };
    try {
      const r = await fetch(`${API}/functions/v1/${fn}`, { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      return r.ok ? j : { ...j, error: j.error || "DEFAULT" };
    } catch { return { error: "DEFAULT" }; }
  }

  const item = () => quote && (quote.plans.find((p) => p.plan === picked) || quote.credit_packs.find((c) => c.pack === picked));
  const blockFor = (p) => (p.plan ? quote.premium_block : quote.credits_block);

  function option(id, name, small, price, tag) {
    const l = el("label", "opt"), i = el("input"); i.type = "radio"; i.name = "product"; i.value = id; i.checked = id === picked;
    i.addEventListener("change", () => { picked = id; attempt = null; drawPay(); });
    l.append(i, el("b", "", name), el("small", tag ? "tag" : "", tag || small), el("span", "price", price)); return l;
  }

  function draw() {
    document.documentElement.lang = lang; $("lang").value = lang;
    document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
    drawNotice();
    $("signin").hidden = !!session; $("shop").hidden = !quote; $("loading").hidden = !session || !!quote || notice?.tone === "bad";
    if (!quote) { $("admin").hidden = true; return; }
    const g = view === "global" && quote.is_admin;
    $("admin").hidden = !quote.is_admin;
    $("adminState").textContent = t("adminState", { c: t(quote.public_enabled ? "on" : "off"), e: t(quote.environment || "sandbox"), t: t(quote.admin_testing ? "on" : "off") });
    $("viewGlobal").setAttribute("aria-pressed", String(g)); $("viewHaiti").setAttribute("aria-pressed", String(!g));
    $("plansSub").textContent = t(g ? "plansSubGlobal" : "plansSub");
    const price = (p) => (g ? usd(p.usd_cents) : htg(p.amount_htg));
    $("plans").replaceChildren(...quote.plans.map((p) => option(p.plan, t(p.plan), t("m" + p.duration_months) === t(p.plan) ? "" : t("m" + p.duration_months), price(p), p.plan === "annual" ? t("best") : "")));
    $("credits").replaceChildren(...quote.credit_packs.map((c) => option(c.pack, nCredits(c.credits), "", price(c))));
    $("rate").textContent = g ? "" : t("rate", { r: num(quote.exchange_rate, { maximumFractionDigits: 2 }), d: day(quote.rate_updated_at) });
    $("who").textContent = t("signedIn", { e: session?.user?.email || "" });
    drawPay();
  }

  function drawPay() {
    const p = item(); if (!p) return;
    const g = view === "global" && quote.is_admin, b = blockFor(p);
    $("picked").textContent = p.plan ? `Premium · ${t("m" + p.duration_months)}` : `Konekt+ · ${nCredits(p.credits)}`;
    $("amount").textContent = g ? usd(p.usd_cents) : htg(p.amount_htg);
    $("payFine").textContent = t(g ? "fineGlobal" : "fine");
    $("block").hidden = g || b === "OK"; $("block").textContent = b === "OK" ? "" : errText(b);
    document.querySelectorAll("[data-method]").forEach((x) => { x.hidden = g; x.disabled = busy || b !== "OK"; });
  }

  async function loadQuote() {
    const q = await call("kx-haiti-quote", { channel: "web" });
    if (q.error || !q.plans || !q.credit_packs) {
      const out = q.error === "UNAUTHORIZED";
      if (out) { session = null; await sb.auth.signOut({ scope: "local" }); }
      quote = null; say(out ? "e_UNAUTHORIZED" : "e_QUOTE", "bad"); return draw();
    }
    quote = q; draw();
  }

  async function pay(method) {
    const p = item(); if (!p || busy || blockFor(p) !== "OK") return;
    const id = p.plan || p.pack, sig = [id, method, p.amount_htg].join();
    if (attempt?.sig !== sig) attempt = { sig, key: crypto.randomUUID() }; // Same key on a retry = never two orders.
    busy = true; say("opening"); drawPay();
    const r = await call("kx-haiti-checkout", { product: id, method, channel: "web", expected_amount_htg: p.amount_htg, idempotency_key: attempt.key });
    let url = null; try { const u = new URL(r.checkout_url); if (u.protocol === "https:" && (u.hostname === "ezipaywallet.com" || u.hostname.endsWith(".ezipaywallet.com"))) url = u.href; } catch { /* handled below */ }
    if (url) { store.set("kx_order", r.order_id); location.assign(url); return; }
    busy = false; if (r.error !== "ORDER_IN_PROGRESS" && r.error !== "DEFAULT") attempt = null;
    if (r.error === "PRICE_CHANGED") await loadQuote();
    say("e_" + (r.error || "DEFAULT"), "bad"); drawPay();
  }

  function show(r) {
    if (r.status === "verified") { r.premium_until ? say("okPremium", "good", { date: r.premium_until }) : say("okCredits", "good", { credits: r.credits }); return true; }
    if (r.status === "review") { say("review", "bad", { o: r.order_id }); return true; }
    if (r.status === "failed" || r.status === "refunded") { say("failed", "bad"); return true; }
    return false;
  }

  async function follow(order, cancelled) {
    if (polling) return; polling = true; say(cancelled ? "cancelled" : "checking");
    for (let i = 0; i < (cancelled ? 1 : 12); i++) {
      if (i) await new Promise((f) => setTimeout(f, 6000));
      const r = await call("kx-haiti-verify", { order_id: order, transaction_id: tx });
      if (r.error === "ORDER_NOT_FOUND" && order && tx) { order = undefined; continue; } // Shared browser: search by transaction instead.
      if (r.error === "UNAUTHORIZED" || r.error === "ORDER_NOT_FOUND") { say(r.error === "UNAUTHORIZED" ? "e_UNAUTHORIZED" : "pending", "bad"); polling = false; return; }
      if (!(cancelled && r.status === "failed") && show(r)) { polling = false; store.set("kx_order", ""); history.replaceState(null, "", location.pathname); loadQuote(); return; }
    }
    polling = false; if (!cancelled) say("pending");
  }

  async function orders() {
    const r = await call("kx-haiti-verify", {}); const list = r.orders || [];
    $("orderList").replaceChildren(...(list.length ? list.map((o) => {
      const li = el("li"), b = el("button", "link", t("s_" + o.status)); b.type = "button"; b.disabled = o.status !== "pending"; b.addEventListener("click", () => follow(o.order_id, false));
      const n = /^credits(\d)$/.exec(o.product); li.append(el("span", "", `${day(o.created_at)} · ${n ? "Konekt+ " + nCredits(+n[1]) : "Premium " + t(o.product)}`), el("span", "", htg(o.amount_htg)), o.status === "pending" ? b : el("span", "", t("s_" + o.status))); return li;
    }) : [el("li", "", t("noOrders"))]));
  }

  $("lang").addEventListener("change", (e) => { lang = e.target.value; store.set("kx_lang", lang); draw(); if ($("history").open) orders(); });
  $("viewGlobal").addEventListener("click", () => { view = "global"; draw(); });
  $("viewHaiti").addEventListener("click", () => { view = "haiti"; draw(); });
  document.querySelectorAll("[data-method]").forEach((b) => b.addEventListener("click", () => pay(b.dataset.method)));
  $("history").addEventListener("toggle", () => { if ($("history").open) orders(); });
  $("signout").addEventListener("click", async () => { await sb.auth.signOut({ scope: "local" }); });
  const oauth = async (provider) => { const back = new URL(location.pathname, location.origin); ["return", "transaction_id"].forEach((k) => { if (params.get(k)) back.searchParams.set(k, params.get(k)); }); const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: back.href } }); if (error) say("signFail", "bad"); };
  $("google").addEventListener("click", () => oauth("google")); $("apple").addEventListener("click", () => oauth("apple"));
  $("emailForm").addEventListener("submit", async (e) => {
    e.preventDefault(); email = $("email").value.trim();
    // Same message whether or not the account exists.
    await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }).catch(() => {});
    $("emailForm").hidden = true; $("codeForm").hidden = false; say("codeSent"); $("code").focus();
  });
  $("changeEmail").addEventListener("click", () => { $("codeForm").hidden = true; $("emailForm").hidden = false; say(null); $("email").focus(); });
  $("codeForm").addEventListener("submit", async (e) => { e.preventDefault(); const { error } = await sb.auth.verifyOtp({ email, token: $("code").value.trim(), type: "email" }); $("code").value = ""; if (error) say("codeBad", "bad"); });

  sb.auth.onAuthStateChange((event, s) => {
    const before = session?.user?.id; session = s;
    // Supabase asks that no auth call is awaited inside this callback.
    setTimeout(async () => {
      if (!s) { quote = null; if (event === "SIGNED_OUT") say(null); draw(); return; }
      if (before === s.user.id) return; // Token refreshes and duplicate events.
      if (notice?.key === "codeSent" || notice?.key === "codeBad") say(null);
      draw(); await loadQuote();
      const order = store.get("kx_order") || undefined, ret = params.get("return");
      if (ret && (order || tx) && !polling) follow(order, ret === "cancel");
    }, 0);
  });
  draw();
})();

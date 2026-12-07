import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { slotsBetween } from "./slots.js";
import { PRESETS, playSample, presetFx, sampleUrl, voiceFx } from "./voicefx.js";
import { VOICES } from "./voices.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } });

// ==================================================================
// Helpers (all external text goes through textContent)
// ==================================================================
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "style") el.style.cssText = v;
    else if (k === "value") el.value = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
const svgNS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) el.setAttribute(k, v);
  for (const k of kids.flat()) if (k) el.append(k);
  return el;
}
const icon = (name) => svg("svg", { class: "i", "aria-hidden": "true" }, svg("use", { href: `#${name}` }));
const nf = new Intl.NumberFormat("en-US");
const cf = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const fmt = (n) => (n === null || n === undefined ? "—" : nf.format(Math.round(Number(n))));
const fmtc = (n) => (n === null || n === undefined ? "—" : cf.format(Number(n)));
const pctOf = (a, b) => (b ? Math.max(0, Math.min(100, (Number(a) / Number(b)) * 100)) : 0);
const today = () => new Date().toISOString().slice(0, 10);
function ago(iso) {
  if (!iso) return "—";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const unit = (n, w) => `${n} ${w}${n === 1 ? "" : "s"} ago`;
  if (s < 86400 * 60) return unit(Math.round(s / 86400), "day");
  if (s < 86400 * 730) return unit(Math.round(s / 86400 / 30), "month");
  return unit(Math.round(s / 86400 / 365), "year");
}
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
function delta(cur, prev) {
  if (!prev) return h("span", { class: "flat", text: "no previous data" });
  const p = ((cur - prev) / prev) * 100;
  return h("span", { class: p > 0.5 ? "up" : p < -0.5 ? "down" : "flat", text: `${p > 0 ? "+" : ""}${p.toFixed(0)}% vs previous` });
}
function scorePill(s, big) {
  if (s === null || s === undefined) return h("span", { class: "score lo", text: "—" });
  return h("span", { class: `score ${s >= 70 ? "hi" : s >= 45 ? "mid" : "lo"}${big ? " big" : ""}`, text: String(Math.round(s)) });
}
const volLabel = (v) => (v === null || v === undefined ? "—" : v < 20 ? "Very low" : v < 40 ? "Low" : v < 60 ? "Medium" : v < 80 ? "High" : "Very high");
const diffLabel = (d) => (d === null || d === undefined ? "—" : d < 25 ? "Easy" : d < 50 ? "Medium" : d < 75 ? "Hard" : "Very hard");
const diffColor = (d) => (d < 25 ? "#34D399" : d < 50 ? "#A1A1AA" : d < 75 ? "#FBBF24" : "#F87171");
function bar(pct, color, thick) {
  return h("div", { class: thick ? "bar thick" : "bar" }, h("div", { style: `width:${Math.max(pct, 2)}%;${color ? `background:${color}` : ""}` }));
}
function spark(values, w = 84, hgt = 24) {
  const vals = values.filter((v) => v !== null && v !== undefined).map(Number);
  if (vals.length < 2) return null;
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * (w - 4) + 2},${hgt - 2 - ((v - min) / span) * (hgt - 4)}`).join(" ");
  return svg("svg", { width: w, height: hgt, viewBox: `0 0 ${w} ${hgt}`, "aria-hidden": "true", class: "spark" },
    svg("polyline", { points: pts, fill: "none", stroke: "#FAFAFA", "stroke-width": "1.75", "stroke-linejoin": "round" }));
}
function lineChart(points, label) {
  const w = 640, ht = 200, pl = 40, pr = 10, pt = 14, pb = 28;
  const max = Math.max(...points.map((p) => p.y), 1);
  const X = (i) => pl + (i / Math.max(points.length - 1, 1)) * (w - pl - pr);
  const Y = (v) => pt + (1 - v / max) * (ht - pt - pb);
  const g = svg("svg", { viewBox: `0 0 ${w} ${ht}`, role: "img", "aria-label": label, style: "width:100%;height:auto" });
  [0, 0.5, 1].forEach((f) => {
    g.append(svg("line", { x1: pl, x2: w - pr, y1: Y(max * f), y2: Y(max * f), stroke: f === 0 ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.06)" }));
    const t = svg("text", { x: pl - 6, y: Y(max * f) + 4, "text-anchor": "end", "font-size": "11", fill: "#A1A1AA" }); t.textContent = Math.round(max * f); g.append(t);
  });
  [0, points.length - 1].forEach((i) => {
    const t = svg("text", { x: X(i), y: ht - 8, "text-anchor": i ? "end" : "start", "font-size": "11", fill: "#A1A1AA" }); t.textContent = points[i].x; g.append(t);
  });
  g.append(svg("polyline", { fill: "none", stroke: "#FAFAFA", "stroke-width": "2.5", "stroke-linejoin": "round", points: points.map((p, i) => `${X(i)},${Y(p.y)}`).join(" ") }));
  const last = points[points.length - 1];
  if (last) g.append(svg("circle", { cx: X(points.length - 1), cy: Y(last.y), r: "4.5", fill: "#A78BFA", stroke: "#121316", "stroke-width": "2" }));
  return g;
}
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 4000);
}
async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
function seg(options, current, onPick, label) {
  return h("div", { class: "seg", role: "group", "aria-label": label },
    options.map(([v, text]) => h("button", { type: "button", "aria-pressed": String(v === current), onclick: () => onPick(v), text })));
}
function selectEl(id, options, current, onChange, label, extra = {}) {
  return h("div", { class: "field-wrap" }, label ? h("label", { for: id, text: label }) : null,
    h("select", { id, class: "field", onchange: (e) => onChange(e.target.value), ...extra },
      options.map(([v, text]) => h("option", { value: v, selected: String(v) === String(current), text }))));
}
const empty = (text, action) => h("div", { class: "empty" }, h("div", { text }), action || null);
const skeleton = () => h("div", { class: "skeleton", "aria-busy": "true", "aria-label": "Loading" },
  h("div", { class: "sk sk-title" }), h("div", { class: "sk-row" }, [1, 2, 3, 4].map(() => h("div", { class: "sk sk-card" }))), h("div", { class: "sk sk-block" }));
// Phones show table rows as cards (see .stack in styles.css): each cell carries its column name.
function labelTables(root) {
  for (const t of root.querySelectorAll("table")) {
    const heads = [...t.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    for (const tr of t.querySelectorAll("tbody tr")) [...tr.children].forEach((td, i) => { if (heads[i]) td.dataset.label = heads[i]; });
    t.classList.add("stack");
  }
}
const store = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };

// ==================================================================
// Constants
// ==================================================================
const MARKETS = [["GLOBAL", "Global"], ["US", "United States"], ["GB", "United Kingdom"], ["CA", "Canada"], ["AU", "Australia"],
  ["IN", "India"], ["FR", "France"], ["BE", "Belgium"], ["CH", "Switzerland"], ["DE", "Germany"], ["AT", "Austria"], ["ES", "Spain"],
  ["IT", "Italy"], ["NL", "Netherlands"], ["PT", "Portugal"], ["BR", "Brazil"], ["MX", "Mexico"], ["MA", "Morocco"], ["DZ", "Algeria"],
  ["TN", "Tunisia"], ["EG", "Egypt"], ["SA", "Saudi Arabia"], ["AE", "UAE"]];
const LANGS = [["en", "English"], ["fr", "French"], ["ar", "Arabic"], ["es", "Spanish"], ["de", "German"], ["it", "Italian"], ["pt", "Portuguese"], ["nl", "Dutch"]];
const marketName = (m) => (MARKETS.find(([k]) => k === m) || [m, m])[1];
const MOODS = [["epic", "Epic / cinematic"], ["suspense", "Suspense / dark"], ["phonk", "Phonk"], ["trap", "Trap / hip-hop"], ["upbeat", "Upbeat / energetic"],
  ["emotional", "Emotional / piano"], ["lofi", "Lo-fi / chill"], ["oriental", "Oriental / Arabic"], ["latin", "Latin / Spanish guitar"], ["other", "Other"]];
/** The speed menu, with the voice's own speed when a style set one that isn't listed. */
const rateOptions = (current) => {
  const list = [[0.9, "Slower"], [1, "Normal"], [1.1, "Shorts pace"], [1.2, "Fast"]];
  const rate = Number(current);
  return !rate || list.some(([v]) => v === rate) ? list : [...list, [rate, `${rate}×`]].sort((a, b) => a[0] - b[0]);
};
const DEFAULT_STYLE = { language: "en", voice: "en-US-AndrewNeural-Male", voice_rate: 1, aspect: "9:16", source: "pixabay", bgm: "random", bgm_volume: 0.2,
  clip_duration: 4, captions: { enabled: true, mode: "word_by_word", position: "bottom", color: "#FFFFFF", font_size: 70, stroke_color: "#000000", stroke_width: 2, animation: "pop_spring" } };

// ==================================================================
// State, routing, scope
// ==================================================================
const state = { period: 28, channels: [], niches: [], channel: store.get("ytc.channel", "all"), timer: null };
const view = () => document.getElementById("view");

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, "") || "home";
  const [path, qs] = raw.split("?");
  const parts = path.split("/");
  return { name: parts[0] || "home", id: parts[1] ? decodeURIComponent(parts[1]) : undefined, params: new URLSearchParams(qs || "") };
}
const go = (hash) => { location.hash = hash; };
function link(name, params = {}) {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ""));
  return `#/${name}${p.toString() ? "?" + p : ""}`;
}
function setParams(route, changes) {
  const p = new URLSearchParams(route.params);
  for (const [k, v] of Object.entries(changes)) (v === null || v === undefined || v === "" ? p.delete(k) : p.set(k, v));
  go(`#/${route.name}${route.id ? "/" + encodeURIComponent(route.id) : ""}${p.toString() ? "?" + p : ""}`);
}

const realNiches = () => state.niches.filter((n) => !n.is_explore);
const exploreNiche = () => state.niches.find((n) => n.is_explore);
const nicheName = (id) => state.niches.find((n) => n.id === id)?.name || "—";
const channelById = (id) => state.channels.find((c) => c.id === id);

// Research scope: free global exploration, or the selected channel's niche.
function scopeOf(route) {
  const p = route.params.get("scope");
  if (p === "global") return { global: true, niche: exploreNiche() };
  if (p) { const n = realNiches().find((x) => x.id === p); if (n) return { global: false, niche: n }; }
  const ch = channelById(state.channel);
  const n = ch && realNiches().find((x) => x.id === ch.niche_id);
  return n ? { global: false, niche: n, channel: ch } : { global: true, niche: exploreNiche() };
}
const scopeKey = (scope) => (scope.global ? "global" : scope.niche.id);

async function loadShared() {
  const [channels, niches] = await Promise.all([
    q(sb.from("channels").select("*").order("created_at")),
    q(sb.from("niches").select("*").order("created_at")),
  ]);
  // a network's own name wins over its YouTube channel's title, everywhere in the app
  state.channels = channels.map((c) => ({ ...c, youtube_title: c.title, title: c.network_name || c.title }));
  state.niches = niches;
  if (!state.channels.some((c) => c.id === state.channel)) state.channel = "all";
  renderBus();
}

/** Overview rows, under each network's own name. */
const networkOverview = async (days) => (await q(sb.rpc("channel_overview", { p_days: days }))).map((r) => ({ ...r, title: channelById(r.channel_id)?.title || r.title }));

// The network bus in the top bar: the network you're working on lights up. Research, Ideas, Studio, Publish and Calendar follow it.
function renderBus() {
  const item = (id, label, art) => h("button", { type: "button", class: "bus-item", "aria-pressed": String(state.channel === id), title: label, onclick: () => setChannel(id) },
    art, h("span", { class: "bus-name", text: label }));
  const bus = document.getElementById("bus");
  bus.replaceChildren(h("span", { class: "bus-label", text: "Working on" }),
    item("all", "All networks", h("span", { class: "bus-all" }, icon("i-all"))),
    ...state.channels.map((c) => item(c.id, c.title, c.thumbnail_url ? h("img", { src: c.thumbnail_url, alt: "" }) : h("span", { class: "bus-all", text: c.title.slice(0, 1) }))));
  bus.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function setChannel(id) {
  state.channel = id; store.set("ytc.channel", id); renderBus();
  const route = parseRoute();
  if (route.name === "research" || route.name === "keyword") { go("#/research"); return; }
  if (route.name === "channel" && id !== "all") { go(`#/channel/${id}`); return; }
  render();
}

// Live counts from the last refresh: total views (latest channel snapshot, else the sum of tracked videos), likes, uploads in the last 24 h.
function liveCounts(snaps, vids) {
  const live = {};
  const since = Date.now() - 864e5;
  for (const v of vids) {
    const l = (live[v.channel_id] ||= { views: 0, likes: 0, fresh: 0 });
    l.views += Number(v.views || 0); l.likes += Number(v.likes || 0);
    if (v.published_at && new Date(v.published_at).getTime() > since) l.fresh++;
  }
  const seen = new Set();
  for (const s of snaps) if (!seen.has(s.channel_id)) { seen.add(s.channel_id); (live[s.channel_id] ||= { views: 0, likes: 0, fresh: 0 }).views = Number(s.total_views); }
  return live;
}

/** Where to go to fix an alert. */
function alertLink(a) {
  const kind = String(a.dedupe_key || "").split(":")[0];
  if (kind === "post_failed" || kind === "post_stuck") return "#/automation";
  if (kind === "video_stuck") return "#/ideas";
  if (kind === "google_token" || kind === "sync_error" || kind === "meta_auth") return a.channel_id ? `#/channel/${a.channel_id}` : "#/channels";
  return "#/settings";
}

/** A count on Home's menu link, so a breakdown shows on every page. */
async function paintAlertBadge() {
  const link = document.querySelector('.side-links a[data-route="home"]');
  if (!link) return;
  const { count, error } = await sb.from("alerts").select("id", { count: "exact", head: true }).is("resolved_at", null).in("severity", ["critical", "warning"]);
  if (error) return;  // a badge is never worth an error on the page
  link.querySelector(".nav-badge")?.remove();
  if (count) link.append(h("span", { class: "nav-badge", "aria-label": `${count} alert${count === 1 ? "" : "s"}`, text: count > 9 ? "9+" : String(count) }));
}

const VIEWS = {};
async function render() {
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
  if (state.unmount) { state.unmount(); state.unmount = null; }
  const route = parseRoute();
  const section = { keyword: "research", channel: "channels", edit: "studio", campaign: "campaigns" }[route.name] || route.name;  // "automation" = Publishing
  document.querySelectorAll(".side-links a").forEach((a) =>
    a.dataset.route === section ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  document.querySelector(".side-links a[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  const fn = VIEWS[route.name] || VIEWS.home;
  view().replaceChildren(skeleton());
  paintAlertBadge().catch(() => {});
  try {
    const nodes = await fn(route);
    if (parseRoute().name === route.name) { view().replaceChildren(...[nodes].flat().filter(Boolean)); labelTables(view()); }
  } catch (e) {
    console.error(e);
    view().replaceChildren(h("div", { class: "card" }, h("h2", { text: "Something went wrong" }), h("p", { class: "muted", text: e.message || String(e) })));
  }
}
function pageHead(title, subtitle, ...right) {
  return h("header", { class: "head" },
    h("div", { class: "head-text" }, h("h1", { text: title }), subtitle ? h("p", { class: "muted", style: "margin:0", text: subtitle }) : null),
    right.length ? h("div", { class: "row" }, right) : null);
}

async function makeIdea({ title, niche_id, score, sources, channel_id }) {
  const row = await q(sb.from("ideas").insert({ title, niche_id: niche_id || null, score, sources, channel_id: channel_id || null }).select().single());
  toast("Saved to Ideas");
  return row;
}

// ==================================================================
// Home
// ==================================================================
// ---------- Home charts (SVG, no library) ----------
const NET_COLORS = ["#FF7A1A", "#60A5FA", "#34D399", "#F472B6", "#FBBF24", "#A78BFA", "#22D3EE", "#F87171"];
const netColor = (id) => NET_COLORS[Math.max(0, state.channels.findIndex((c) => c.id === id)) % NET_COLORS.length];
const utcDay = (d) => d.toISOString().slice(0, 10);
const dayLabel = (k) => new Date(`${k}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const chartLabel = (attrs, text) => { const t = svg("text", { "font-size": "11", fill: "#A1A1AA", ...attrs }); t.textContent = text; return t; };
function chartMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p / (v / p > 5 ? 2 : 1)) * p * (v / p > 5 ? 2 : 1); }

/** Lines over days, one per series, with a hover readout. series: [{name, color, values}] */
function multiLine(labels, series, { label, unit = "" }) {
  const narrow = window.innerWidth < 600;
  const w = narrow ? 380 : 720, ht = narrow ? 230 : 240, pl = 40, pr = 12, pt = 12, pb = 26;
  const max = chartMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const X = (i) => pl + (i / Math.max(labels.length - 1, 1)) * (w - pl - pr);
  const Y = (v) => pt + (1 - v / max) * (ht - pt - pb);
  const g = svg("svg", { viewBox: `0 0 ${w} ${ht}`, role: "img", "aria-label": label, class: "chart-svg" });
  [0, 0.25, 0.5, 0.75, 1].forEach((f) => {
    g.append(svg("line", { x1: pl, x2: w - pr, y1: Y(max * f), y2: Y(max * f), stroke: f === 0 ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.06)" }));
    g.append(chartLabel({ x: pl - 6, y: Y(max * f) + 4, "text-anchor": "end" }, fmt(max * f)));
  });
  const ticks = Math.min(narrow ? 4 : 6, labels.length);
  for (let k = 0; k < ticks; k++) {
    const i = Math.round((k / Math.max(ticks - 1, 1)) * (labels.length - 1));
    g.append(chartLabel({ x: X(i), y: ht - 8, "text-anchor": k === 0 ? "start" : k === ticks - 1 ? "end" : "middle" }, dayLabel(labels[i])));
  }
  for (const s of series) {
    g.append(svg("polyline", { fill: "none", stroke: s.color, "stroke-width": series.length > 1 ? "2" : "2.5", "stroke-linejoin": "round", "stroke-linecap": "round",
      points: s.values.map((v, i) => `${X(i)},${Y(v)}`).join(" ") }));
  }
  const guide = svg("line", { y1: pt, y2: ht - pb, stroke: "rgba(255,255,255,.35)", "stroke-dasharray": "3 3", visibility: "hidden" });
  const dots = series.map((s) => svg("circle", { r: "4", fill: s.color, stroke: "#121316", "stroke-width": "2", visibility: "hidden" }));
  g.append(guide, ...dots);
  const tip = h("div", { class: "chart-tip", hidden: true });
  const wrap = h("div", { class: "chart-wrap" }, g, tip);
  const show = (ev) => {
    const box = g.getBoundingClientRect();
    const x = ((ev.clientX - box.left) / box.width) * w;
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((x - pl) / (w - pl - pr)) * (labels.length - 1))));
    guide.setAttribute("x1", X(i)); guide.setAttribute("x2", X(i)); guide.setAttribute("visibility", "visible");
    dots.forEach((d, k) => { d.setAttribute("cx", X(i)); d.setAttribute("cy", Y(series[k].values[i])); d.setAttribute("visibility", "visible"); });
    const rows = series.map((s) => ({ s, v: s.values[i] })).sort((a, b) => b.v - a.v);
    tip.replaceChildren(h("div", { class: "tip-day", text: dayLabel(labels[i]) }),
      ...rows.map(({ s, v }) => h("div", { class: "tip-row" }, h("span", { class: "dot", style: `background:${s.color}` }), h("span", { class: "tip-name", text: s.name }), h("b", { text: `${fmt(v)}${unit}` }))));
    tip.hidden = false;
    const left = (X(i) / w) * box.width;
    tip.style.left = `${Math.min(Math.max(left, 70), box.width - 70)}px`;
  };
  const hide = () => { tip.hidden = true; guide.setAttribute("visibility", "hidden"); dots.forEach((d) => d.setAttribute("visibility", "hidden")); };
  g.addEventListener("pointermove", show); g.addEventListener("pointerdown", show); g.addEventListener("pointerleave", hide);
  return wrap;
}

/** Horizontal bars. items: [{label, value, color, note}] */
function hBars(items, fmtV = fmt) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return h("div", { class: "hbars" }, items.map((i) => h("div", { class: "hbar" },
    h("div", { class: "hbar-label" }, i.color ? h("span", { class: "dot", style: `background:${i.color}` }) : null, h("span", { text: i.label })),
    h("div", { class: "hbar-track" }, h("div", { style: `width:${Math.max((i.value / max) * 100, i.value ? 2 : 0)}%;background:${i.color || "var(--ink)"}` })),
    h("div", { class: "hbar-val mono", text: fmtV(i.value) }, i.note ? h("span", { class: "muted small", text: ` ${i.note}` }) : null))));
}

/** Stacked columns per week. weeks: [{label, parts: [{color, value, name}]}] */
function stackedCols(weeks, label, fmtV = (v) => String(Math.round(v)), floor = 1) {
  const narrow = window.innerWidth < 600;
  const max = chartMax(Math.max(floor, ...weeks.map((x) => x.parts.reduce((a, p) => a + p.value, 0))));
  // room on the left for the axis labels ("$1.50" is wider than "12")
  const w = narrow ? 380 : 720, ht = narrow ? 200 : 200, pl = Math.max(28, 10 + 6.4 * fmtV(max).length), pr = 8, pt = 20, pb = 26;
  const bw = (w - pl - pr) / weeks.length;
  const Y = (v) => pt + (1 - v / max) * (ht - pt - pb);
  const g = svg("svg", { viewBox: `0 0 ${w} ${ht}`, role: "img", "aria-label": label, class: "chart-svg" });
  [0, 0.5, 1].forEach((f) => {
    g.append(svg("line", { x1: pl, x2: w - pr, y1: Y(max * f), y2: Y(max * f), stroke: f === 0 ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.06)" }));
    g.append(chartLabel({ x: pl - 6, y: Y(max * f) + 4, "text-anchor": "end" }, fmtV(max * f)));
  });
  weeks.forEach((wk, i) => {
    let base = 0;
    const x = pl + i * bw + bw * 0.18, cw = bw * 0.64;
    const total = wk.parts.reduce((a, p) => a + p.value, 0);
    for (const p of wk.parts.filter((p) => p.value)) {
      const r = svg("rect", { x, width: cw, y: Y(base + p.value), height: Math.max(Y(base) - Y(base + p.value) - 1, 1), rx: "2", fill: p.color });
      const t = svg("title"); t.textContent = `${wk.label}: ${p.name} ${fmtV(p.value)}`; r.append(t);
      g.append(r); base += p.value;
    }
    if (total && weeks.length <= 16) g.append(chartLabel({ x: x + cw / 2, y: Y(total) - 4, "text-anchor": "middle", fill: "#FAFAFA" }, fmtV(total)));
    if (weeks.length <= (narrow ? 5 : 8) || i % 2 === 0) g.append(chartLabel({ x: x + cw / 2, y: ht - 8, "text-anchor": "middle" }, wk.label));
  });
  return g;
}

const HOME_METRICS = { views: ["Views", (d) => Number(d.views || 0), ""], watch: ["Watch hours", (d) => Number(d.watch_minutes || 0) / 60, " h"],
  subs: ["Net subscribers", (d) => Number(d.subs_gained || 0) - Number(d.subs_lost || 0), ""], shorts: ["Shorts views", (d) => Number(d.shorts_views || 0), ""] };

// ==================================================================
// Home: the control center. What needs you, what's being made, and one card per network: where it posts (and what's broken),
// its next 7 days, its videos in the making and in review, its views and AI cost, and "Make videos" (supabase/functions/control:
// the best saved ideas first, new ones written for it, then started a few at a time by the video-orders cron).
// ==================================================================
const MAKE_STYLES = {
  stock: { label: "Real footage", hint: "Stock video and photos, voice, captions. The cheapest.", cost: 0.02, looks: null },
  mix: { label: "Footage + drawings", hint: "Real footage, with Claude's animated drawings for numbers and ideas.", cost: 0.06,
    looks: [["glow", "Glow"], ["clean", "Clean"], ["comic", "Comic"], ["neon", "Neon"], ["sunset", "Sunset"], ["whiteboard", "Whiteboard"]] },
  quiz: { label: "Quiz", hint: "3 questions with a countdown and the answer. All coded, every answer checked by Claude.", cost: 0.01, looks: null },
  story: { label: "Story stick", hint: "A stick-figure film Claude draws in code. Best for stories and \"what if\".", cost: 0.3,
    looks: [["noir", "Noir (night, cinematic)"], ["paper", "Storybook"], ["pop", "Pop (bright comic)"], ["atlas", "Talking maps (countries as characters)"], ["islamic", "Islamic (moral stories)"]] },
};
const LANG_NAMES_UI = { en: "English", fr: "French", de: "German", es: "Spanish", ar: "Arabic", it: "Italian", pt: "Portuguese", nl: "Dutch" };
const PLATFORM_LABELS = { youtube: "YouTube", tiktok: "TikTok", facebook: "Facebook", instagram: "Instagram", twitter: "X", pinterest: "Pinterest" };
async function controlCall(body) {
  const { data, error } = await sb.functions.invoke("control", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}

function makeVideosDialog(c, suggested) {
  const remembered = (() => { try { return JSON.parse(localStorage.getItem(`ytc.make.${c.id}`) || "{}"); } catch { return {}; } })();
  let style = MAKE_STYLES[remembered.style] ? remembered.style : "stock";
  const count = h("input", { id: "mk-count", class: "field", type: "number", min: 1, max: 12, value: Math.max(1, Math.min(12, suggested || remembered.count || 3)) });
  const look = h("select", { id: "mk-look", class: "field" });
  const publish = h("select", { id: "mk-publish", class: "field" }, h("option", { value: "next", text: "Schedule in free slots" }), h("option", { value: "ask", text: "Review first" }));
  publish.value = remembered.publish === "ask" ? "ask" : "next";
  const saved = h("input", { type: "checkbox", checked: remembered.saved !== false });
  const estimate = h("p", { class: "small", style: "margin:0", role: "status" });
  const msg = h("p", { class: "small idea-error", role: "alert", hidden: true });
  const cards = h("div", { class: "make-styles", role: "radiogroup", "aria-label": "Style" });
  const paint = () => {
    cards.replaceChildren(...Object.entries(MAKE_STYLES).map(([k, st]) => h("button", { type: "button", role: "radio", "aria-checked": String(k === style), class: "make-style",
      onclick: () => { style = k; paint(); } },
      h("strong", { text: st.label }), h("span", { class: "muted small", text: st.hint }), h("span", { class: "small", text: `about $${st.cost.toFixed(2)} a video` }))));
    const st = MAKE_STYLES[style];
    look.replaceChildren(...(st.looks || [["", "—"]]).map(([v, l]) => h("option", { value: v, text: l })));
    if (st.looks && st.looks.some(([v]) => v === remembered.look)) look.value = remembered.look;
    look.closest(".field-wrap")?.toggleAttribute("hidden", !st.looks);
    const n = Math.max(1, Math.min(12, Number(count.value) || 1));
    estimate.textContent = `${n} video${n === 1 ? "" : "s"} · about $${(n * st.cost).toFixed(2)} in AI · ready in about ${n > 8 ? "30–60" : "10–20"} minutes. ${publish.value === "next" ? "Each goes to the network's next free slot when it passes the final checks." : "They wait for you in Review."}`;
  };
  count.addEventListener("input", paint); publish.addEventListener("change", paint);
  const go = h("button", { class: "btn primary", type: "submit", text: "Make the videos" });
  const dialog = h("dialog", { class: "gen-dialog", "aria-labelledby": "mk-title" }, h("form", { class: "gen-form", onsubmit: async (e) => {
    e.preventDefault();
    go.disabled = true; go.textContent = "Finding ideas…"; msg.hidden = true;
    const choice = { style, count: Number(count.value) || 3, look: look.value || null, publish: publish.value, saved: saved.checked };
    try { localStorage.setItem(`ytc.make.${c.id}`, JSON.stringify(choice)); } catch { /* fine */ }
    try {
      const out = await controlCall({ action: "make", channel_id: c.id, count: choice.count, style, look: choice.look, publish: choice.publish, use_saved: choice.saved });
      dialog.close();
      toast(`${out.queued} video${out.queued === 1 ? "" : "s"} on the way for ${c.title}: ${out.ideas.slice(0, 2).map((i) => `“${i.title}”`).join(", ")}${out.ideas.length > 2 ? "…" : ""}`);
      render();
    } catch (err) { msg.textContent = err.message; msg.hidden = false; go.disabled = false; go.textContent = "Make the videos"; }
  } },
    h("h2", { id: "mk-title", text: `Make videos for ${c.title}` }),
    cards,
    h("div", { class: "form-grid" },
      h("div", { class: "field-wrap" }, h("label", { for: "mk-count", text: "How many" }), count),
      h("div", { class: "field-wrap" }, h("label", { for: "mk-look", text: "Look" }), look),
      h("div", { class: "field-wrap" }, h("label", { for: "mk-publish", text: "When they're ready" }), publish)),
    h("label", { class: "row small" }, saved, " Use the best saved ideas first (new ones are written for the rest)"),
    estimate, msg,
    h("div", { class: "row gen-actions" }, h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: () => dialog.close() }), go)));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  paint();
  dialog.showModal();
}

VIEWS.home = async () => {
  const now = Date.now();
  const iso = (ms) => new Date(ms).toISOString();
  const [overview, scheds, tokens, pages, sites, upcoming, failedPosts, runs, orders, ideaRows, aiRows, alerts, doneJobs, sentIdeas, siteDone, capRows] = await Promise.all([
    networkOverview(7).catch(() => []),
    q(sb.from("publish_schedules").select("*")),
    q(sb.from("channel_tokens").select("channel_id")),
    q(sb.from("meta_pages").select("page_id,name,needs_reconnect,reconnect_error")).catch(() => []),
    q(sb.from("sites").select("id,name,channel_id,pinterest_board_id,pinterest_account_name,tiktok_account_name,daily,wp_ok,pin")).catch(() => []),
    q(sb.from("publish_queue").select("channel_id,platform,status,slot_at").in("status", ["queued", "uploading", "scheduled"]).limit(3000)),
    q(sb.from("publish_queue").select("id,channel_id,platform,title,error,updated_at").eq("status", "failed").gte("updated_at", iso(now - 7 * 864e5)).order("updated_at", { ascending: false }).limit(200)),
    q(sb.from("video_runs").select("*, ideas(title, video_title)").gte("created_at", iso(now - 4 * 864e5)).order("created_at", { ascending: false }).limit(400)),
    q(sb.from("video_orders").select("channel_id,status").eq("status", "pending")).catch(() => []),
    q(sb.from("ideas").select("channel_id").in("stage", ["new", "shortlisted", "assigned"]).limit(10000)),
    q(sb.from("ai_runs").select("model,prompt_tokens,completion_tokens,created_at,ideas(channel_id)").gte("created_at", iso(now - 7 * 864e5)).limit(10000)),
    q(sb.from("alerts").select("id,severity,title").is("resolved_at", null).limit(50)).catch(() => []),
    q(sb.from("render_jobs").select("id,channel_id,idea_id").eq("status", "done").not("idea_id", "is", null).gte("created_at", iso(now - 30 * 864e5)).limit(3000)),
    q(sb.from("publish_queue").select("idea_id").neq("status", "cancelled").not("idea_id", "is", null).limit(10000)),
    q(sb.from("site_articles").select("idea_id").in("status", ["done", "embedding"]).not("idea_id", "is", null)).catch(() => []),
    q(sb.rpc("ai_runs_status")).catch(() => []),
  ]);
  const aiCap = capRows?.[0] || null;
  const capTight = aiCap && aiCap.used + 18 > aiCap.cap * 0.9;
  const latest = new Map(); for (const r of runs) if (!latest.has(r.idea_id)) latest.set(r.idea_id, r);
  const runsLatest = [...latest.values()];
  const active = runsLatest.filter(isActiveRun);
  const stopped = runsLatest.filter((r) => r.status === "failed" && Date.parse(r.created_at) > now - 72 * 3600e3);
  // waiting for you: a finished video that hasn't gone anywhere yet (not queued, not on a site)
  const gone = new Set([...sentIdeas.map((r) => r.idea_id), ...siteDone.map((r) => r.idea_id)]);
  const reviewByIdea = new Map();
  for (const j of doneJobs) if (!gone.has(j.idea_id) && !isActiveRun(latest.get(j.idea_id))) reviewByIdea.set(j.idea_id, j.channel_id);
  const reviewCount = (id) => [...reviewByIdea.values()].filter((x) => !id || x === id).length;
  const brokenPages = pages.filter((p) => p.needs_reconnect);
  const sitesMissing = sites.filter((x) => x.daily && x.pin && !x.pinterest_board_id);
  const tokenSet = new Set(tokens.map((t) => t.channel_id));
  const costOf = (id) => aiRows.filter((r) => r.ideas?.channel_id === id).reduce((t, r) => t + aiCost({ ...r, peak: deepseekPeak(r.created_at) }), 0);
  const unassignedCost = aiRows.filter((r) => !r.ideas?.channel_id).reduce((t, r) => t + aiCost({ ...r, peak: deepseekPeak(r.created_at) }), 0);
  const totalCost = aiRows.reduce((t, r) => t + aiCost({ ...r, peak: deepseekPeak(r.created_at) }), 0);

  // ----- what needs you
  const need = [];
  const pl = (n, one, many) => (n === 1 ? one : many);
  if (reviewCount()) need.push({ n: reviewCount(), text: `${pl(reviewCount(), "video", "videos")} waiting for your review`, href: "#/review", tone: "cue" });
  if (stopped.length) need.push({ n: stopped.length, text: `${pl(stopped.length, "video", "videos")} stopped (last 3 days)`, href: "#stopped", tone: "alert" });
  if (failedPosts.length) need.push({ n: failedPosts.length, text: `${pl(failedPosts.length, "post", "posts")} failed (last 7 days)`, href: "#/automation", tone: "alert" });
  if (brokenPages.length) need.push({ n: brokenPages.length, text: `Facebook Page${brokenPages.length === 1 ? "" : "s"} to reconnect`, href: "#/channels", tone: "alert" });
  if (sitesMissing.length) need.push({ n: sitesMissing.length, text: `${pl(sitesMissing.length, "site", "sites")} with Daily on but setup missing`, href: "#/pinterest", tone: "cue" });
  if (capTight) need.push({ n: aiCap.used, text: `of ${fmt(aiCap.cap)} AI runs used in 24 h: new videos wait for room (raise the limit in Settings)`, href: "#/settings", tone: "cue" });
  if (alerts.length) need.push({ n: alerts.length, text: pl(alerts.length, "alert", "alerts"), href: "#/stats", tone: alerts.some((a) => a.severity === "critical") ? "alert" : "cue" });
  const needBox = h("section", { class: "card", "aria-label": "Needs you" },
    h("div", { class: "card-head" }, h("h2", { text: need.length ? "Needs you" : "All clear" }),
      h("span", { class: "muted small", text: `AI this week: ${usd(totalCost)}${unassignedCost ? ` (incl. ${usd(unassignedCost)} for research and ideas)` : ""}` })),
    need.length ? h("div", { class: "need-list" }, need.map((x) => h("a", { class: "need", href: x.href, "data-tone": x.tone, onclick: x.href === "#stopped" ? (e) => { e.preventDefault(); document.getElementById("stopped")?.scrollIntoView({ behavior: "smooth" }); } : null },
      h("span", { class: "need-n", text: fmt(x.n) }), h("span", { text: x.text }))))
      : h("p", { class: "muted small", style: "margin:0", text: "Nothing is waiting for you: no video to review, nothing stopped, every connection works." }));

  // ----- one card per network
  const card = (c) => {
    const ov = overview.find((r) => r.channel_id === c.id) || {};
    const sc = { ...DEFAULT_SCHED, ...(scheds.find((x) => x.channel_id === c.id) || {}) };
    const targets = targetsOfSchedule(sc);
    const site = sites.find((x) => x.channel_id === c.id);
    const chips = [];
    // channels.connected: the YouTube channel's Google login is saved (the tokens themselves are never readable from the browser)
    const siteOnly = !c.youtube_channel_id && sites.some((x) => x.channel_id === c.id);
    if (!siteOnly) chips.push(c.connected ? { p: "YouTube", ok: true } : { p: "YouTube", ok: false, why: "not connected" });
    else chips.push({ p: "Videos for your sites", ok: true, neutral: true });
    for (const t of targets.filter((t) => t.platform !== "youtube")) {
      const page = t.platform === "facebook" && t.method === "meta" ? pages.find((p) => p.page_id === t.page_id) : null;
      chips.push(page?.needs_reconnect ? { p: PLATFORM_LABELS[t.platform], ok: false, why: "reconnect" } : { p: PLATFORM_LABELS[t.platform] || t.platform, ok: true });
    }
    const mySites = sites.filter((x) => x.channel_id === c.id);
    if (mySites.length) chips.push(mySites.every((x) => x.pinterest_board_id || !x.pin) ? { p: `Pinterest${mySites.length > 1 ? ` (${mySites.length} sites)` : ""}`, ok: true }
      : { p: "Pinterest", ok: false, why: `pick ${mySites.filter((x) => x.pin && !x.pinterest_board_id).length > 1 ? "the boards" : "a board"}` });
    const mine = upcoming.filter((r) => r.channel_id === c.id);
    const week = mine.filter((r) => r.slot_at && Date.parse(r.slot_at) > now && Date.parse(r.slot_at) < now + 7 * 864e5);
    const slots = sc.enabled ? slotsBetween(sc, now, 7) : [];
    const ytTaken = week.filter((r) => r.platform === "youtube").map((r) => Date.parse(r.slot_at));
    const empty = slots.filter((t) => !ytTaken.some((x) => Math.abs(x - t) < 30 * 60e3)).length;
    const soonEmpty = sc.enabled ? slotsBetween(sc, now, 3).filter((t) => !ytTaken.some((x) => Math.abs(x - t) < 30 * 60e3)).length : 0;
    const making = active.filter((r) => r.channel_id === c.id).length + orders.filter((o) => o.channel_id === c.id).length;
    const review = reviewCount(c.id);
    const ideasN = ideaRows.filter((i) => i.channel_id === c.id).length;
    const delta = ov.views_prev ? Math.round(((ov.views - ov.views_prev) / ov.views_prev) * 100) : null;
    const stat = (label, value, note, tone) => h("div", { class: "net-stat", "data-tone": tone || "" }, h("span", { class: "muted small", text: label }), h("strong", { text: value }), note ? h("span", { class: "small muted", text: note }) : null);
    return h("article", { class: "card net-card" },
      h("div", { class: "net-head" },
        c.thumbnail_url ? h("img", { src: c.thumbnail_url, alt: "", width: 40, height: 40 }) : h("span", { class: "net-avatar", text: c.title.slice(0, 1) }),
        h("div", { style: "min-width:0;flex:1" }, h("h3", { dir: "auto", text: c.title }),
          h("div", { class: "muted small", text: [LANG_NAMES_UI[String(c.video_style?.language || c.language || "").toLowerCase()] || "", (c.markets || []).join(" "), sc.enabled ? `${sc.times.length} post${sc.times.length === 1 ? "" : "s"} a day` : "auto-publish off"].filter(Boolean).join(" · ") })),
        h("a", { class: "btn small ghost", href: `#/channel/${c.id}`, text: "Open" })),
      h("div", { class: "net-chips" }, chips.map((x) => h("span", { class: `pill ${x.neutral ? "short" : x.ok ? "ok" : "crit"}`, title: x.why || "Connected", text: x.ok ? x.p : `${x.p}: ${x.why}` }))),
      h("div", { class: "net-stats" },
        stat("Views, 7 days", fmtc(ov.views || 0), delta === null ? null : `${delta >= 0 ? "+" : ""}${delta}%`, delta !== null && delta < 0 ? "down" : ""),
        stat("Next 7 days", `${week.length} post${week.length === 1 ? "" : "s"}`, sc.enabled ? (empty ? `${empty} empty YouTube slot${empty === 1 ? "" : "s"}` : "every slot filled") : null, empty ? "warn" : ""),
        stat("Being made", fmt(making), review ? `${review} to review` : null, review ? "warn" : ""),
        stat("AI, 7 days", usd(costOf(c.id)), `${fmt(ideasN)} ideas saved`)),
      h("div", { class: "row" },
        h("button", { class: "btn primary small", type: "button", text: "Make videos", onclick: () => makeVideosDialog(c, soonEmpty) }),
        review ? h("a", { class: "btn small", href: "#/review", onclick: () => setChannel(c.id), text: `Review ${review}` }) : null,
        h("a", { class: "btn small ghost", href: "#/calendar", onclick: () => { state.channel = c.id; store.set("ytc.channel", c.id); }, text: "Calendar" }),
        orders.some((o) => o.channel_id === c.id) ? h("button", { class: "btn small ghost", type: "button", text: "Cancel waiting", onclick: async () => {
          try { const out = await controlCall({ action: "cancel", channel_id: c.id }); toast(`${out.cancelled} cancelled`); render(); } catch (e) { toast(e.message); } } }) : null));
  };
  const list = state.channel === "all" ? state.channels : state.channels.filter((c) => c.id === state.channel);

  // ----- being made now, and what stopped
  const runRowLite = (r) => h("div", { class: "listrow", style: "align-items:flex-start" },
    h("div", { style: "flex:1;min-width:0" }, h("a", { href: `#/studio/${r.idea_id}`, dir: "auto", text: runTitle(r) }),
      h("div", { class: "muted small", text: [channelById(r.channel_id)?.title, { story: "Story stick", mix: r.options?.recipe ? "Recipe / product" : "Footage + drawings", explainer: "Animation", illustrated: "Illustrated documentary", quiz: "Quiz" }[r.options?.video_style] || "Real footage", ago(r.created_at)].filter(Boolean).join(" · ") }),
      isActiveRun(r) ? runProgress(r) : h("p", { class: "small idea-error", text: r.error || "It stopped before the end." })),
    isActiveRun(r) ? null : h("button", { class: "btn small", type: "button", text: "Try again", onclick: async (e) => {
      e.currentTarget.disabled = true;
      const fn = r.options?.video_style === "story" ? "story" : r.options?.recipe ? "recipe" : ["mix", "explainer", "illustrated", "quiz"].includes(r.options?.video_style) ? "explainer" : "ai";
      try {
        if (fn === "ai") await aiCall({ action: "auto_start", idea_id: r.idea_id, channel_id: r.channel_id, options: { ...r.options, keep_script: true } });
        else await aiCall({ action: "start", idea_id: r.idea_id, channel_id: r.channel_id, options: { ...r.options, keep_script: true } }, fn);
        toast("Making it again"); render();
      } catch (err) { toast(err.message); e.currentTarget.disabled = false; }
    } }));
  const waitingN = orders.length;
  const makingBox = active.length || waitingN ? h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "Being made now" }), h("span", { class: "muted small", text: `${active.length} in progress${waitingN ? ` · ${waitingN} waiting to start (8 at a time${capTight ? "; the daily AI limit is nearly reached, so they start as it frees up" : ""})` : ""}` })),
    active.slice(0, 12).map(runRowLite)) : null;
  const stoppedBox = stopped.length ? h("section", { class: "card", id: "stopped" },
    h("div", { class: "card-head" }, h("h2", { text: "Stopped" }), h("span", { class: "muted small", text: "Last 3 days. Try again keeps the script already written." })),
    stopped.slice(0, 15).map(runRowLite)) : null;

  if (state.timer) { clearInterval(state.timer); state.timer = null; }
  if (active.length || waitingN) state.timer = setInterval(() => { if ((location.hash || "#/home").replace(/^#\/?/, "").split(/[/?]/)[0] === "home" || !location.hash) render(); }, 20000);
  return [pageHead("Control center", "Every network at a glance: where it posts, what's coming, what's being made, and what needs you.",
    h("a", { class: "btn ghost", href: "#/stats", text: "Stats" })),
    needBox, makingBox, h("div", { class: "net-grid" }, list.map(card)), stoppedBox];
};

VIEWS.stats = async () => {
  const days = state.period;
  const net = state.channel;
  const one = net !== "all";
  const since = new Date(Date.now() - days * 864e5);
  const sinceIso = since.toISOString();
  const pick = (p) => (one ? p.eq("channel_id", net) : p);
  const [allRows, dailyRows, alerts, ideas, snaps, vids, stages, renders, queue] = await Promise.all([
    networkOverview(days),
    q(pick(sb.from("channel_daily_stats").select("channel_id,day,views,watch_minutes,subs_gained,subs_lost,shorts_views")).gte("day", utcDay(since)).order("day").limit(5000)),
    q(sb.from("alerts").select("*").is("resolved_at", null).order("severity").order("created_at", { ascending: false }).limit(8)),
    q(pick(sb.from("ideas").select("*")).in("stage", ["new", "shortlisted"]).order("score", { ascending: false, nullsFirst: false }).limit(5)),
    q(sb.from("channel_snapshots").select("channel_id,total_views,captured_at").order("captured_at", { ascending: false }).limit(300)),
    q(sb.from("v_own_video_latest").select("youtube_video_id,channel_id,title,is_short,views,likes,vs_baseline,published_at")),
    q(pick(sb.from("ideas").select("stage,channel_id")).limit(5000)),
    q(pick(sb.from("render_jobs").select("status,channel_id,created_at")).gte("created_at", sinceIso).limit(5000)),
    q(pick(sb.from("publish_queue").select("status,channel_id,slot_at,updated_at")).neq("status", "cancelled").limit(5000)),
  ]);
  const rows = one ? allRows.filter((r) => r.channel_id === net) : allRows;
  const live = liveCounts(snaps, vids);
  const sum = (k) => rows.reduce((a, r) => a + Number(r[k] || 0), 0);
  const connected = rows.some((r) => r.connected);
  const metric = HOME_METRICS[state.homeMetric] ? state.homeMetric : "views";
  const [mLabel, mValue, mUnit] = HOME_METRICS[metric];

  // days axis: from the start of the period to the last day YouTube Analytics has (about 2 days behind)
  const lastDay = dailyRows.length ? dailyRows[dailyRows.length - 1].day : utcDay(new Date(Date.now() - 2 * 864e5));
  const labels = [];
  for (let t = Date.parse(`${utcDay(since)}T00:00:00Z`); utcDay(new Date(t)) <= lastDay; t += 864e5) labels.push(utcDay(new Date(t)));
  const byChannel = {};
  for (const d of dailyRows) ((byChannel[d.channel_id] ||= {})[d.day] = mValue(d));
  const nets = (one ? [net] : rows.map((r) => r.channel_id)).filter((id) => channelById(id));
  const series = nets.map((id) => ({ name: channelById(id).title, color: netColor(id), values: labels.map((k) => byChannel[id]?.[k] || 0) }));
  const totals = labels.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
  const lineSeries = state.homeSplit === "total" || one ? [{ name: one ? series[0]?.name || "Total" : "All networks", color: one ? netColor(net) : "#FAFAFA", values: totals }] : series;

  const kpi = (label, value, d, spk) => h("div", { class: "kpi" }, h("div", { class: "label", text: label }), h("div", { class: "value", text: value }),
    h("div", { class: "foot" }, d, spk ? spark(spk) : null));
  const na = h("span", { class: "flat", text: "connect YouTube" });
  const dailyOf = (fn) => labels.map((k) => dailyRows.filter((d) => d.day === k).reduce((a, d) => a + fn(d), 0));

  // published videos per week, stacked by network
  const nWeeks = Math.min(13, Math.max(4, Math.ceil(days / 7)));
  const weekStart = (t) => { const d = new Date(t); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.getTime(); };
  const thisWeek = weekStart(Date.now());
  const myVids = vids.filter((v) => !one || v.channel_id === net);
  const weeks = [...Array(nWeeks)].map((_, i) => {
    const ws = thisWeek - (nWeeks - 1 - i) * 7 * 864e5;
    const inWeek = myVids.filter((v) => v.published_at && weekStart(Date.parse(v.published_at)) === ws);
    return { label: dayLabel(utcDay(new Date(ws))), parts: nets.map((id) => ({ name: channelById(id).title, color: netColor(id), value: inWeek.filter((v) => v.channel_id === id).length })) };
  });

  // views by network for the period
  const netBars = rows.map((r) => ({ label: r.title, value: Number(r.views || 0), color: netColor(r.channel_id),
    note: r.views_prev ? `${r.views >= r.views_prev ? "+" : ""}${Math.round(((r.views - r.views_prev) / r.views_prev) * 100)}%` : "" })).sort((a, b) => b.value - a.value);

  // pipeline
  const stageOrder = [["new", "New ideas"], ["shortlisted", "Shortlisted"], ["assigned", "Assigned"], ["scripted", "Scripted"], ["produced", "Video made"], ["scheduled", "Scheduled"], ["published", "Published"]];
  const stageCount = (st) => stages.filter((x) => x.stage === st).length;
  const pipeBars = stageOrder.filter(([st]) => stageCount(st) || ["new", "scheduled", "published"].includes(st))
    .map(([st, lbl]) => ({ label: lbl, value: stageCount(st), color: st === "published" ? "var(--preview)" : st === "scheduled" ? "var(--signal)" : "var(--action)" }));
  const rDone = renders.filter((r) => r.status === "done").length, rFailed = renders.filter((r) => r.status === "failed").length;
  const upcoming = queue.filter((r) => ["queued", "uploading", "scheduled"].includes(r.status) && (!r.slot_at || Date.parse(r.slot_at) > Date.now()));
  const nextWeekSlots = upcoming.filter((r) => !r.slot_at || Date.parse(r.slot_at) < Date.now() + 7 * 864e5).length;

  // top videos published in the period
  const top = myVids.filter((v) => v.published_at && Date.parse(v.published_at) >= since.getTime()).sort((a, b) => Number(b.views || 0) - Number(a.views || 0)).slice(0, 6);

  const lastSync = rows.map((r) => channelById(r.channel_id)?.stats_synced_at).filter(Boolean).sort().pop();
  const netSelect = h("select", { class: "field", "aria-label": "Network", style: "min-height:36px;width:auto", onchange: (e) => setChannel(e.target.value) },
    h("option", { value: "all", selected: !one, text: "All networks" }), state.channels.map((c) => h("option", { value: c.id, selected: c.id === net, text: c.title })));
  const refreshBtn = h("button", { class: "btn", type: "button", title: lastSync ? `Last refresh ${when(lastSync)}` : "", text: "Refresh", onclick: (e) => refreshChannel(one ? net : null, e.currentTarget) });

  return [
    pageHead("Home", `${one ? channelById(net)?.title : `${rows.length} networks`} · last ${days} days · updated ${lastSync ? ago(lastSync) : "—"}`,
      netSelect, seg([[7, "7d"], [28, "28d"], [90, "90d"]], days, (v) => { state.period = v; render(); }, "Period"), refreshBtn),
    h("section", { class: "kpis" },
      kpi("Views", fmt(sum("views")), connected ? delta(sum("views"), sum("views_prev")) : na, dailyOf(HOME_METRICS.views[1])),
      kpi("Watch hours", fmt(sum("watch_hours")), connected ? delta(sum("watch_hours"), sum("watch_hours_prev")) : na, dailyOf(HOME_METRICS.watch[1])),
      kpi("Net subscribers", (sum("subs_net") >= 0 ? "+" : "") + fmt(sum("subs_net")), connected ? delta(sum("subs_net"), sum("subs_net_prev")) : na, dailyOf(HOME_METRICS.subs[1])),
      kpi("Videos published", fmt(sum("uploads")), h("span", { class: "flat", text: `last ${days} days` })),
      kpi("Coming up", fmt(upcoming.length), h("span", { class: nextWeekSlots ? "flat" : "down", text: nextWeekSlots ? `${nextWeekSlots} in the next 7 days` : "nothing in the next 7 days" }))),

    h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", { text: `${mLabel} per day` }),
        h("div", { class: "row" },
          one ? null : seg([["split", "By network"], ["total", "Total"]], state.homeSplit === "total" ? "total" : "split", (v) => { state.homeSplit = v; render(); }, "Split"),
          seg(Object.entries(HOME_METRICS).map(([k, [l]]) => [k, l]), metric, (v) => { state.homeMetric = v; render(); }, "Metric"))),
      labels.length > 1 && dailyRows.length ? multiLine(labels, lineSeries, { label: `${mLabel} per day`, unit: mUnit })
        : empty(connected ? "No daily numbers yet for this period." : "Connect YouTube on a network to see daily numbers."),
      lineSeries.length > 1 ? h("div", { class: "legend" }, lineSeries.map((s) => h("span", { class: "legend-item" }, h("span", { class: "dot", style: `background:${s.color}` }), s.name))) : null,
      h("p", { class: "muted small", style: "margin:6px 0 0", text: "From YouTube Analytics, about 2 days behind." })),

    h("div", { class: "cols" },
      h("section", { class: "card grow3" }, h("div", { class: "card-head" }, h("h2", { text: "Videos published per week" }), h("a", { href: "#/results", class: "small", text: "Results" })),
        stackedCols(weeks, "Videos published per week"),
        !one && nets.length > 1 ? h("div", { class: "legend" }, nets.map((id) => h("span", { class: "legend-item" }, h("span", { class: "dot", style: `background:${netColor(id)}` }), channelById(id).title))) : null),
      one ? null : h("section", { class: "card grow2" }, h("div", { class: "card-head" }, h("h2", { text: `Views by network, ${days} d` })),
        netBars.some((b) => b.value) ? hBars(netBars) : empty("No views in this period yet."))),

    h("div", { class: "cols" },
      h("section", { class: "card grow2" }, h("div", { class: "card-head" }, h("h2", { text: "Pipeline" }), h("a", { href: "#/ideas", class: "small", text: "Ideas" })),
        hBars(pipeBars),
        h("div", { class: "row small muted", style: "margin-top:10px;gap:14px" },
          h("span", { text: `Renders, ${days} d: ${rDone} done` }), rFailed ? h("span", { class: "down", text: `${rFailed} failed` }) : null,
          h("a", { href: "#/automation", text: `${upcoming.length} in the publishing queue` }))),
      h("section", { class: "card grow3" }, h("div", { class: "card-head" }, h("h2", { text: `Top videos, last ${days} d` }), h("a", { href: "#/results", class: "small", text: "All results" })),
        top.length ? top.map((v) => h("a", { class: "listrow link", href: youtubeLink(v), target: "_blank", rel: "noopener" },
          h("span", { class: "dot", style: `background:${netColor(v.channel_id)}` }),
          h("div", { style: "flex:1 1 220px;min-width:0" }, h("div", { style: "font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", text: v.title }),
            h("div", { class: "muted small", text: `${channelById(v.channel_id)?.title || ""} · ${v.is_short ? "Short" : "Video"} · ${ago(v.published_at)}` })),
          h("div", { class: "num" }, h("div", { class: "mono", text: fmt(v.views) }),
            v.vs_baseline ? h("div", { class: `small ${v.vs_baseline >= 1 ? "up" : "down"}`, text: `${Number(v.vs_baseline).toFixed(1)}× usual` }) : null)))
          : empty("No videos published in this period."))),

    h("div", { class: "card-head" }, h("h2", { text: "Networks" }), h("a", { href: "#/channels", class: "small", text: "Manage channels" })),
    rows.length ? h("section", { class: "monitors", "aria-label": "Networks" }, rows.map((r) => monitor(r, live[r.channel_id], days)))
      : empty("No networks yet.", h("a", { class: "btn primary", href: "#/channels", text: "Create a network" })),
    h("div", { class: "cols" },
      h("section", { class: "card grow3" }, h("div", { class: "card-head" }, h("h2", { text: "Next ideas" }), h("a", { href: "#/ideas", class: "small", text: "All ideas" })),
        ideas.length ? ideas.map((i) => h("a", { class: "listrow link", href: `#/studio/${i.id}` }, scorePill(i.score),
          h("div", { style: "flex:1 1 220px;min-width:0" }, h("div", { style: "font-weight:500", text: i.title }), h("div", { class: "muted small", text: channelById(i.channel_id)?.title || nicheName(i.niche_id) }))))
          : empty("Search keywords in Research and save the good ones as ideas.", h("a", { class: "btn", href: "#/research", text: "Open Research" }))),
      h("section", { class: "card grow2" }, h("h2", { text: "Alerts" }),
        alerts.length ? alerts.map((a) => h("a", { class: "listrow link", style: "flex-wrap:nowrap;align-items:flex-start", href: alertLink(a) },
          h("span", { class: `pill ${a.severity === "critical" ? "crit" : a.severity === "warning" ? "warn" : "info"}`, text: a.severity === "critical" ? "Urgent" : a.severity === "warning" ? "Warning" : "Info" }),
          h("div", { style: "min-width:0" }, h("div", { style: "font-weight:500", text: a.title }), h("div", { class: "muted small", text: `${a.detail || ""} · ${ago(a.created_at)}` }))))
          : empty("All good, nothing needs attention."))),
  ];
};

// One channel on Home: live counts from the last refresh, lagging Analytics views, monetization progress.
// A red "new today" lamp when something went out in the last 24 h; the channel you're working on is framed in red.
function monitor(r, l = {}, days) {
  const c = channelById(r.channel_id);
  return h("a", { class: `monitor${state.channel === r.channel_id ? " on-air" : ""}`, href: `#/channel/${r.channel_id}` },
    h("div", { class: "mon-head" }, r.thumbnail_url ? h("img", { class: "avatar", src: r.thumbnail_url, alt: "" }) : h("span", { class: "avatar" }),
      h("div", {}, h("div", { class: "mon-name", text: r.title }), h("div", { class: "muted small", text: `${r.niche_name || "No niche"} · ${(r.language || "—").toUpperCase()}` })),
      l.fresh ? h("span", { class: "lamp on", text: l.fresh > 1 ? `${l.fresh} new today` : "New today" }) : r.open_critical ? h("span", { class: "lamp cue", text: "Alert" }) : null),
    h("div", { class: "mon-figs" },
      h("div", {}, h("div", { class: "fig", text: fmtc(l.views ?? null) }), h("span", { text: "Total views" })),
      h("div", {}, h("div", { class: "fig", text: fmtc(l.likes ?? null) }), h("span", { text: "Likes" })),
      h("div", {}, h("div", { class: "fig", text: fmt(r.subscribers) }), h("span", { text: "Subscribers" }))),
    h("div", { class: "mon-foot" },
      h("div", { class: "row" }, h("span", { text: `Views, last ${days} d: ${r.connected ? fmt(r.views) : "—"}` }), h("span", { class: "mono", text: `Updated ${ago(c?.stats_synced_at)}` })),
      r.connected ? [bar(pctOf(r.watch_hours_12m, 8000), null), h("span", { text: `${fmt(r.watch_hours_12m)} of 8,000 watch hours (12 months)` })]
        : h("span", { text: "Public stats only. Connect with Google for analytics." })));
}

// ==================================================================
// Research: search first, then a dedicated keyword page
// ==================================================================
function searchBar(route, scope, initial = {}) {
  const market = initial.market || route.params.get("market") || (scope.global ? "GLOBAL" : scope.niche.markets?.[0] || "GLOBAL");
  const lang = initial.lang || route.params.get("lang") || (scope.global ? "en" : scope.niche.languages?.[0] || "en");
  const input = h("input", { id: "kw-q", class: "field search", type: "search", placeholder: "Search a keyword or topic, e.g. “soueast s06 prix maroc”", value: initial.term || "", autocomplete: "off" });
  const mSel = h("select", { class: "field", "aria-label": "Market" }, MARKETS.map(([v, t]) => h("option", { value: v, selected: v === market, text: t })));
  const lSel = h("select", { class: "field", "aria-label": "Language" }, LANGS.map(([v, t]) => h("option", { value: v, selected: v === lang, text: t })));
  const sSel = h("select", { class: "field", "aria-label": "Scope" },
    h("option", { value: "global", selected: scope.global, text: "Global (any topic)" }),
    realNiches().map((n) => h("option", { value: n.id, selected: !scope.global && scope.niche.id === n.id, text: `Niche: ${n.name}` })));
  return h("form", { class: "searchbar", role: "search", onsubmit: (e) => {
    e.preventDefault();
    const term = input.value.trim().toLowerCase();
    if (term) go(link(`keyword/${encodeURIComponent(term)}`, { market: mSel.value, lang: lSel.value, scope: sSel.value }));
  } },
    h("div", { class: "search-main" }, h("label", { for: "kw-q", class: "sr", text: "Keyword" }), input, h("button", { class: "btn primary", type: "submit", text: "Analyze" })),
    h("div", { class: "search-opts" }, mSel, lSel, sSel));
}

VIEWS.research = async (route) => {
  const scope = scopeOf(route);
  if (!scope.niche) return [empty("The Global scope is missing.")];
  const tab = route.params.get("tab") || "keywords";
  const tabs = h("div", { class: "tabs", role: "tablist" },
    [["keywords", "My searches"], ["outliers", "Outlier videos"], ["rising", "Rising"], ["competitors", "Competitors"]].map(([v, t]) =>
      h("button", { role: "tab", type: "button", "aria-selected": String(v === tab), text: t, onclick: () => setParams(route, { tab: v === "keywords" ? null : v }) })));
  const sub = scope.global ? "Global: explore any topic, any country" : `Scoped to ${scope.niche.name}${scope.channel ? ` (${scope.channel.title})` : ""}`;
  const out = [pageHead("Research", sub), searchBar(route, scope), tabs];

  if (tab === "keywords") {
    const sort = route.params.get("sort") || "recent";
    let kq = sb.from("v_keyword_metrics").select("*").eq("niche_id", scope.niche.id).limit(200);
    kq = sort === "score" ? kq.order("kw_score", { ascending: false }) : sort === "volume" ? kq.order("volume_index", { ascending: false })
      : sort === "easy" ? kq.order("difficulty", { ascending: true }) : kq.order("captured_on", { ascending: false });
    const rows = await q(kq);
    out.push(h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", { text: "Keywords you analyzed" }),
        seg([["recent", "Recent"], ["score", "Best score"], ["volume", "Volume"], ["easy", "Easiest"]], sort, (v) => setParams(route, { sort: v }), "Sort")),
      rows.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:640px" },
        h("thead", {}, h("tr", {}, ["Keyword", "Market", "Volume", "Difficulty", "Score", "Analyzed"].map((t, i) => h("th", { class: i >= 2 && i <= 4 ? "num" : null, text: t })))),
        h("tbody", {}, rows.map((r) => {
          const href = link(`keyword/${encodeURIComponent(r.term)}`, { market: r.market, scope: scopeKey(scope) });
          return h("tr", { class: "clickable", tabindex: "0", onclick: () => go(href), onkeydown: (e) => e.key === "Enter" && go(href) },
            h("td", { style: "font-weight:500", text: r.term }), h("td", { class: "muted", text: marketName(r.market) }),
            h("td", { class: "num", text: volLabel(r.volume_index) }),
            h("td", { class: "num" }, h("span", { style: `color:${diffColor(r.difficulty)};font-weight:500`, text: diffLabel(r.difficulty) })),
            h("td", { class: "num" }, scorePill(r.kw_score)), h("td", { class: "muted", text: r.captured_on }));
        }))))
        : empty("Type a keyword above and press Analyze. Every search lands here.")));
    return out;
  }

  if (tab === "rising") {
    const trends = scope.global ? [] : await q(sb.from("ideas").select("id,title,video_title,sources,created_at").eq("niche_id", scope.niche.id).filter("sources", "cs", JSON.stringify([{ type: "trend" }])).neq("stage", "archived").order("created_at", { ascending: false }).limit(18));
    out.push(h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", { text: "Trending now" }), h("span", { class: "muted small", text: "Google Trends, what fits this niche" })),
      trends.length ? h("div", { class: "grid-cards" }, trends.map((i) => { const t = srcList(i).find((x) => x.type === "trend");
        return h("a", { class: "tile", href: `#/studio/${i.id}` },
          h("div", { style: "flex:1;min-width:0" }, h("div", { dir: "auto", style: "font-weight:500", text: i.video_title || i.title }), h("div", { class: "muted small", dir: "auto", text: `${t.ref} · ${t.geo}` })),
          h("span", { class: "muted small", text: t.traffic })); }))
        : empty(scope.global ? "Pick a niche in the scope menu to see what's trending for it." : "Appears after the Trends job runs, twice a day, when a trending search fits this niche.")));
    return out;
  }

  if (tab === "competitors") {
    let cq = sb.from("v_competitors").select("*").order("outliers_30d", { ascending: false }).limit(100);
    if (!scope.global) cq = cq.eq("niche_id", scope.niche.id);
    const comps = await q(cq);
    out.push(h("section", { class: "card" }, h("p", { class: "muted small", style: "margin:0", text: "Channels with repeated outlier videos are added automatically by the daily research job." }),
      comps.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:700px" },
        h("thead", {}, h("tr", {}, ["Channel", "Subscribers", "Outliers (30 d)", "Best video seen", "Views"].map((t, i) => h("th", { class: [1, 2, 4].includes(i) ? "num" : null, text: t })))),
        h("tbody", {}, comps.map((c) => h("tr", {},
          h("td", {}, h("a", { href: `https://www.youtube.com/channel/${c.youtube_channel_id}`, target: "_blank", rel: "noopener", style: "font-weight:500;color:inherit", text: c.title || c.youtube_channel_id })),
          h("td", { class: "num", text: fmtc(c.subscribers) }), h("td", { class: "num", text: fmt(c.outliers_30d) }),
          h("td", { text: c.best_title || "—" }), h("td", { class: "num", text: fmtc(c.best_views) }))))))
        : empty("No competitors tracked yet.")));
    return out;
  }

  // outliers
  const fmtF = route.params.get("format") || "all", win = Number(route.params.get("days") || 30), text = (route.params.get("q") || "").trim();
  let vq = sb.from("v_video_latest").select("*").gte("outlier_score", 3).gte("published_at", new Date(Date.now() - win * 864e5).toISOString())
    .lte("subscribers", 100000).order("outlier_score", { ascending: false }).limit(48);
  if (!scope.global) vq = vq.eq("niche_id", scope.niche.id);
  if (fmtF !== "all") vq = vq.eq("is_short", fmtF === "short");
  if (text) vq = vq.ilike("title", `%${text.replace(/[%_,()]/g, " ")}%`);
  const vids = await q(vq);
  out.push(h("div", { class: "row" },
    h("input", { class: "field", placeholder: "Title contains…", value: text, "aria-label": "Title contains", style: "flex:1 1 220px", onchange: (e) => setParams(route, { q: e.target.value.trim() || null }) }),
    seg([["all", "All"], ["short", "Shorts"], ["long", "Long"]], fmtF, (v) => setParams(route, { format: v }), "Format"),
    selectEl("o-days", [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]], String(win), (v) => setParams(route, { days: v }))));
  out.push(vids.length ? h("section", { class: "cards" }, vids.map((v) => videoCard(v, scope)))
    : empty("Videos from channels under 100K subs that got at least 3× their subscriber count. They come from your searches and the daily research job."));
  return out;
};

const youtubeLink = (v) => `https://www.youtube.com/${v.is_short ? "shorts/" : "watch?v="}${v.youtube_video_id}`;

function videoCard(v, scope) {
  return h("article", { class: "vcard" },
    h("a", { class: "thumb", href: youtubeLink(v), target: "_blank", rel: "noopener" },
      v.thumbnail_url ? h("img", { src: v.thumbnail_url, alt: "", loading: "lazy" }) : null,
      h("span", { class: `pill tl ${v.is_short ? "short" : "long"}`, text: v.is_short ? "Short" : "Long" }),
      v.outlier_score ? h("span", { class: "tr", text: `${Number(v.outlier_score).toFixed(1)}×` }) : null),
    h("div", { class: "vbody" },
      h("h3", { text: v.title }),
      h("div", { class: "muted small", text: `${v.channel_title || "—"} · ${fmtc(v.subscribers)} subs · ${ago(v.published_at)}` }),
      h("div", { class: "stats3" },
        h("div", {}, h("span", { text: "Views" }), h("span", { class: "mono", text: fmtc(v.views) })),
        h("div", {}, h("span", { text: "Views / day" }), h("span", { class: "mono", text: fmtc(v.views_per_hour * 24) })),
        h("div", {}, h("span", { text: "Engagement" }), h("span", { class: "mono", text: `${v.engagement_pct ?? "—"}%` }))),
      h("button", { class: "btn small", type: "button", style: "margin-top:auto", text: "Save as idea", onclick: async (e) => {
        e.currentTarget.disabled = true; e.currentTarget.textContent = "Saved ✓";
        const idea = await makeIdea({ title: v.title, niche_id: scope?.global ? null : v.niche_id, channel_id: state.channel !== "all" ? state.channel : null,
          score: Math.min(100, Math.round(40 + Number(v.outlier_score || 0) * 3)), sources: [{ type: "outlier", ref: v.youtube_video_id }] });
        // copy the outlier's details now (title, stats, top comments) so the AI can study its format later
        sb.functions.invoke("ai", { body: { action: "capture", idea_id: idea.id } }).catch(() => {});
      } })));
}

VIEWS.keyword = async (route) => {
  const term = (route.id || "").trim().toLowerCase();
  if (!term) { go("#/research"); return []; }
  const scope = scopeOf(route);
  const market = route.params.get("market") || "GLOBAL";
  const lang = route.params.get("lang") || (scope.global ? "en" : scope.niche.languages?.[0] || "en");

  const loadMetrics = async () => {
    const kw = await q(sb.from("keywords").select("id").eq("niche_id", scope.niche.id).eq("market", market).eq("term", term).maybeSingle());
    const m = kw ? await q(sb.from("v_keyword_metrics").select("*").eq("keyword_id", kw.id).maybeSingle()) : null;
    return { kw, m };
  };
  let { kw, m } = await loadMetrics();
  const analyze = async (force) => {
    view().replaceChildren(searchBar(route, scope, { term, market, lang }),
      h("div", { class: "card analyzing" }, h("div", { class: "spinner", "aria-hidden": "true" }), h("div", {},
        h("h2", { text: `Analyzing “${term}”` }), h("p", { class: "muted", style: "margin:0", text: `Reading YouTube page 1 in ${marketName(market)} and collecting related searches. About 5–10 seconds.` }))));
    const { data, error } = await sb.functions.invoke("keyword-lookup", { body: { term, market, language: lang, niche_id: scopeKey(scope), force } });
    if (error) {
      let msg = error.message;
      try { msg = (await error.context.json()).error || msg; } catch { /* keep message */ }
      throw new Error(msg);
    }
    return data;
  };
  if (!m || m.captured_on !== today()) {
    await analyze(false);
    ({ kw, m } = await loadMetrics());
  }
  if (!m) return [searchBar(route, scope, { term, market, lang }), empty("No result for this keyword.")];

  const [related, links, hist] = await Promise.all([
    q(sb.from("keyword_related").select("term,source,rank").eq("keyword_id", kw.id)),
    q(sb.from("video_keywords").select("youtube_video_id,rank").eq("keyword_id", kw.id).order("rank").limit(20)),
    q(sb.from("keyword_snapshots").select("captured_on,trends_avg_7d").eq("keyword_id", kw.id).not("trends_avg_7d", "is", null).order("captured_on")),
  ]);
  const relTerms = [...new Set(related.map((r) => r.term))];
  const known = relTerms.length ? await q(sb.from("v_keyword_metrics").select("term,volume_index,difficulty,kw_score").eq("niche_id", scope.niche.id).eq("market", market).in("term", relTerms.slice(0, 150))) : [];
  const knownMap = Object.fromEntries(known.map((k) => [k.term, k]));
  const vids = links.length ? await q(sb.from("v_video_latest").select("*").in("youtube_video_id", links.map((l) => l.youtube_video_id))) : [];
  const rankOf = Object.fromEntries(links.map((l) => [l.youtube_video_id, l.rank]));
  vids.sort((a, b) => rankOf[a.youtube_video_id] - rankOf[b.youtube_video_id]);

  const stat = (label, valueNode, sub, meter) => h("div", { class: "stat" }, h("div", { class: "label", text: label }), valueNode, meter || null, h("div", { class: "muted small", text: sub }));
  const head = h("header", { class: "head" },
    h("div", { class: "head-text" }, h("a", { href: link("research", { scope: scopeKey(scope) }), class: "small", text: "← Research" }),
      h("h1", { text: term }), h("p", { class: "muted", style: "margin:0", text: `${marketName(market)} · ${scope.global ? "Global" : scope.niche.name} · analyzed ${m.captured_on}` })),
    h("div", { class: "row" },
      h("button", { class: "btn", type: "button", text: "Re-analyze", onclick: async () => { try { await analyze(true); render(); } catch (e) { toast(e.message); render(); } } }),
      h("button", { class: "btn primary", type: "button", text: "Save as idea", onclick: async () => {
        const idea = await makeIdea({ title: term, niche_id: scope.global ? null : scope.niche.id, score: m.kw_score, channel_id: scope.channel?.id,
          sources: [{ type: "keyword", ref: term, market, volume: m.volume_index, difficulty: m.difficulty }] });
        go(`#/studio/${idea.id}`);
      } })));

  const stats = h("section", { class: "stats" },
    stat("Overall score", scorePill(m.kw_score, true), m.kw_score >= 70 ? "Strong opportunity" : m.kw_score >= 45 ? "Worth testing" : "Weak opportunity"),
    stat("Search volume", h("div", { class: "value", text: volLabel(m.volume_index) }), `Page-1 videos get ~${fmtc(m.views_per_day)} views/day`, bar(m.volume_index, null)),
    stat("Difficulty", h("div", { class: "value", style: `color:${diffColor(m.difficulty)}`, text: diffLabel(m.difficulty) }),
      `Typical channel on page 1: ${fmtc(m.median_subs_top)} subs`, bar(m.difficulty, diffColor(m.difficulty))),
    stat("Competition signals", h("div", { class: "value", text: `${Math.round((m.title_match_share || 0) * 10)}/10` }),
      `titles target this exact keyword · ${Math.round((m.big_share || 0) * 10)}/10 from 100K+ channels · ${m.outlier_count} outliers`));

  const tips = [];
  if (m.title_match_share < 0.4) tips.push("Few page-1 titles use this exact phrase: put it at the start of your title.");
  if (m.fresh_share < 0.3) tips.push("Most page-1 videos are older than 6 months: a fresh video can rank.");
  if (m.outlier_count >= 2) tips.push(`${m.outlier_count} small channels beat their size here: the topic itself pulls views.`);
  if (m.difficulty >= 75) tips.push("Page 1 is dominated by big channels: target a longer, more specific version of this keyword.");
  if (m.volume_index < 20) tips.push("Very little demand: use it as a tag, not as the main topic.");

  const groups = [["all", "All"], ["autocomplete", "Autocomplete"], ["question", "Questions"], ["az", "A–Z"], ["tag", "Tags used by top videos"]];
  const relTab = route.params.get("rel") || "all";
  const relRows = related.filter((r) => relTab === "all" || r.source === relTab)
    .sort((a, b) => { const o = { autocomplete: 0, question: 1, az: 2, tag: 3 };
      return o[a.source] - o[b.source] || (a.source === "tag" ? b.rank - a.rank : a.rank - b.rank); });
  const seen = new Set();
  const relList = relRows.filter((r) => (seen.has(r.term) ? false : seen.add(r.term)));
  const relSection = h("section", { class: "card grow3" },
    h("div", { class: "card-head" }, h("h2", { text: `Related keywords (${relTerms.length})` })),
    h("div", { class: "chips-tabs" }, groups.map(([v, t]) => h("button", { type: "button", class: "chip-tab", "aria-pressed": String(v === relTab), text: t, onclick: () => setParams(route, { rel: v === "all" ? null : v }) }))),
    relList.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:520px" },
      h("thead", {}, h("tr", {}, ["Keyword", "Found in", "Volume", "Difficulty", "Score"].map((t, i) => h("th", { class: i >= 2 ? "num" : null, text: t })))),
      h("tbody", {}, relList.slice(0, 80).map((r) => {
        const k = knownMap[r.term];
        const href = link(`keyword/${encodeURIComponent(r.term)}`, { market, lang, scope: scopeKey(scope) });
        return h("tr", { class: "clickable", tabindex: "0", onclick: () => go(href), onkeydown: (e) => e.key === "Enter" && go(href) },
          h("td", { style: "font-weight:500", text: r.term }),
          h("td", { class: "muted small", text: { autocomplete: "Autocomplete", question: "Question", az: "A–Z", tag: `Tag ×${r.rank}` }[r.source] }),
          k ? h("td", { class: "num", text: volLabel(k.volume_index) }) : h("td", { class: "num plain muted small", text: "click to analyze" }),
          h("td", { class: "num" }, k ? h("span", { style: `color:${diffColor(k.difficulty)}`, text: diffLabel(k.difficulty) }) : ""),
          h("td", { class: "num" }, k ? scorePill(k.kw_score) : ""));
      }))))
      : empty("No related searches found."),
    h("p", { class: "muted small", style: "margin:0", text: "Opening a related keyword analyzes it (about 100 of your 10,000 daily YouTube API units)." }));

  const side = h("div", { class: "grow2", style: "display:flex;flex-direction:column;gap:22px;min-width:0" },
    tips.length ? h("section", { class: "card" }, h("h2", { text: "What this means" }), h("ul", { class: "tips" }, tips.map((t) => h("li", { text: t })))) : null,
    h("section", { class: "card" }, h("h2", { text: "Interest over time" }),
      hist.length > 1 ? lineChart(hist.map((p) => ({ x: p.captured_on, y: Number(p.trends_avg_7d) })), `Interest over time for ${term}`)
        : h("p", { class: "muted small", style: "margin:0", text: "No search history for this keyword." })));

  const page1 = h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", { text: "YouTube page 1" }), h("span", { class: "muted small", text: "What a viewer sees when searching this keyword" })),
    vids.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:720px" },
      h("thead", {}, h("tr", {}, ["#", "Video", "Channel", "Subs", "Views", "Views/day", "Age"].map((t, i) => h("th", { class: [3, 4, 5].includes(i) ? "num" : null, text: t })))),
      h("tbody", {}, vids.map((v) => {
        const days = Math.max((Date.now() - new Date(v.published_at)) / 864e5, 1);
        return h("tr", {},
          h("td", { class: "muted", text: String(rankOf[v.youtube_video_id]) }),
          h("td", { style: "max-width:360px" }, h("div", { class: "row", style: "gap:10px;flex-wrap:nowrap" },
            v.thumbnail_url ? h("img", { class: "mini-thumb", src: v.thumbnail_url, alt: "", loading: "lazy" }) : null,
            h("a", { href: youtubeLink(v), target: "_blank", rel: "noopener", style: "color:inherit;font-weight:500", text: v.title }))),
          h("td", { class: "muted", text: v.channel_title || "—" }), h("td", { class: "num", text: fmtc(v.subscribers) }),
          h("td", { class: "num", text: fmtc(v.views) }), h("td", { class: "num", text: fmtc(v.views / days) }), h("td", { class: "muted", text: ago(v.published_at) }));
      }))))
      : empty("No videos found on page 1."));

  return [searchBar(route, scope, { term, market, lang }), head, stats, h("div", { class: "cols" }, relSection, side), page1];
};

// ==================================================================
// AI pipeline (DeepSeek): outlier snapshot -> format blueprint -> new script for the channel
// ==================================================================
/** YouTube Studio → Quizzes (clickable in the video): no API, so the questions are written here with their time, to paste by hand. */
function ytQuizCard(idea) {
  const long = idea.ai?.style === "illustrated" || idea.ai?.aspect === "16:9" || idea.ai?.yt_quiz;
  if (!long) return null;
  const box = h("div");
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast("Copy isn't allowed here: select the text instead"); } };
  const draw = (quiz) => {
    const qs = quiz?.questions || [];
    box.replaceChildren(...(qs.length ? qs.map((q, k) => h("div", { class: "listrow", style: "align-items:flex-start;gap:12px" },
      h("strong", { text: q.at, style: "min-width:58px;font-variant-numeric:tabular-nums" }),
      h("div", { style: "flex:1;min-width:0", dir: "auto" },
        h("div", { style: "display:flex;gap:8px;align-items:center" }, h("strong", { text: q.question, style: "flex:1" }),
          h("button", { class: "btn small ghost", type: "button", text: "Copy", "aria-label": `Copy question ${k + 1}`, onclick: () => copy(q.question, "Question") })),
        h("ol", { style: "margin:6px 0;padding-inline-start:20px" }, q.options.map((o, j) => h("li", { style: j === q.answer ? "font-weight:700;color:var(--ok, #1a8f4c)" : "" },
          h("span", { text: j === q.answer ? `${o}  ✓ right answer` : o }), " ",
          h("button", { class: "btn small ghost", type: "button", text: "Copy", "aria-label": `Copy answer ${j + 1}`, onclick: () => copy(o, "Answer") })))),
        q.explanation ? h("p", { class: "muted small", style: "margin:0", text: q.explanation }) : null)))
      : [h("p", { class: "muted small", text: "No quiz questions yet." })]));
  };
  draw(idea.ai?.yt_quiz);
  const make = h("button", { class: "btn small", type: "button", text: idea.ai?.yt_quiz ? "Write new questions" : "Write quiz questions", onclick: async () => {
    make.disabled = true; make.textContent = "Writing…";
    try { const out = await aiCall({ action: "yt_quiz", idea_id: idea.id, force: !!idea.ai?.yt_quiz }, "story"); idea.ai = { ...(idea.ai || {}), yt_quiz: out.quiz }; draw(out.quiz); toast("Quiz questions ready"); }
    catch (e) { toast(e.message); }
    make.disabled = false; make.textContent = "Write new questions";
  } });
  return h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "YouTube quiz" }), make),
    h("p", { class: "muted small", text: "In YouTube Studio: open the video → Editor → Quizzes → Add quiz. For each question, move the playhead to its time, paste the question and the answers, and tick the right one. YouTube doesn't let tools add quizzes, so this part is by hand (about a minute)." }),
    box);
}

async function aiCall(body, fn = "ai") {
  const { data, error } = await sb.functions.invoke(fn, { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}
/** Runs the missing steps for an idea. onStep(label) reports progress. Returns the fresh idea row. */
async function generateScript(idea, { channel_id, language, angle, aspect, length, draft } = {}, onStep = () => {}) {
  const isOutlier = srcList(idea).some((s) => s.type === "outlier");
  if (isOutlier && !idea.source_video) { onStep("Reading the outlier…"); await aiCall({ action: "capture", idea_id: idea.id }); }
  if (isOutlier && !idea.blueprint) { onStep("Studying its format…"); await aiCall({ action: "blueprint", idea_id: idea.id }); }
  onStep(draft ? "Improving the script…" : "Writing the script…");
  const body = { action: "script", idea_id: idea.id, channel_id: channel_id || idea.channel_id || null, language: language || null, angle: angle || null, aspect: aspect || null, length: length || null, draft: draft || null };
  // the thinking model can outlast one call: then it tries again with less thinking
  try { await aiCall(body); } catch { onStep("Still writing…"); await aiCall({ ...body, effort: "low" }); }
  onStep("Reviewing the script…");
  await aiCall({ action: "review", idea_id: idea.id }).catch(() => null);  // the first draft stands
  return q(sb.from("ideas").select("*").eq("id", idea.id).single());
}

// ==================================================================
// Ideas
// ==================================================================
// One list, one main action per idea, and a lamp saying where each one is: idle, in progress (amber), ready (green), on air (red).
const IDEA_STATES = {
  new: ["To make", "idle"], saved: ["Saved", "cue"], draft: ["Draft", "cue"], failed: ["Needs a retry", "alert"],
  working: ["Working", "cue"], ready: ["Ready", "ready"], check: ["Ready, to check", "cue"], published: ["Published", "on"],
};
const IDEA_TABS = [["all", "All", null], ["make", "To make", ["new", "saved", "draft", "failed"]], ["ready", "Ready", ["ready", "check"]], ["published", "Published", ["published"]]];
const RUN_STEPS = { script: "Writing the script", review: "Reviewing the script", scenes: "Building the scenes", clips: "Choosing the clips", voice: "Recording the voice",
  music: "Finding the music", sounds: "Adding sound effects", thumbnail: "Making the thumbnail", render: "Rendering the video", check: "Final checks" };
const ideasUi = { tab: "all", q: "", sort: "score", source: "", selected: new Set(), open: new Set(), fresh: new Set() };
/** An idea's sources: always a list, even if a row was saved in another shape. */
const srcList = (i) => (Array.isArray(i?.sources) ? i.sources : []);
const ideaSource = (i) => srcList(i).find((x) => ["trend", "outlier", "manual", "keyword"].includes(x.type))?.type || "other";
const isActiveRun = (r) => r && ["queued", "running"].includes(r.status);
const runTitle = (r) => r.ideas?.video_title || r.ideas?.title || "Your video";
const isEmptyDraft = (i) => !i.script?.trim() && /^untitled/i.test(i.title || "");

function ideaState(i, run) {
  if (isActiveRun(run)) return "working";
  if (i.stage === "published") return "published";
  if (run?.status === "failed") return "failed";
  if (i.stage === "produced" || i.stage === "scheduled") return run?.status === "review" ? "check" : "ready";
  if (i.stage === "assigned" || i.stage === "scripted") return "draft";
  return i.stage === "shortlisted" ? "saved" : "new";
}

/** Where a run is: a bar, the step it's on and what that step last said. */
function runProgress(run) {
  const steps = (run.steps || []).filter((x) => x.status !== "skipped");
  const done = steps.filter((x) => x.status === "done").length;
  const now = steps.find((x) => x.status === "running");
  const label = run.status === "queued" || !steps.length ? "Starting…" : RUN_STEPS[now?.key] || "Working…";
  return h("div", { class: "run" },
    h("div", { class: "run-bar", role: "progressbar", "aria-label": "Progress", "aria-valuemin": "0", "aria-valuemax": String(steps.length || 10), "aria-valuenow": String(done) }, h("span", { style: `width:${steps.length ? Math.max(4, (done / steps.length) * 100) : 4}%` })),
    h("div", { class: "muted small", role: "status", text: [steps.length ? `Step ${Math.min(done + 1, steps.length)} of ${steps.length}` : "", label, now?.detail].filter(Boolean).join(" · ") }));
}

/** What the creator should look at: the run's warnings, its failed checks and the facts to verify. */
function ideaNotes(i, run) {
  const issues = [...(run?.warnings || []), ...(run?.checks || []).filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`)];
  const facts = i.ai?.verify || [];
  if (!issues.length && !facts.length) return null;
  const count = issues.length + facts.length;
  return h("details", { class: "idea-notes", open: ideasUi.open.has(i.id), ontoggle: (e) => { if (e.target.open) ideasUi.open.add(i.id); else ideasUi.open.delete(i.id); } },
    h("summary", { class: "small", text: `${count} thing${count === 1 ? "" : "s"} to check before publishing` }),
    issues.length ? h("ul", { class: "small" }, issues.map((t) => h("li", { text: t }))) : null,
    facts.length ? h("div", {}, h("div", { class: "eyebrow", text: "Facts to verify" }), h("ul", { class: "small" }, facts.map((t) => h("li", { text: t })))) : null);
}

/** The same video for another network, in its language: a new idea, then its video. */
function translateDialog(idea, onDone) {
  const others = state.channels.filter((c) => c.id !== idea.channel_id);
  const langOf = (c) => c?.video_style?.language || c?.language || "";
  const channel = h("select", { id: "t-channel", class: "field", required: true }, others.map((c) => h("option", { value: c.id, text: c.title })));
  const language = h("select", { id: "t-language", class: "field" }, LANGS.filter(([v]) => VOICES[v]).map(([v, t]) => h("option", { value: v, text: t })));
  const follow = () => { const l = langOf(channelById(channel.value)); if (l && VOICES[l]) language.value = l; };
  channel.addEventListener("change", follow);
  follow();
  const msg = h("p", { class: "small idea-error", role: "alert", hidden: true });
  const go = h("button", { class: "btn primary", type: "submit", text: "Translate and make the video", disabled: !others.length });
  const dialog = h("dialog", { class: "gen-dialog" }, h("form", { class: "gen-form", onsubmit: async (e) => {
    e.preventDefault();
    go.disabled = true; go.textContent = "Translating…"; msg.hidden = true;
    try {
      const out = await aiCall({ action: "translate", idea_id: idea.id, channel_id: channel.value, language: language.value });
      await aiCall({ action: "auto_start", idea_id: out.idea.id, channel_id: channel.value, options: { language: language.value, aspect: out.idea.ai?.aspect, length: out.idea.ai?.length, keep_script: true, publish: "ask" } });
      dialog.close();
      toast("Translated. The video is being made: it'll wait for you in Review.");
      onDone?.();
    } catch (err) {
      msg.textContent = err.message; msg.hidden = false;
      go.disabled = false; go.textContent = "Translate and make the video";
    }
  } },
    h("h2", { text: "Translate this video" }),
    h("p", { class: "muted small", style: "margin:0", dir: "auto", text: idea.video_title || idea.title }),
    h("div", { class: "form-grid" },
      h("div", { class: "field-wrap" }, h("label", { for: "t-channel", text: "For network" }), channel),
      h("div", { class: "field-wrap" }, h("label", { for: "t-language", text: "Language" }), language)),
    h("p", { class: "muted small", style: "margin:0", text: "The words and the voice change, the pictures stay. It's made as a new video in about 8 minutes, and nothing is published without you." }),
    msg,
    h("div", { class: "row gen-actions" },
      h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: () => dialog.close() }), go)));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

/** The choices before generating, for one idea or several. Resolves when the runs have started. */
// Who plans an Explainer video, and roughly what it costs (measured on test videos: thinking included).
const EXPLAINER_MODELS = {
  "claude-opus-5-5": { label: "Claude Opus 5.5 (recommended)", base: 0.05, perMinute: 0.06 },
  "claude-fable-5-2": { label: "Claude Fable 5.2 (most careful, about 2× the price)", base: 0.12, perMinute: 0.14 },
  "claude-sonnet-5-5": { label: "Claude Sonnet 5.5 (cheapest)", base: 0.025, perMinute: 0.03 },
};

function generateDialog(ideas, onDone) {
  const single = ideas.length === 1 ? ideas[0] : null;
  const start = single?.channel_id || (state.channel !== "all" ? state.channel : ideas.find((i) => i.channel_id)?.channel_id) || "";
  const field = (id, label, el, hint) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el, hint ? h("div", { class: "muted small", text: hint }) : null);
  const f = {};
  f.channel = h("select", { id: "g-channel", class: "field", required: true }, h("option", { value: "", text: "Choose a network" }), state.channels.map((c) => h("option", { value: c.id, selected: c.id === start, text: c.title })));
  f.language = h("select", { id: "g-language", class: "field" }, h("option", { value: "", text: "Network language" }), LANGS.filter(([v]) => VOICES[v]).map(([v, t]) => h("option", { value: v, text: t })));
  f.aspect = h("select", { id: "g-aspect", class: "field" }, [["9:16", "Short / Reel (9:16)"], ["1:1", "Square (1:1)"], ["16:9", "Long video (16:9), not a Short"]].map(([v, t]) => h("option", { value: v, text: t })));
  f.length = h("select", { id: "g-length", class: "field" }, [["short45", "Short, about 45 s"], ["short60", "Short, about 60 s"], ["long3", "Long, about 3 min"]].map(([v, t]) => h("option", { value: v, text: t })));
  f.angle = h("input", { id: "g-angle", class: "field", dir: "auto", placeholder: "Optional: your twist, e.g. make it about what most people get wrong",
    value: single ? srcList(single).find((x) => x.type === "trend")?.angle || "" : "" });  // a Trending idea keeps the angle the AI chose
  f.voice = h("select", { id: "g-voice", class: "field" });
  const langNow = () => f.language.value || channelById(f.channel.value)?.video_style?.language || channelById(f.channel.value)?.language || "en";
  const fillVoices = () => f.voice.replaceChildren(h("option", { value: "", text: "Chosen from the subject" }), ...(VOICES[langNow()] || VOICES.en).map(([v, t]) => h("option", { value: v, text: t })));
  fillVoices();
  f.language.addEventListener("change", fillVoices); f.channel.addEventListener("change", fillVoices);
  f.style = h("select", { id: "g-style", class: "field" }, h("option", { value: "", text: "Chosen from the subject" }), Object.entries(PRESETS).map(([k, p]) => h("option", { value: k, text: p.label })));
  f.music = h("input", { type: "checkbox", checked: true }); f.sounds = h("input", { type: "checkbox" });
  f.keep = h("input", { type: "checkbox", checked: true });
  f.next = h("input", { type: "checkbox" });
  const withScript = ideas.filter((i) => i.script?.trim()).length;
  const longNote = h("div", { class: "row", role: "status" }, h("span", { class: "pill warn", text: "Note" }), h("span", { class: "small", text: "A 16:9 video goes to YouTube as a normal video, never as a Short." }));
  const showLong = () => { longNote.style.display = f.aspect.value === "16:9" ? "" : "none"; };
  f.aspect.addEventListener("change", () => { f.length.value = f.aspect.value === "16:9" ? "long3" : "short45"; showLong(); });
  showLong();
  const error = h("p", { class: "small", role: "alert", style: "color:var(--tally);margin:0" });
  const go = h("button", { class: "btn primary", type: "submit", text: single ? "Generate video" : `Generate ${ideas.length} videos` });
  const dialog = h("dialog", { class: "gen-dialog", "aria-labelledby": "gen-title" });
  const close = () => { dialog.close(); dialog.remove(); };
  dialog.append(h("form", { class: "gen-form", onsubmit: async (e) => {
    e.preventDefault();
    if (!f.channel.value) { error.textContent = "Choose a network first."; f.channel.focus(); return; }
    go.disabled = true; go.textContent = "Starting…"; error.textContent = "";
    const options = { language: f.language.value || null, aspect: f.aspect.value, length: f.length.value, angle: single ? f.angle.value.trim() || null : null, voice: f.voice.value || null, voice_style: f.style.value || null,
      music: f.music.checked, sounds: f.sounds.checked, keep_script: f.keep.checked, publish: f.next.checked ? "next" : "ask" };
    const failed = [];
    for (const i of ideas) {
      try {
        // a new idea exists from here on: cancelling the dialog leaves nothing behind
        if (!i.id) i.id = (await q(sb.from("ideas").insert({ title: i.title, channel_id: f.channel.value, sources: [{ type: "manual" }] }).select().single())).id;
        await aiCall({ action: "auto_start", idea_id: i.id, channel_id: f.channel.value, options });
      } catch (err) { failed.push(err.message); }
    }
    if (failed.length) { error.textContent = failed[0]; go.disabled = false; go.textContent = "Try again"; onDone(false); return; }
    toast(single ? "Generating your video" : `Generating ${ideas.length} videos`);
    close(); onDone(true);
  } },
    h("h2", { id: "gen-title", text: single ? "Generate this video" : `Generate ${ideas.length} videos` }),
    h("p", { class: "muted small", style: "margin:0", dir: "auto", text: single ? single.video_title || single.title : "With the same choices for each." }),
    h("div", { class: "form-grid" }, field("g-channel", "Network", f.channel), field("g-language", "Language", f.language), field("g-aspect", "Format", f.aspect), field("g-length", "Length", f.length)),
    longNote,
    single ? field("g-angle", "Angle", f.angle) : null,
    h("div", { class: "form-grid" }, field("g-voice", "Voice", f.voice), field("g-style", "Voice style", f.style)),
    h("div", { class: "gen-checks" },
      h("label", { class: "row ed-check" }, f.music, " Background music that fits the subject"),
      h("label", { class: "row ed-check" }, f.sounds, " Add sound effects where the words call for them"),
      withScript ? h("label", { class: "row ed-check" }, f.keep, single ? " Keep the script I already have" : ` Keep the scripts already written (${withScript})`) : null,
      h("label", { class: "row ed-check" }, f.next, " Schedule it in the next free slot if every check passes")),
    h("p", { class: "muted small", style: "margin:0", text: "It takes a few minutes, and you can leave this page. Unless you tick the last box, it then waits for you to check it." }),
    error,
    h("div", { class: "row gen-actions" }, h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: close }), go)));
  document.body.append(dialog);
  dialog.addEventListener("cancel", () => dialog.remove());
  dialog.showModal();
}

VIEWS.ideas = async () => {
  const titleIn = h("input", { id: "idea-title", class: "field", dir: "auto", placeholder: "Add an idea, e.g. What if Ronaldo never left Real Madrid?" });
  const list = h("div", { class: "idea-list", "aria-live": "off" });
  const tabs = h("div", { class: "seg idea-tabs", role: "group", "aria-label": "Show" });
  const bulk = h("div", { class: "idea-bulk", role: "toolbar", "aria-label": "Selected ideas" });
  const live = h("section", { class: "idea-live", "aria-label": "Working now" });
  const foot = h("div", { class: "idea-foot" });
  let ideas = [], latest = new Map(), projects = new Map(), active = [];

  const load = async () => {
    let iq = sb.from("ideas").select("*").neq("stage", "archived");
    if (state.channel !== "all") iq = iq.or(`channel_id.eq.${state.channel},channel_id.is.null`);
    const [rows, runs, vids] = await Promise.all([q(iq), q(sb.from("video_runs").select("*, ideas(title, video_title)").order("created_at", { ascending: false }).limit(300)),
      q(sb.from("video_projects").select("id,idea_id,aspect,language").not("idea_id", "is", null).order("created_at", { ascending: false }).limit(500))]);
    ideas = rows;
    latest = new Map(); for (const r of runs) if (!latest.has(r.idea_id)) latest.set(r.idea_id, r);
    // every network's, so a video started for another one can still be followed
    const before = active;
    active = [...latest.values()].filter(isActiveRun);
    for (const old of before) {
      if (active.some((r) => r.id === old.id)) continue;
      const done = runs.find((r) => r.id === old.id);
      if (done?.status === "ready" || done?.status === "review") toast(`Video ready: ${runTitle(done)}`);
      else if (done?.status === "failed") toast(`It stopped: ${runTitle(done)}`);
    }
    projects = new Map(); for (const p of vids) if (!projects.has(p.idea_id)) projects.set(p.idea_id, p);
    for (const id of [...ideasUi.selected]) if (!ideas.some((i) => i.id === id)) ideasUi.selected.delete(id);
  };
  const reload = async () => { await load(); paint(); };
  const update = async (ids, values) => { await q(sb.from("ideas").update(values).in("id", ids)); await reload(); };
  const generate = (group, onStart) => generateDialog(group, (started) => {
    if (started) { ideasUi.selected.clear(); onStart?.(); }
    reload();
  });
  const stopRun = async (run) => { try { await aiCall({ action: "auto_stop", idea_id: run.idea_id, run_id: run.id }); await reload(); } catch (e) { toast(e.message); } };

  const row = (i) => {
    const run = latest.get(i.id);
    const st = ideaState(i, run);
    const [stLabel, lamp] = IDEA_STATES[st];
    const project = projects.get(i.id);
    const ch = channelById(i.channel_id);
    const language = i.ai?.language || project?.language || ch?.video_style?.language || ch?.language;
    const aspect = project?.aspect || i.ai?.aspect;
    const trend = srcList(i).find((x) => x.type === "trend");
    const check = h("input", { type: "checkbox", checked: ideasUi.selected.has(i.id), disabled: st === "working", "aria-label": `Select “${i.video_title || i.title}”`, onchange: (e) => { if (e.target.checked) ideasUi.selected.add(i.id); else ideasUi.selected.delete(i.id); paintBulk(); } });
    const studio = h("a", { class: "btn small ghost", href: `#/studio/${i.id}`, text: i.script?.trim() ? "Edit script" : "Write it myself" });
    const genBtn = (text, primary = true) => h("button", { class: `btn small${primary ? " primary" : " ghost"}`, type: "button", text, onclick: () => generate([i]) });
    const translate = i.script?.trim() ? h("button", { class: "btn small ghost", type: "button", text: "Translate", onclick: () => translateDialog(i, reload) }) : null;
    const archive = h("button", { class: "btn small ghost icon", type: "button", title: "Archive", "aria-label": `Archive “${i.video_title || i.title}”`, onclick: () => update([i.id], { stage: "archived" }) }, icon("i-x"));
    const actions = {
      new: [genBtn("Generate video"), h("button", { class: "btn small ghost", type: "button", text: "Save for later", onclick: () => update([i.id], { stage: "shortlisted" }) }), studio, archive],
      saved: [genBtn("Generate video"), studio, archive], draft: [genBtn("Generate video"), studio, archive],
      failed: [genBtn("Try again"), studio, archive],
      working: [],
      ready: [project ? h("a", { class: "btn small primary", href: `#/edit/${project.id}?tab=publish`, text: "Review video" }) : studio, genBtn("Generate again", false),
        h("button", { class: "btn small ghost", type: "button", text: "Mark published", onclick: () => update([i.id], { stage: "published" }) }), translate, archive],
      published: [project ? h("a", { class: "btn small ghost", href: `#/edit/${project.id}?tab=publish`, text: "Open" }) : studio, translate, archive],
    };
    actions.check = actions.ready;
    return h("article", { class: "idea", "data-state": st },
      h("div", { class: "idea-pick" }, check, scorePill(i.score)),
      h("div", { class: "idea-main" },
        h("a", { class: "title", dir: "auto", href: `#/studio/${i.id}`, text: i.video_title || i.title }),
        h("div", { class: "idea-meta muted small" },
          h("span", { text: ch?.title || "No network yet" }), language ? h("span", { text: language.toUpperCase() }) : null, aspect ? h("span", { text: aspect }) : null,
          srcList(i).some((x) => x.type === "outlier") ? h("span", { class: "pill short", title: "Saved from an outlier video", text: "Outlier" }) : null,
          trend ? h("span", { class: "pill short", title: trend.why || "Trending on Google", text: `Trend ${trend.geo} ${trend.traffic}` }) : null,
          srcList(i).some((x) => x.type === "translation") ? h("span", { class: "pill short", text: "Translated" }) : null,
          trend?.news?.[0]?.url ? h("a", { href: trend.news[0].url, target: "_blank", rel: "noopener", text: "News" }) : null,
          i.source_video?.url ? h("a", { href: i.source_video.url, target: "_blank", rel: "noopener", text: "Source" }) : null,
          h("span", { text: ago(i.created_at) })),
        st === "failed" ? h("p", { class: "small idea-error", role: "alert", text: run.error || "It stopped before the end." }) : null,
        i.ai_status === "failed" && st !== "failed" && st !== "working" ? h("p", { class: "small idea-error", role: "alert", text: i.ai_error || "The AI failed." }) : null,
        ["ready", "check", "published"].includes(st) ? ideaNotes(i, run) : null),
      h("div", { class: "idea-side" },
        h("span", { class: "idea-lamp small", "data-lamp": lamp, text: stLabel }),
        h("div", { class: "idea-acts" }, actions[st])));
  };

  const paintBulk = () => {
    const picked = ideas.filter((i) => ideasUi.selected.has(i.id));
    bulk.hidden = !picked.length;
    bulk.replaceChildren(h("strong", { class: "small", text: `${picked.length} selected` }),
      h("button", { class: "btn small primary", type: "button", text: picked.length === 1 ? "Generate video" : `Generate ${picked.length} videos`, onclick: () => generate(picked) }),
      h("button", { class: "btn small", type: "button", text: "Save for later", onclick: () => update(picked.map((i) => i.id), { stage: "shortlisted" }) }),
      h("button", { class: "btn small", type: "button", text: "Archive", onclick: () => { if (confirm(`Archive ${picked.length} idea${picked.length === 1 ? "" : "s"}?`)) { ideasUi.selected.clear(); update(picked.map((i) => i.id), { stage: "archived" }); } } }),
      h("button", { class: "btn small ghost", type: "button", text: "Clear", onclick: () => { ideasUi.selected.clear(); paint(); } }));
  };
  const paintLive = () => {
    live.hidden = !active.length;
    live.replaceChildren(
      h("div", { class: "idea-live-head" }, h("h2", { text: "Working now" }), h("span", { class: "muted small", text: "You can leave this page: it carries on." })),
      ...active.map((r) => h("div", { class: "idea-live-run" },
        h("div", { class: "idea-live-main" },
          h("a", { class: "title", dir: "auto", href: `#/studio/${r.idea_id}`, text: runTitle(r) }),
          h("div", { class: "muted small", text: channelById(r.channel_id)?.title || "" }),
          runProgress(r)),
        h("button", { class: "btn small ghost", type: "button", text: "Stop", onclick: () => stopRun(r) }))));
  };
  function paint() {
    paintLive();
    const working = (i) => isActiveRun(latest.get(i.id));
    const real = ideas.filter((i) => !isEmptyDraft(i) && !working(i));
    const stateOf = (i) => ideaState(i, latest.get(i.id));
    const count = (states) => (states ? real.filter((i) => states.includes(stateOf(i))).length : real.length);
    tabs.replaceChildren(...IDEA_TABS.map(([k, label, states]) => h("button", { type: "button", "aria-pressed": String(ideasUi.tab === k), onclick: () => { ideasUi.tab = k; paint(); } }, label, " ", h("span", { class: "mono small", text: String(count(states)) }))));
    const states = IDEA_TABS.find(([k]) => k === ideasUi.tab)?.[2];
    const words = ideasUi.q.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = real.filter((i) => (!states || states.includes(stateOf(i))) && (!ideasUi.source || ideaSource(i) === ideasUi.source) && words.every((w) => `${i.video_title || ""} ${i.title || ""} ${channelById(i.channel_id)?.title || ""}`.toLowerCase().includes(w)));
    const newest = (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at);
    const order = ideasUi.sort === "newest" ? newest : (a, b) => (b.score ?? -1) - (a.score ?? -1) || newest(a, b);
    // an idea just added stays in sight, whatever its score
    shown.sort((a, b) => Number(ideasUi.fresh.has(b.id)) - Number(ideasUi.fresh.has(a.id)) || order(a, b));
    list.replaceChildren(...(shown.length ? shown.map(row) : [empty(real.length ? "No idea matches." : active.length ? "Everything here is being generated." : "No ideas yet. Add one above, or save one from Research.", real.length || active.length ? null : h("a", { class: "btn", href: "#/research", text: "Go to Research" }))]));
    const drafts = ideas.filter(isEmptyDraft);
    foot.replaceChildren(...(drafts.length ? [h("span", { class: "muted small", text: `${drafts.length} empty draft${drafts.length === 1 ? "" : "s"} hidden` }),
      h("button", { class: "btn small ghost", type: "button", text: "Archive them", onclick: () => update(drafts.map((i) => i.id), { stage: "archived" }) })] : []));
    paintBulk();
    // live while something is working, and quiet otherwise
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (active.length) state.timer = setInterval(() => reload().catch(() => {}), 6000);
  }

  const showAll = () => { ideasUi.tab = "all"; ideasUi.q = ""; search.value = ""; };
  const add = async (thenGenerate) => {
    const title = titleIn.value.trim();
    if (!title) { titleIn.focus(); return; }
    // the words stay in the box until the video really starts
    if (thenGenerate) { generate([{ title, channel_id: state.channel !== "all" ? state.channel : null }], () => { titleIn.value = ""; }); return; }
    const made = await makeIdea({ title, channel_id: state.channel !== "all" ? state.channel : null, sources: [{ type: "manual" }] });
    titleIn.value = "";
    ideasUi.fresh.add(made.id);
    showAll();
    await reload();
  };
  const addForm = h("form", { class: "add-idea", onsubmit: (e) => { e.preventDefault(); add(true); } },
    h("label", { for: "idea-title", class: "sr", text: "Idea title" }), titleIn,
    h("button", { class: "btn", type: "button", text: "Add idea", onclick: () => add(false) }),
    h("button", { class: "btn primary", type: "submit", text: "Add and generate" }));
  const search = h("input", { class: "field idea-search", type: "search", "aria-label": "Search ideas", placeholder: "Search ideas", value: ideasUi.q, oninput: (e) => { ideasUi.q = e.target.value; paint(); } });
  const sort = h("select", { class: "field idea-sort", "aria-label": "Sort", onchange: (e) => { ideasUi.sort = e.target.value; paint(); } }, [["score", "Best score"], ["newest", "Newest"]].map(([v, t]) => h("option", { value: v, selected: ideasUi.sort === v, text: t })));

  const source = h("select", { class: "field idea-sort", "aria-label": "Source", onchange: (e) => { ideasUi.source = e.target.value; paint(); } }, [["", "All sources"], ["trend", "Google Trends"], ["outlier", "Outliers"], ["keyword", "Keywords"], ["manual", "Added by hand"]].map(([v, t]) => h("option", { value: v, selected: ideasUi.source === v, text: t })));

  await load();
  paint();
  return [pageHead("Ideas", state.channel !== "all" ? `For ${channelById(state.channel)?.title} and unassigned ideas` : "All networks"),
    addForm, live, h("div", { class: "idea-tools" }, tabs, h("div", { class: "row idea-filter" }, search, source, sort)), bulk, list, foot];
};

// ==================================================================
// Animation: drawn videos. Claude writes the voice-over and draws every scene (supabase/functions/explainer),
// video/Explainer.jsx animates it in the chosen style, as a 9:16 Short or a 16:9 YouTube video. No stock clips, no sound effects.
// ==================================================================
const ANIM_LOOKS = {
  // Story stick (supabase/functions/story, render/story.mjs): Claude writes a "you" story and draws its own film in code
  noir: { label: "Story · Noir", story: true, text: "A cinematic stick-figure story: Claude writes it and draws every shot in code. Night sets, one warm light per shot, grain. The ideas are acted out, never written on screen." },
  paper: { label: "Story · Storybook", story: true, text: "The same kind of story drawn like a picture book: warm paper, soft colours, hand-drawn lines that gently move." },
  pop: { label: "Story · Pop", story: true, text: "A bold comic version: bright flat colours, thick outlines, halftone dots and outlined subtitles." },
  // the Islamic look (render/story.mjs ISLAMIC_RULES): moral stories; prophets, angels and companions are never drawn
  islamic: { label: "Story · Islamic", story: true, text: "A warm moral story from Islamic tradition or everyday Muslim life: mosques, lanterns, arches and palm trees, characters in hijab and kufi. Each film is built around one moral, said in the last line and shown at the end. Prophets, angels and companions are never drawn (only places, light and nature), sources only when authentic. No music." },
  atlas: { label: "Story · Talking maps", story: true, text: "Countries are the characters: real maps light up as each country is named, and the countries themselves talk, react and act out the facts (borders, trade, alliances). Best for “A vs B” subjects like Morocco vs Algeria or USA vs China. DeepSeek writes the narration, Claude draws the film." },
  // Illustrated (render/illustrated.mjs): a 10-25 minute documentary of painted scenes (Alibaba), coded maps and icons, real photos
  illustrated: { label: "Illustrated documentary (10-25 min)", illustrated: true, text: "A long YouTube documentary told by a narrator: painted scenes with our stick-figure character (Alibaba paints them), real maps with routes and dates, big-word icon scenes and a few real photos. A new picture every 5 s in the first minute, then every 12-18 s. DeepSeek writes the narration, Claude plans the pictures. 16:9 only. About $2-4 a video, mostly the paintings." },
  // Quiz (render/quiz.mjs, video/Quiz.jsx): a Short of 3 to 5 questions with a countdown and the answer, all coded
  quiz: { label: "Quiz Short", quiz: true, text: "A vertical quiz: the question is read with its 3-4 answers and a picture (a real map, an icon or an emoji), a 3 s countdown ticks, then the right answer turns green with a fun fact. Ends on “how many did you get? Tell me in the comments”. DeepSeek writes it, Claude checks every answer. No music. About $0.01 a video." },
  // Mix (video/Mix.jsx): Claude decides scene by scene between real footage, a drawing, or a drawing over a dimmed real picture
  mix: { label: "Mix: animation + real footage", mix: true, text: "About half the scenes are real stock clips and photos (Pexels, Pixabay, Wikimedia Commons), the others are Claude's drawings, some laid over a dimmed real picture. The same captions and colours throughout. Pick the look of the drawn parts below." },
  glow: { label: "Glow", text: "White glowing pictograms on black. The camera slides from scene to scene." },
  minimal: { label: "Minimal", text: "Thin white lines on pure black, one short phrase per scene in spaced capitals, rings and soft fades." },
  whiteboard: { label: "Whiteboard", text: "Drawn in marker on a white board, with hand-written titles." },
  kinetic: { label: "Kinetic text", text: "The narration itself, huge, a few words at a time, on colour blocks." },
  blueprint: { label: "Blueprint", text: "White lines on a blue engineering grid, in a technical face." },
  chalkboard: { label: "Chalkboard", text: "Chalk on a green school board, hand-written and underlined." },
  neon: { label: "Neon", text: "Pink and cyan neon tubes glowing on deep purple." },
  comic: { label: "Comic", text: "Thick black lines on yellow halftone, comic-book lettering and panels." },
  terminal: { label: "Terminal", text: "Green code on black, titles typed in with a cursor, scanlines." },
  vintage: { label: "Vintage", text: "Brown ink on old paper, classic serif titles, framed labels." },
  clean: { label: "Clean", text: "Black on white, one blue accent: calm and minimal." },
  sunset: { label: "Sunset", text: "Soft white lines on a purple-to-orange sky." },
  badges: { label: "Flat badges", text: "Each icon on a bright colour disc, navy labels." },
  notes: { label: "Sticky notes", text: "Hand-drawn on a cork board, labels on yellow sticky notes." },
  stick: { label: "Stickman", text: "Moving stick figures in black ink on white paper: they wave, point, think and walk." },
  stickcolor: { label: "Stickman colour", text: "Bold stick figures in bright colours on warm yellow, labels in speech bubbles." },
  stickdoodle: { label: "Stickman notebook", text: "Blue-pen stick figures and doodles on lined notebook paper." },
};
for (const k of Object.keys(ANIM_LOOKS)) ANIM_LOOKS[k].img = `anim/${k}.jpg`;
// a Short stays under 3 minutes; a YouTube video past 3 minutes is written chapter by chapter
const ANIM_LENGTHS = {
  "9:16": [["short45", "About 45 s", 0.75], ["short60", "About 1 min", 1], ["short120", "About 2 min", 2]],
  "16:9": [["short60", "About 1 min", 1], ["long3", "About 3 min", 3], ["long5", "About 5 min", 5], ["long8", "About 8 min", 8], ["long10", "About 10 min", 10]],
};
const ANIM_FORMATS = [["9:16", "Short · 9:16"], ["16:9", "YouTube · 16:9"]];
const animUi = { look: "glow", model: "claude-opus-5-5", length: "short45", aspect: "9:16", mixLook: "glow" };
// the looks a Mix can draw its scenes with (video/layout.js MIX_LOOKS): the sliding ones, not kinetic text nor the Story films
const MIX_DRAW_LOOKS = Object.entries(ANIM_LOOKS).filter(([k, l]) => !l.story && !l.mix && k !== "kinetic");
// past 3 minutes each chapter re-reads the rules and the outline: measured about 1.45 times the per-minute price (Opus, 5 min: $0.47)
// Story stick: Claude writes the whole film (most of the price is the code it writes), measured on test films
const STORY_LENGTHS = { "9:16": [["short30", "About 30 s", 0.5], ["short45", "About 45 s", 0.75], ["short60", "About 1 min", 1]], "16:9": [["short45", "About 45 s", 0.75], ["short60", "About 1 min", 1], ["long5", "Episode · about 5 min", 5], ["long8", "Episode · about 8 min", 8], ["long14", "Episode · about 14 min", 14]] };
const STORY_MODELS = { "claude-opus-5-5": { base: 0.05, perMinute: 0.45 }, "claude-fable-5-2": { base: 0.1, perMinute: 0.9 }, "claude-sonnet-5-5": { base: 0.025, perMinute: 0.23 } };
const storyCost = (model, length) => {
  const m = STORY_MODELS[model] || STORY_MODELS["claude-opus-5-5"], minutes = [...STORY_LENGTHS["9:16"], ...STORY_LENGTHS["16:9"]].find(([k]) => k === length)?.[2] || 0.75;
  return m.base + m.perMinute * minutes;
};
const animCost = (model, length) => {
  const m = EXPLAINER_MODELS[model] || EXPLAINER_MODELS["claude-opus-5-5"], minutes = Object.values(ANIM_LENGTHS).flat().find(([k]) => k === length)?.[2] || 0.75;
  return m.base + m.perMinute * minutes * (minutes > 3 ? 1.45 : 1);
};

VIEWS.animation = async () => {
  const field = (id, label, el, hint) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el, hint || null);
  const f = {};
  f.subject = h("input", { id: "a-subject", class: "field", dir: "auto", placeholder: "e.g. What if you never had to sleep?" });
  f.idea = h("select", { id: "a-idea", class: "field" });
  f.channel = h("select", { id: "a-channel", class: "field", required: true }, h("option", { value: "", text: "Choose a network" }),
    state.channels.map((c) => h("option", { value: c.id, selected: state.channel === c.id, text: c.title })));
  f.language = h("select", { id: "a-language", class: "field" }, h("option", { value: "", text: "Network language" }), LANGS.filter(([v]) => VOICES[v]).map(([v, t]) => h("option", { value: v, text: t })));
  f.aspect = h("select", { id: "a-aspect", class: "field" }, ANIM_FORMATS.map(([v, t]) => h("option", { value: v, selected: animUi.aspect === v, text: t })));
  f.length = h("select", { id: "a-length", class: "field" });
  const fillLengths = (pick) => {
    // an Illustrated documentary: 10 to 25 minutes, 16:9 only
    if (ANIM_LOOKS[animUi.look]?.illustrated) {
      f.aspect.value = "16:9";
      const docs = [["doc10", "About 10 min"], ["doc14", "About 14 min"], ["doc20", "About 20 min"], ["doc25", "About 25 min"]];
      const keepDoc = docs.some(([v]) => v === pick) ? pick : "doc14";
      f.length.replaceChildren(...docs.map(([v, t]) => h("option", { value: v, selected: v === keepDoc, text: t })));
      return;
    }
    // a Quiz Short: how many questions (3 keeps it under a minute)
    if (ANIM_LOOKS[animUi.look]?.quiz) {
      f.aspect.value = "9:16";
      const qs = [["q3", "3 questions (~50 s)"], ["q4", "4 questions (~65 s)"], ["q5", "5 questions (~80 s)"]];
      f.length.replaceChildren(...qs.map(([v, t]) => h("option", { value: v, selected: v === (qs.some(([x]) => x === pick) ? pick : "q3"), text: t })));
      return;
    }
    // a Mix is planned in one call: 3 minutes at most
    const list = ((ANIM_LOOKS[animUi.look]?.story ? STORY_LENGTHS : ANIM_LENGTHS)[f.aspect.value] || ANIM_LENGTHS["9:16"])
      .filter(([v]) => !ANIM_LOOKS[animUi.look]?.mix || !["long5", "long8", "long10"].includes(v));
    const keep = list.some(([v]) => v === pick) ? pick : list[f.aspect.value === "16:9" ? 1 : 0][0];
    f.length.replaceChildren(...list.map(([v, t]) => h("option", { value: v, selected: v === keep, text: t })));
  };
  fillLengths(animUi.length);
  const formatNote = h("p", { class: "muted small", style: "margin:0" });
  const showFormat = () => {
    animUi.aspect = f.aspect.value;
    formatNote.textContent = f.aspect.value === "16:9" ? "A normal YouTube video, never a Short. Past 3 minutes, Claude writes it chapter by chapter." : "A vertical Short for YouTube, TikTok and Reels: under 3 minutes.";
  };
  // a YouTube video is usually the long one, a Short the short one
  f.aspect.addEventListener("change", () => { fillLengths(f.aspect.value === "16:9" ? "long3" : "short45"); showFormat(); showCost(); });
  f.model = h("select", { id: "a-model", class: "field" }, Object.entries(EXPLAINER_MODELS).map(([v, m]) => h("option", { value: v, selected: animUi.model === v, text: m.label })));
  // Story films: who codes the film. OpenCode (open-source coding agent) + DeepSeek writes, checks and fixes its own film, without Claude
  f.writer = h("select", { id: "a-writer", class: "field" }, [["opencode", "OpenCode + DeepSeek (default)"], ["antigravity", "Antigravity (Gemini)"], ["claude", "Claude"]]
    .map(([v, t]) => h("option", { value: v, selected: (animUi.writer || "opencode") === v, text: t })));
  f.writer.addEventListener("change", () => { animUi.writer = f.writer.value; });
  f.voice = h("select", { id: "a-voice", class: "field" });
  // Illustrated: the two cost levers
  f.share = h("select", { id: "a-share", class: "field" }, [["0.85", "85% paintings (richest)"], ["0.75", "75% paintings"], ["0.6", "60% paintings"], ["0.5", "50% paintings"], ["0.4", "40% paintings (cheapest)"]]
    .map(([v, t]) => h("option", { value: v, selected: v === (animUi.share || "0.75"), text: t })));
  f.rhythm = h("select", { id: "a-rhythm", class: "field" }, [["normal", "A new picture every 12-18 s"], ["slow", "Every 18-24 s (fewer pictures, cheaper)"]]
    .map(([v, t]) => h("option", { value: v, selected: v === (animUi.rhythm || "normal"), text: t })));
  f.music = h("input", { type: "checkbox", checked: true });
  f.next = h("input", { type: "checkbox" });
  const langNow = () => f.language.value || channelById(f.channel.value)?.video_style?.language || channelById(f.channel.value)?.language || "en";
  const fillVoices = () => f.voice.replaceChildren(h("option", { value: "", text: "Chosen for you" }), ...(VOICES[String(langNow()).toLowerCase()] || VOICES.en).map(([v, t]) => h("option", { value: v, text: t })));
  const cost = h("p", { class: "muted small", style: "margin:0", "aria-live": "polite" });
  const showCost = () => {
    animUi.model = f.model.value; animUi.length = f.length.value;
    const docMin = { doc10: 10, doc14: 14, doc20: 20, doc25: 25 }[f.length.value];
    if (ANIM_LOOKS[animUi.look]?.quiz) { cost.textContent = "About $0.01: DeepSeek writes the questions, Claude checks the answers. The pictures, the voice and the render cost nothing."; return; }
    if (ANIM_LOOKS[animUi.look]?.illustrated) {
      // pictures: 12 in the first minute, then one every ~15 s (normal) or ~21 s (slow); a share of them painted at $0.02, plus the plan
      const m = docMin || 14, pictures = 12 + (m - 1) * 60 / (f.rhythm.value === "slow" ? 15 : 10);
      const paints = Math.round(pictures * Number(f.share.value)) + 1;
      cost.textContent = `About $${(paints * 0.02 + 0.02 * m + 0.05).toFixed(2)}: ~${Math.round(pictures)} pictures, ~${paints} of them painted ($0.02 each, with the thumbnail), and Claude's plan. Maps, icons, the narration, the voice and the render cost almost nothing.`;
      return;
    }
    cost.textContent = ANIM_LOOKS[animUi.look]?.story ? `About $${storyCost(f.model.value, f.length.value).toFixed(2)} for Claude's story and film code. The voice and the render cost nothing.`
      : `About $${animCost(f.model.value, f.length.value).toFixed(2)} for Claude's plan. The voice and the render cost nothing.`;
  };
  f.language.addEventListener("change", fillVoices); f.channel.addEventListener("change", fillVoices);
  [f.model, f.length].forEach((el) => el.addEventListener("change", showCost));
  [f.share, f.rhythm].forEach((el) => el.addEventListener("change", () => { animUi.share = f.share.value; animUi.rhythm = f.rhythm.value; showCost(); }));
  fillVoices(); showCost(); showFormat();

  // a Mix: the look of its drawn scenes
  f.mixLook = h("select", { id: "a-mix-look", class: "field" }, MIX_DRAW_LOOKS.map(([k, l]) => h("option", { value: k, selected: animUi.mixLook === k, text: l.label })));
  f.mixLook.addEventListener("change", () => { animUi.mixLook = f.mixLook.value; });
  const docWrap = h("div", { class: "form-grid", hidden: !ANIM_LOOKS[animUi.look]?.illustrated },
    field("a-share", "Painted scenes", f.share, h("p", { class: "muted small", style: "margin:0", text: "The paintings are the cost. The other scenes are maps and icon scenes (free) and a few real photos. The first minute stays mostly painted." })),
    field("a-rhythm", "Picture rhythm after the first minute", f.rhythm, h("p", { class: "muted small", style: "margin:0", text: "The first minute always changes picture every ~5 s." })));
  const mixWrap = h("div", { class: "form-grid", hidden: !ANIM_LOOKS[animUi.look]?.mix }, field("a-mix-look", "Look of the drawn scenes", f.mixLook,
    h("p", { class: "muted small", style: "margin:0", text: "The real scenes get a light tint of it, and the captions and name cards take its accent colour." })));

  // the styles, as small cards with a frame of each; the one picked says what it looks like
  const looks = h("div", { class: "anim-looks", role: "radiogroup", "aria-label": "Style" });
  const lookNote = h("p", { class: "muted small anim-look-note", "aria-live": "polite" });
  const paintLooks = () => {
    if (!ANIM_LOOKS[animUi.look]) animUi.look = "glow";
    looks.replaceChildren(...Object.entries(ANIM_LOOKS).map(([k, l]) => h("button", { type: "button", class: "anim-look", role: "radio", "aria-checked": String(animUi.look === k),
      title: l.text, onclick: () => {
        const kind = (x) => (x?.quiz ? "quiz" : x?.illustrated ? "illustrated" : x?.story ? "story" : x?.mix ? "mix" : "drawn");
        const was = kind(ANIM_LOOKS[animUi.look]);
        animUi.look = k; paintLooks();
        mixWrap.hidden = !l.mix; docWrap.hidden = !l.illustrated;
        // a story or a Mix has no music by default; switching kinds refreshes the lengths and the price
        if (was !== kind(l)) { fillLengths(l.quiz ? "q3" : l.illustrated ? "doc14" : l.story ? "short45" : f.aspect.value === "16:9" ? "long3" : "short45"); f.music.checked = !l.story && !l.mix && !l.illustrated && !l.quiz; showCost(); }
      } },
      h("img", { src: l.img, alt: "", loading: "lazy", width: 120, height: 213 }),
      h("span", { class: "anim-look-name", text: l.label }))));
    lookNote.replaceChildren(h("strong", { text: `${ANIM_LOOKS[animUi.look].label}: ` }), ANIM_LOOKS[animUi.look].text);
  };
  paintLooks();

  const error = h("p", { class: "small idea-error", role: "alert" });
  const go = h("button", { class: "btn primary", type: "submit", text: "Create animation" });
  const form = h("form", { class: "card anim-form", onsubmit: async (e) => {
    e.preventDefault();
    error.textContent = "";
    const picked = ideas.find((i) => i.id === f.idea.value);
    const title = f.subject.value.trim();
    if (!picked && !title) { error.textContent = "Type a subject, or pick one of your ideas."; f.subject.focus(); return; }
    if (!f.channel.value) { error.textContent = "Choose a network first."; f.channel.focus(); return; }
    go.disabled = true; go.textContent = "Starting…";
    try {
      const id = picked ? picked.id : (await q(sb.from("ideas").insert({ title, channel_id: f.channel.value, sources: [{ type: "manual" }] }).select().single())).id;
      const isMix = !!ANIM_LOOKS[animUi.look]?.mix;
      const isDoc = !!ANIM_LOOKS[animUi.look]?.illustrated;
      const isQuiz = !!ANIM_LOOKS[animUi.look]?.quiz;
      if (isQuiz) {
        await aiCall({ action: "start", idea_id: id, channel_id: f.channel.value, options: { video_style: "quiz", look: "glow", aspect: "9:16", language: f.language.value || null,
          questions: Number(String(f.length.value).slice(1)) || 3, voice: f.voice.value || null, music: false, keep_script: false, publish: f.next.checked ? "next" : "ask" } }, "explainer");
        toast("Making your quiz"); f.subject.value = ""; f.idea.value = ""; await reload(); go.disabled = false; go.textContent = "Create animation"; return;
      }
      await aiCall({ action: "start", idea_id: id, channel_id: f.channel.value, options: {
        look: isMix ? f.mixLook.value : isDoc ? "glow" : animUi.look, ai_model: f.model.value, aspect: isDoc ? "16:9" : f.aspect.value, language: f.language.value || null, length: f.length.value, voice: f.voice.value || null,
        music: isDoc ? false : f.music.checked, keep_script: false, publish: f.next.checked ? "next" : "ask", ...(ANIM_LOOKS[animUi.look]?.story ? { writer: f.writer.value } : {}), ...(isMix ? { video_style: "mix" } : isDoc ? { video_style: "illustrated", paint_share: Number(f.share.value), rhythm: f.rhythm.value } : {}) } }, ANIM_LOOKS[animUi.look]?.story ? "story" : "explainer");
      toast("Making your animation");
      f.subject.value = ""; f.idea.value = "";
      await reload();
    } catch (err) { error.textContent = err.message; }
    go.disabled = false; go.textContent = "Create animation";
  } },
    h("div", { class: "card-head" }, h("h2", { text: "New animation" })),
    h("div", { class: "eyebrow", text: `Style · ${Object.keys(ANIM_LOOKS).length} looks (the first 4 are Story: Claude draws a whole film, Talking maps included; then Mix, with real footage)` }), looks, lookNote, mixWrap, docWrap,
    h("div", { class: "form-grid anim-subject" }, field("a-subject", "Subject", f.subject), field("a-idea", "Or one of your ideas", f.idea)),
    h("div", { class: "form-grid" }, field("a-channel", "Network", f.channel), field("a-language", "Language", f.language), field("a-aspect", "Format", f.aspect, formatNote), field("a-length", "Length", f.length)),
    h("div", { class: "form-grid" }, field("a-model", "AI that writes and draws it", f.model, cost), field("a-voice", "Voice", f.voice)),
    h("div", { class: "form-grid" }, field("a-writer", "Story films: film writer", f.writer, h("p", { class: "muted small", style: "margin:0", text: "OpenCode (open-source coding agent) with DeepSeek writes the film, checks it against our quality bar and fixes it itself. Much cheaper than Claude, which stays available here." }))),
    h("div", { class: "gen-checks" },
      h("label", { class: "row ed-check" }, f.music, " Background music that fits the subject"),
      h("label", { class: "row ed-check" }, f.next, " Schedule it in the next free slot if every check passes")),
    h("p", { class: "muted small", style: "margin:0", text: "No sound effects. It takes a few minutes, and you can leave this page." }),
    error, h("div", { class: "row gen-actions" }, go));

  // the animations made so far
  const list = h("div", { class: "idea-list", "aria-live": "off" });
  let ideas = [], runs = [], costs = new Map();
  const sheets = new Map();  // contact sheet path -> signed link (render/autovideo.mjs makes one per drawn film)
  const load = async () => {
    let iq = sb.from("ideas").select("id,title,video_title,channel_id,stage,created_at").not("stage", "in", "(archived,published)").order("created_at", { ascending: false }).limit(200);
    if (state.channel !== "all") iq = iq.or(`channel_id.eq.${state.channel},channel_id.is.null`);
    const [rows, all] = await Promise.all([q(iq), q(sb.from("video_runs").select("*, ideas(title, video_title)").order("created_at", { ascending: false }).limit(200))]);
    ideas = rows;
    runs = all.filter((r) => ["explainer", "story", "mix", "illustrated", "quiz"].includes(r.options?.video_style) && (state.channel === "all" || r.channel_id === state.channel)).slice(0, 40);
    costs = await runCosts(runs);
    const missing = runs.map((r) => r.contact_sheet).filter((p) => p && !sheets.has(p));
    if (missing.length) {
      const { data } = await sb.storage.from("renders").createSignedUrls(missing, 6 * 3600);
      for (const d of data || []) if (d.signedUrl) sheets.set(d.path, d.signedUrl);
    }
  };
  const reload = async () => { await load(); paint(); };
  const stopRun = async (r) => { try { await aiCall({ action: "auto_stop", idea_id: r.idea_id, run_id: r.id }); await reload(); } catch (e) { toast(e.message); } };
  const again = async (r) => {
    try { await aiCall({ action: "start", idea_id: r.idea_id, channel_id: r.channel_id, options: { ...r.options, keep_script: true } }, r.options?.video_style === "story" ? "story" : "explainer"); toast("Making it again"); await reload(); } catch (e) { toast(e.message); }
  };
  const row = (r) => {
    const look = r.options?.video_style === "mix" ? { label: `Mix · ${(ANIM_LOOKS[r.options?.look] || ANIM_LOOKS.glow).label}`, img: ANIM_LOOKS.mix.img } : ANIM_LOOKS[r.options?.look] || ANIM_LOOKS.glow;
    const plan = (r.steps || []).find((x) => x.key === "script" && x.status === "done")?.detail;
    const lamp = isActiveRun(r) ? ["Working", "cue"] : r.status === "ready" ? ["Ready", "ready"] : r.status === "review" ? ["Ready, to check", "cue"] : r.status === "failed" ? ["Stopped", "alert"] : ["Cancelled", "idle"];
    const acts = isActiveRun(r) ? [h("button", { class: "btn small ghost", type: "button", text: "Stop", onclick: () => stopRun(r) })]
      : ["ready", "review"].includes(r.status) && r.project_id ? [h("a", { class: "btn small primary", href: `#/edit/${r.project_id}?tab=publish`, text: "Review video" })]
        : [h("button", { class: "btn small", type: "button", text: "Try again", onclick: () => again(r) })];
    return h("article", { class: "idea anim-run", "data-state": r.status },
      h("img", { class: "anim-thumb", src: look.img, alt: "", width: 54, height: 96 }),
      h("div", { class: "idea-main" },
        h("a", { class: "title", dir: "auto", href: `#/studio/${r.idea_id}`, text: runTitle(r) }),
        h("div", { class: "idea-meta muted small" }, h("span", { text: look.label }), h("span", { text: r.options?.aspect === "16:9" ? "YouTube video 16:9" : "Short 9:16" }), h("span", { text: channelById(r.channel_id)?.title || "" }),
          plan ? h("span", { text: plan }) : null,
          costs.has(r.id) ? h("span", { title: "What the AI calls of this video cost. Voice and rendering are free.", text: `${isActiveRun(r) ? "AI so far" : "AI cost"} ${usd(costs.get(r.id))}` }) : null,
          h("span", { text: ago(r.created_at) })),
        isActiveRun(r) ? runProgress(r) : null,
        sheets.get(r.contact_sheet) ? h("a", { class: "anim-sheet", href: sheets.get(r.contact_sheet), target: "_blank", rel: "noopener", title: "Open the six frames in full size" },
          h("img", { src: sheets.get(r.contact_sheet), alt: `Six frames of "${runTitle(r)}"`, loading: "lazy" })) : null,
        r.status === "failed" ? h("p", { class: "small idea-error", role: "alert", text: r.error || "It stopped before the end." }) : null,
        ["ready", "review"].includes(r.status) ? ideaNotes({ id: r.idea_id, ai: {} }, r) : null),
      h("div", { class: "idea-side" }, h("span", { class: "idea-lamp small", "data-lamp": lamp[1], text: lamp[0] }), h("div", { class: "idea-acts" }, acts)));
  };
  function paint() {
    const keep = f.idea.value;
    f.idea.replaceChildren(h("option", { value: "", text: "None: use the subject typed here" }),
      ...ideas.map((i) => h("option", { value: i.id, selected: i.id === keep, text: `${i.video_title || i.title}${channelById(i.channel_id) ? ` · ${channelById(i.channel_id).title}` : ""}` })));
    list.replaceChildren(...(runs.length ? runs.map(row) : [empty("No animation yet. Pick a style and a subject above.")]));
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (runs.some(isActiveRun)) state.timer = setInterval(() => reload().catch(() => {}), 6000);
  }
  f.idea.addEventListener("change", () => {
    const i = ideas.find((x) => x.id === f.idea.value);
    if (i?.channel_id && !f.channel.value) { f.channel.value = i.channel_id; fillVoices(); }
  });

  await load();
  paint();
  return [pageHead("Animation", "Claude writes the voice-over and draws every scene; a Mix also uses real stock footage and photos. No sound effects."),
    form, h("section", { class: "anim-list", "aria-label": "Your animations" }, h("h2", { text: "Your animations" }), list)];
};

// ==================================================================
// Recipes: a recipe article of our own blog becomes a Short made from its own photos, with stock clips and drawings where the
// photos don't reach (supabase/functions/recipe; the plan: explainer "plan" with style "mix" on ai.recipe). No music.
// ==================================================================
async function recipeCall(body) {
  const { data, error } = await sb.functions.invoke("recipe", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}
const RECIPE_LOOKS = [["clean", "Clean"], ["sunset", "Sunset"], ["notes", "Sticky notes"], ["glow", "Glow"], ["minimal", "Minimal"], ["vintage", "Vintage"]];

VIEWS.recipes = async () => {
  const field = (id, label, el, hint) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el, hint ? h("p", { class: "muted small", style: "margin:4px 0 0", text: hint }) : null);
  const url = h("input", { id: "r-url", class: "field", type: "url", required: true, placeholder: "https://airfryer-rezepte.blog/…", autocomplete: "off" });
  const channel = h("select", { id: "r-channel", class: "field", required: true }, h("option", { value: "", text: "Choose a network" }),
    ...state.channels.map((c) => h("option", { value: c.id, selected: state.channel === c.id, text: c.title })));
  const status = h("p", { class: "muted small", role: "status", style: "margin:0", hidden: true });
  const readBtn = h("button", { class: "btn primary", type: "submit", text: "Read the article" });
  const picked = h("div", { "aria-live": "polite" });
  const form = h("form", { class: "card", onsubmit: async (e) => {
    e.preventDefault();
    if (!url.value.trim()) return toast("Paste the article's link");
    readBtn.disabled = true; status.hidden = false; status.textContent = "Reading the article and copying its photos… (10–30 s)";
    try {
      const out = await recipeCall({ action: "parse", url: url.value.trim(), channel_id: channel.value || null });
      status.hidden = true;
      picked.replaceChildren(article(out));
      picked.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) { status.textContent = err.message; toast(err.message); }
    readBtn.disabled = false;
  } },
    h("h2", { text: "New recipe video" }),
    field("r-url", "Article link", url, "Only articles of your own blogs: the video uses their photos."),
    field("r-channel", "Network", channel),
    h("div", { class: "row" }, readBtn, h("span", { class: "muted small", text: "Nothing is made yet: you'll see the photos first." })),
    status);

  // the article read: its photos (all kept unless unticked) and the choices
  function article(out) {
    const r = out.recipe;
    const boxes = r.images.map((im, i) => {
      const box = h("input", { type: "checkbox", checked: true, "aria-label": `Use photo ${i + 1}: ${im.alt || im.heading || ""}` });
      const tile = h("label", { class: "recipe-photo", title: im.alt || "" },
        out.previews[i] ? h("img", { src: out.previews[i], alt: im.alt || `Photo ${i + 1}`, loading: "lazy" }) : h("div", { class: "muted small", text: "No preview" }),
        h("span", { class: "recipe-photo-cap" }, box, h("span", { text: `${i + 1}. ${im.heading || im.alt || ""}` })));
      return { box, tile };
    });
    const length = h("select", { id: "r-length", class: "field" }, h("option", { value: "short45", text: "Short, about 45 s" }), h("option", { value: "short60", text: "Short, about 60 s" }));
    const look = h("select", { id: "r-look", class: "field" }, ...RECIPE_LOOKS.map(([v, l]) => h("option", { value: v, text: l })));
    const publish = h("select", { id: "r-publish", class: "field" }, h("option", { value: "ask", text: "Review first" }), h("option", { value: "next", text: "Schedule in the next free slot" }));
    const angle = h("input", { id: "r-angle", class: "field", placeholder: "Optional, e.g. only the 5 fastest ones, for busy parents" });
    const make = h("button", { class: "btn primary", type: "button", text: "Make the video", onclick: async () => {
      if (!channel.value) { channel.focus(); return toast("Pick the network first"); }
      const keep = boxes.map((b, i) => (b.box.checked ? i : -1)).filter((i) => i >= 0);
      if (keep.length < 2) return toast("Keep at least 2 photos");
      make.disabled = true; make.textContent = "Starting…";
      try {
        await recipeCall({ action: "start", idea_id: out.idea_id, channel_id: channel.value, images: keep,
          options: { length: length.value, look: look.value, publish: publish.value, angle: angle.value.trim() || null } });
        toast("Making the video: about 5–8 minutes");
        picked.replaceChildren();
        url.value = "";
        await reload();
      } catch (err) { toast(err.message); make.disabled = false; make.textContent = "Make the video"; }
    } });
    return h("section", { class: "card" },
      h("div", { class: "card-head" }, h("h2", { dir: "auto", text: r.title }), h("a", { class: "muted small", href: r.url, target: "_blank", rel: "noopener", text: r.site })),
      h("p", { class: "muted small", text: `${r.images.length} photos found. Untick the ones the video shouldn't use. Claude writes the voice-over from the article, puts each photo where it fits, and fills any gap with a stock clip or a drawing.` }),
      h("div", { class: "recipe-photos" }, boxes.map((b) => b.tile)),
      h("div", { class: "recipe-opts" }, field("r-length", "Length", length), field("r-look", "Drawings' style", look), field("r-publish", "When it's ready", publish)),
      field("r-angle", "Angle", angle),
      h("div", { class: "row" }, make, h("span", { class: "muted small", text: "No music. The description links to the article." })));
  }

  // the recipe videos made so far
  const list = h("div", { class: "idea-list" });
  let runs = [], costs = new Map();
  const load = async () => {
    const all = await q(sb.from("video_runs").select("*, ideas(title, video_title)").eq("options->>recipe", "true").order("created_at", { ascending: false }).limit(40));
    runs = all.filter((r) => state.channel === "all" || r.channel_id === state.channel);
    costs = await runCosts(runs);
  };
  const reload = async () => { await load(); paint(); };
  const row = (r) => {
    const lamp = isActiveRun(r) ? ["Working", "cue"] : r.status === "ready" ? ["Ready", "ready"] : r.status === "review" ? ["Ready, to check", "cue"] : r.status === "failed" ? ["Stopped", "alert"] : ["Cancelled", "idle"];
    const acts = ["ready", "review"].includes(r.status) && r.project_id ? [h("a", { class: "btn small primary", href: `#/edit/${r.project_id}?tab=publish`, text: "Review video" })] : [];
    return h("article", { class: "idea", "data-state": r.status },
      h("div", { class: "idea-main" },
        h("a", { class: "title", dir: "auto", href: `#/studio/${r.idea_id}`, text: runTitle(r) }),
        h("div", { class: "idea-meta muted small" }, h("span", { text: channelById(r.channel_id)?.title || "" }), h("span", { text: r.options?.length === "short60" ? "60 s" : "45 s" }),
          h("span", { text: r.options?.publish === "next" ? "Scheduled when ready" : "Review first" }),
          costs.has(r.id) ? h("span", { title: "What the AI calls cost (Claude plan, clip choice and checks). Voice and rendering are free.", text: `${isActiveRun(r) ? "AI so far" : "AI cost"} ${usd(costs.get(r.id))}` }) : null,
          h("span", { text: ago(r.created_at) })),
        isActiveRun(r) ? runProgress(r) : null,
        r.status === "failed" ? h("p", { class: "small idea-error", role: "alert", text: r.error || "It stopped before the end." }) : null),
      h("div", { class: "idea-side" }, h("span", { class: "idea-lamp small", "data-lamp": lamp[1], text: lamp[0] }), h("div", { class: "idea-acts" }, acts)));
  };
  function paint() {
    list.replaceChildren(...(runs.length ? runs.map(row) : [empty("No recipe video yet. Paste an article above.")]));
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (runs.some(isActiveRun)) state.timer = setInterval(() => reload().catch(() => {}), 6000);
  }
  await load();
  paint();
  return [pageHead("Recipes", "Paste a recipe article of your blog: the video is made from its own photos, with the steps, times and temperatures it gives."),
    form, picked, h("section", { class: "anim-list", "aria-label": "Your recipe videos" }, h("h2", { text: "Your recipe videos" }), list)];
};

// ==================================================================
// Pinterest & sites: our WordPress sites, each with its Pinterest board (through Blotato) and its network (voice, language).
// Every day one published article per site gets its recipe video, put in the article and pinned (supabase/functions/sites,
// render/site.mjs). The WordPress application password goes to Vault, never into a table.
// ==================================================================
async function sitesCall(body) {
  const { data, error } = await sb.functions.invoke("sites", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}
const ARTICLE_STATUS = { new: ["short", "No video yet"], making: ["warn", "Making the video"], review: ["warn", "Waiting for you"], embedding: ["warn", "Sending"],
  done: ["ok", "On the site and Pinterest"], failed: ["crit", "Stopped"], skipped: ["short", "Skipped"] };
const SITE_VIDEO_STYLE = { voice: "de-DE-AmalaNeural-Female", aspect: "9:16", language: "de", voice_rate: 1.05, editor: { sfx: { volume: 0.5, enabled: false }, hook: { text: "", enabled: true },
  music: { mood: "none", start: 0, volume: 0, track_id: null }, captions: { size: 100, color: "#FFFFFF", words: 2, enabled: true, position: "bottom", highlight: "#F97316", uppercase: true },
  progress: { color: "#F97316", enabled: true } } };
const pinUi = { accounts: null, accountsError: null, open: {}, list: {}, pick: {} };

const favicon = (url) => { try { return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`; } catch { return ""; } };
const domainOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const ARTICLE_SHORT = { new: ["idle", "No video"], making: ["cue", "Making"], review: ["cue", "Waiting for you"], embedding: ["cue", "Sending"], done: ["ready", "Published"], failed: ["alert", "Stopped"], skipped: ["idle", "Skipped"] };
const SITE_FILTERS = [["all", "All"], ["new", "No video"], ["done", "Published"], ["failed", "Stopped"]];

/** The places a site's videos go, each on or off: Pinterest, TikTok, YouTube, the article. */
function siteDestinations(x, net) {
  return [
    { k: "pin", label: "Pinterest", on: !!(x.pin && x.pinterest_board_id), detail: x.pinterest_board_name || "pick a board", ready: !!x.pinterest_board_id },
    { k: "tiktok", label: "TikTok", on: !!x.tiktok_account_id, detail: x.tiktok_account_name ? `@${x.tiktok_account_name}` : "not linked", ready: !!x.tiktok_account_id },
    { k: "youtube", label: "YouTube", on: false, detail: net?.connected && net?.youtube_channel_id ? net.title : "no channel", ready: !!(net?.connected && net?.youtube_channel_id) },
    { k: "embed", label: "Article", on: !!(x.embed && x.wp_ok), detail: x.wp_ok ? "WordPress connected" : "no WordPress login", ready: !!x.wp_ok },
  ];
}

function addSiteDialog() {
  const field = (id, label, el) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el);
  const nm = h("input", { id: "s-name", class: "field", placeholder: "Airfryer Rezepte", required: true });
  const url = h("input", { id: "s-url", class: "field", type: "url", placeholder: "https://airfryer-rezepte.blog", required: true });
  const net = h("select", { id: "s-net", class: "field" }, h("option", { value: "", text: "A new German network for it" }), ...state.channels.map((c) => h("option", { value: c.id, text: c.title })));
  const msg = h("p", { class: "small idea-error", role: "alert", hidden: true });
  const submit = h("button", { class: "btn primary", type: "submit", text: "Add the site" });
  const dialog = h("dialog", { class: "gen-dialog", "aria-labelledby": "s-title" }, h("form", { class: "gen-form", onsubmit: async (e) => {
    e.preventDefault();
    let base;
    try { base = new URL(url.value.trim()).origin; } catch { msg.textContent = "Paste the site's address (https://…)"; msg.hidden = false; return; }
    if (!base.startsWith("https://")) { msg.textContent = "Only https sites"; msg.hidden = false; return; }
    submit.disabled = true; submit.textContent = "Adding…";
    try {
      let channelId = net.value;
      if (!channelId) {
        const [c] = await q(sb.from("channels").insert({ title: nm.value.trim(), language: "de", markets: ["DE", "AT", "CH"], video_style: SITE_VIDEO_STYLE }).select("id"));
        channelId = c.id;
        await loadShared().catch(() => {});
      }
      const [site] = await q(sb.from("sites").insert({ name: nm.value.trim(), base_url: base, channel_id: channelId }).select("id"));
      await sitesCall({ action: "sync", site_id: site.id }).catch((err) => toast(err.message));
      dialog.close();
      go(`#/pinterest/${site.id}?tab=settings`);
    } catch (err) { msg.textContent = err.message; msg.hidden = false; submit.disabled = false; submit.textContent = "Add the site"; }
  } },
    h("h2", { id: "s-title", text: "Add a site" }),
    h("p", { class: "muted small", style: "margin:0", text: "Its published articles are read at once. Then link its Pinterest board, and optionally its WordPress login and TikTok." }),
    h("div", { class: "form-grid" }, field("s-name", "Name", nm), field("s-url", "Address", url)),
    field("s-net", "Network (voice and language of its videos)", net),
    msg, h("div", { class: "row gen-actions" }, h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: () => dialog.close() }), submit)));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

VIEWS.pinterest = async (route) => {
  const sites = await q(sb.from("sites").select("*").order("name"));
  const site = route?.id ? sites.find((x) => x.id === route.id) : null;
  if (route?.id && !site) return [pageHead("Pinterest & sites"), empty("This site isn't here any more.", h("a", { class: "btn", href: "#/pinterest", text: "All sites" }))];
  return site ? sitePage(site, route) : sitesOverview(sites);
};

async function loadPinAccounts() {
  if (pinUi.accounts || pinUi.accountsError) return;
  try { pinUi.accounts = (await sitesCall({ action: "pinterest_accounts" })).accounts || []; } catch (e) { pinUi.accountsError = e.message; }
  pinUi.tiktoks = ((await sitesCall({ action: "blotato_all" }).catch(() => ({ accounts: [] }))).accounts || []).filter((a) => a.platform === "tiktok");
}

async function sitesOverview(sites) {
  const ids = sites.map((x) => x.id);
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const today = new Date().toISOString().slice(0, 10);
  const counts = ids.length ? await q(sb.from("site_articles").select("site_id,status,title,pinned_at,updated_at").in("site_id", ids).limit(20000)) : [];
  const by = (id) => counts.filter((a) => a.site_id === id);
  const pinsWeek = counts.filter((a) => a.pinned_at && a.pinned_at >= weekAgo).length;
  const doneWeek = counts.filter((a) => a.status === "done" && a.updated_at >= weekAgo).length;
  const noVideo = counts.filter((a) => a.status === "new").length;
  const live = sites.filter((x) => x.daily && x.pinterest_board_id).length;
  const kpi = (label, value, foot) => h("div", { class: "kpi" }, h("div", { class: "label", text: label }), h("div", { class: "value", text: value }), h("div", { class: "foot" }, h("span", { class: "muted small", text: foot })));

  const card = (x) => {
    const mine = by(x.id);
    const total = mine.length || x.articles_count || 0;
    const withVideo = mine.filter((a) => a.status === "done").length;
    const busy = mine.filter((a) => ["making", "embedding"].includes(a.status));
    const stopped = mine.filter((a) => ["failed", "review"].includes(a.status)).length;
    const todays = mine.filter((a) => a.updated_at?.slice(0, 10) === today && a.status !== "new").sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0];
    const net = state.channels.find((c) => c.id === x.channel_id);
    const pct = total ? Math.round((withVideo / total) * 100) : 0;
    const ready = x.pinterest_board_id || !x.pin;
    return h("a", { class: "site-card", href: `#/pinterest/${x.id}` },
      h("div", { class: "site-top" },
        h("img", { class: "site-fav", src: favicon(x.base_url), alt: "", width: 32, height: 32, loading: "lazy" }),
        h("div", { class: "site-name" }, h("strong", { text: x.name }), h("span", { class: "muted small", text: domainOf(x.base_url) })),
        h("span", { class: "idea-lamp small", "data-lamp": x.daily && ready ? "ready" : x.daily ? "cue" : "idle", text: x.daily ? (ready ? "Daily" : "Setup needed") : "Paused" })),
      h("div", { class: "dest-row" }, siteDestinations(x, net).filter((d) => d.k !== "youtube" || d.ready).map((d) =>
        h("span", { class: "dest", "data-on": String(d.k === "youtube" ? d.ready : d.on), title: d.detail, text: d.label }))),
      h("div", { class: "cover" },
        h("div", { class: "cover-bar", role: "img", "aria-label": `${pct}% of the articles have a video` }, h("span", { style: `width:${pct}%` })),
        h("div", { class: "cover-legend small" }, h("span", { text: `${fmt(withVideo)} of ${fmt(total)} articles with a video` }), h("span", { class: "muted", text: `${pct}%` }))),
      h("div", { class: "site-foot small" },
        busy.length ? h("span", { class: "dot-cue", text: `Making: ${busy[0].title}` })
          : todays ? h("span", { class: todays.status === "done" ? "dot-ready" : todays.status === "failed" ? "dot-alert" : "dot-cue", text: `Today: ${todays.title}` })
            : h("span", { class: "muted", text: x.daily ? "Next video at the morning run" : "Daily videos paused" }),
        stopped ? h("span", { class: "dot-alert", text: `${stopped} stopped` }) : null));
  };

  await loadPinAccounts();
  const nAcc = (pinUi.accounts || []).length;
  return [pageHead("Pinterest & sites", "One recipe video a day for each site: made from the article's photos, pinned with its link, and posted where you choose.",
      h("button", { class: "btn ghost", type: "button", title: pinUi.accountsError || "", text: pinUi.accountsError ? "Blotato: error" : `${nAcc} Pinterest account${nAcc === 1 ? "" : "s"}`,
        onclick: () => { pinUi.accounts = null; pinUi.accountsError = null; render(); } }),
      h("button", { class: "btn primary", type: "button", text: "Add a site", onclick: addSiteDialog })),
    h("div", { class: "kpis kpis-4" },
      kpi("Sites live", `${live} / ${sites.length}`, "daily video on and a board picked"),
      kpi("Videos this week", fmt(doneWeek), "made and sent"),
      kpi("Pins this week", fmt(pinsWeek), "with the article's link"),
      kpi("Articles without video", fmt(noVideo), "the daily run takes the newest first")),
    sites.length ? h("div", { class: "site-grid" }, sites.map(card)) : empty("No site yet.", h("button", { class: "btn primary", type: "button", text: "Add a site", onclick: addSiteDialog }))];
}

async function sitePage(x, route) {
  const tab = ["articles", "activity", "settings"].includes(route.params.get("tab")) ? route.params.get("tab") : "articles";
  const [rows, hasPw] = await Promise.all([
    q(sb.from("site_articles").select("id,title,url,status,published_at,video_url,pin_url,pinned_at,tiktok_url,tiktok_at,error,updated_at").eq("site_id", x.id).order("published_at", { ascending: false, nullsFirst: false }).limit(3000)),
    sb.rpc("site_has_wp_password", { p_site: x.id }).then((r) => r.data === true),
  ]);
  if (tab === "settings") await loadPinAccounts();
  const net = state.channels.find((c) => c.id === x.channel_id);
  const dests = siteDestinations(x, net);
  const stat = (label, value, tone) => h("div", { class: "mini-stat", "data-tone": tone || "" }, h("span", { class: "muted small", text: label }), h("strong", { text: value }));
  const n = (st) => rows.filter((a) => (Array.isArray(st) ? st.includes(a.status) : a.status === st)).length;
  const setTab = (t) => go(`#/pinterest/${x.id}?tab=${t}`);
  const act = (label, fn, cls = "btn small") => h("button", { class: cls, type: "button", text: label, onclick: async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { await fn(); } catch (err) { toast(err.message); } finally { b.disabled = false; }
  } });

  const head = h("section", { class: "site-hero card" },
    h("div", { class: "site-top" },
      h("img", { class: "site-fav lg", src: favicon(x.base_url), alt: "", width: 44, height: 44 }),
      h("div", { class: "site-name" }, h("h1", { class: "site-h1", text: x.name }), h("a", { class: "muted small", href: x.base_url, target: "_blank", rel: "noopener", text: domainOf(x.base_url) })),
      h("div", { class: "row" },
        act(x.daily ? "Pause daily videos" : "Start daily videos", async () => { await q(sb.from("sites").update({ daily: !x.daily }).eq("id", x.id)); toast(x.daily ? "Daily videos paused" : "One video a day from tomorrow morning"); render(); }, "btn small ghost"),
        act("Make the next one now", async () => {
          const next = rows.find((a) => a.status === "new");
          if (!next) return toast("Every article already has its video");
          await sitesCall({ action: "make", article_id: next.id }); toast(`Making: ${next.title}`); render();
        }, "btn small primary"))),
    h("div", { class: "dest-row" }, dests.map((d) => h("span", { class: "dest lg", "data-on": String(d.k === "youtube" ? d.ready : d.on) },
      h("strong", { text: d.label }), h("span", { class: "small", text: d.k === "youtube" && d.ready ? `${d.detail} · when you choose it` : d.detail })))),
    h("div", { class: "mini-stats" },
      stat("Articles", fmt(rows.length)), stat("Published with video", fmt(n("done")), "ready"),
      stat("Being made", fmt(n(["making", "embedding"])), n(["making", "embedding"]) ? "cue" : ""), stat("Stopped", fmt(n(["failed", "review"])), n(["failed", "review"]) ? "alert" : "")));

  const tabs = h("div", { class: "tabs", role: "tablist" }, [["articles", "Articles"], ["activity", "Activity"], ["settings", "Settings"]].map(([k, l]) =>
    h("button", { type: "button", role: "tab", "aria-selected": String(tab === k), text: l, onclick: () => setTab(k) })));

  let body;
  if (tab === "articles") body = articlesTab(x, rows, dests);
  else if (tab === "activity") {
    const recent = rows.filter((a) => a.status !== "new").sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).slice(0, 60);
    body = h("section", { class: "card" }, recent.length ? h("div", { class: "art-table" }, recent.map((a) => articleRow(a, null, act))) : empty("No video yet for this site."));
  } else body = siteSettings(x, hasPw, act);

  if (state.timer) { clearInterval(state.timer); state.timer = null; }
  if (rows.some((a) => ["making", "embedding"].includes(a.status))) state.timer = setInterval(() => { if (location.hash.startsWith(`#/pinterest/${x.id}`) && !document.querySelector(".art-bar[data-open='true']")) render(); }, 20000);
  return [h("a", { class: "back-link small", href: "#/pinterest", text: "← All sites" }), head, tabs, body];
}

/** One article in a list: its title and date, its status, links to what went out. */
function articleRow(a, box, act) {
  const [lamp, label] = ARTICLE_SHORT[a.status] || ["idle", a.status];
  const out = [a.video_url ? ["Video", a.video_url] : null, a.pin_url ? ["Pin", a.pin_url] : null, a.tiktok_url ? ["TikTok", a.tiktok_url] : null].filter(Boolean);
  return h("div", { class: "art-row", role: "row", "data-selected": box?.checked ? "true" : "false" },
    box ? h("div", { class: "art-cell art-check", role: "cell" }, box) : null,
    h("div", { class: "art-cell art-title", role: "cell" },
      h("a", { href: a.url, target: "_blank", rel: "noopener", dir: "auto", text: a.title }),
      a.error && a.status !== "done" ? h("span", { class: "small idea-error", text: a.error }) : null),
    h("div", { class: "art-cell art-date muted small", role: "cell", text: a.published_at ? new Date(a.published_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—" }),
    h("div", { class: "art-cell art-status", role: "cell" }, h("span", { class: "idea-lamp small", "data-lamp": lamp, text: label })),
    h("div", { class: "art-cell art-out small", role: "cell" }, out.length ? out.flatMap(([l, u], i) => [i ? h("span", { class: "muted", text: "·" }) : null, h("a", { href: u, target: "_blank", rel: "noopener", text: l })]).filter(Boolean)
      : ["failed", "review"].includes(a.status) && act ? act("Make again", async () => { await sitesCall({ action: "make", article_id: a.id }); toast("Making it again"); render(); }, "btn small ghost") : h("span", { class: "muted", text: "—" })));
}

function articlesTab(x, rows, dests) {
  const ui = (pinUi.pick ||= {})[x.id] ||= { q: "", filter: "all", sel: new Set(), dest: null, model: x.ai_model === "claude-opus-5-5" ? "claude-opus-5-5" : "claude-sonnet-5-5" };
  ui.dest ||= Object.fromEntries(dests.map((d) => [d.k, d.k === "youtube" ? false : d.on]));
  const busy = (r) => ["making", "embedding"].includes(r.status);
  const search = h("input", { class: "field", type: "search", placeholder: `Search ${fmt(rows.length)} articles`, value: ui.q, "aria-label": "Search the articles" });
  const seg = h("div", { class: "seg", role: "group", "aria-label": "Show" });
  const table = h("div", { class: "art-table", role: "table", "aria-label": "Articles" });
  const bar = h("div", { class: "art-bar", "data-open": "false", role: "region", "aria-label": "Make videos for the selected articles" });
  const shown = () => rows.filter((r) => (!ui.q || r.title.toLowerCase().includes(ui.q.toLowerCase()))
    && (ui.filter === "all" || (ui.filter === "new" ? r.status === "new" : ui.filter === "done" ? r.status === "done" : ["failed", "review"].includes(r.status))));
  const paintSeg = () => seg.replaceChildren(...SITE_FILTERS.map(([v, l]) => {
    const c = v === "all" ? rows.length : rows.filter((r) => (v === "new" ? r.status === "new" : v === "done" ? r.status === "done" : ["failed", "review"].includes(r.status))).length;
    return h("button", { type: "button", "aria-pressed": String(ui.filter === v), onclick: () => { ui.filter = v; paintSeg(); paintTable(); } }, `${l} `, h("span", { class: "muted", text: fmt(c) }));
  }));
  const paintTable = () => {
    const list = shown();
    const visible = list.slice(0, 250);
    const all = h("input", { type: "checkbox", "aria-label": "Select the first 10 shown", checked: visible.filter((r) => !busy(r)).slice(0, 10).every((r) => ui.sel.has(r.id)) && ui.sel.size > 0,
      onchange: (e) => { ui.sel.clear(); if (e.target.checked) for (const r of visible.filter((r) => !busy(r)).slice(0, 10)) ui.sel.add(r.id); paintTable(); paintBar(); } });
    table.replaceChildren(
      h("div", { class: "art-row art-headrow", role: "row" },
        h("div", { class: "art-cell art-check", role: "columnheader" }, all), h("div", { class: "art-cell art-title", role: "columnheader", text: "Article" }),
        h("div", { class: "art-cell art-date", role: "columnheader", text: "Published" }), h("div", { class: "art-cell art-status", role: "columnheader", text: "Status" }),
        h("div", { class: "art-cell art-out", role: "columnheader", text: "Out" })),
      ...visible.map((r) => {
        const box = h("input", { type: "checkbox", checked: ui.sel.has(r.id), disabled: busy(r), "aria-label": `Select ${r.title}`,
          onchange: (e) => {
            if (e.target.checked) { if (ui.sel.size >= 10) { e.target.checked = false; return toast("10 articles at a time"); } ui.sel.add(r.id); } else ui.sel.delete(r.id);
            e.target.closest(".art-row").dataset.selected = String(e.target.checked); paintBar();
          } });
        return articleRow(r, box, null);
      }),
      ...(list.length > 250 ? [h("p", { class: "muted small art-more", text: `${fmt(list.length - 250)} more: search to find them.` })] : []),
      ...(list.length ? [] : [h("div", { class: "art-empty muted", text: "No article matches." })]));
  };
  const paintBar = () => {
    const nSel = ui.sel.size;
    bar.dataset.open = String(nSel > 0);
    const chip = (d) => h("button", { type: "button", class: "dest-toggle", "aria-pressed": String(!!ui.dest[d.k] && d.ready), disabled: !d.ready, title: d.ready ? d.detail : `Not available: ${d.detail}`,
      onclick: () => { ui.dest[d.k] = !ui.dest[d.k]; paintBar(); } }, h("strong", { text: d.label }), h("span", { class: "small", text: d.ready ? d.detail : "not set up" }));
    const model = h("div", { class: "seg", role: "group", "aria-label": "Claude model" }, [["claude-sonnet-5-5", "Sonnet ~$0.05"], ["claude-opus-5-5", "Opus ~$0.15"]].map(([v, l]) =>
      h("button", { type: "button", "aria-pressed": String(ui.model === v), text: l, onclick: () => { ui.model = v; paintBar(); } })));
    const targets = Object.fromEntries(dests.map((d) => [d.k, !!ui.dest[d.k] && d.ready]));
    const any = Object.values(targets).some(Boolean);
    const go = h("button", { class: "btn primary", type: "button", disabled: !any, text: `Make ${nSel} video${nSel === 1 ? "" : "s"}`, onclick: async () => {
      go.disabled = true; go.textContent = "Starting…";
      try {
        const out = await sitesCall({ action: "make_many", article_ids: [...ui.sel], targets, ai_model: ui.model });
        const bad = (out.results || []).filter((r) => r.error);
        toast(bad.length ? `${(out.results || []).length - bad.length} started, ${bad.length} not: ${bad[0].error}` : `${(out.results || []).length} video${(out.results || []).length === 1 ? "" : "s"} on the way (about 10 minutes each)`);
        ui.sel.clear(); render();
      } catch (err) { toast(err.message); go.disabled = false; go.textContent = `Make ${nSel} videos`; }
    } });
    bar.replaceChildren(
      h("div", { class: "art-bar-head" }, h("strong", { text: `${nSel} selected` }), h("button", { class: "btn small ghost", type: "button", text: "Clear", onclick: () => { ui.sel.clear(); paintTable(); paintBar(); } })),
      h("div", { class: "art-bar-dests" }, h("span", { class: "muted small", text: "Send to" }), dests.map(chip)),
      h("div", { class: "art-bar-go" }, model, h("span", { class: "muted small", text: `≈ $${(nSel * (ui.model === "claude-opus-5-5" ? 0.15 : 0.05)).toFixed(2)}` }), go));
  };
  search.addEventListener("input", () => { ui.q = search.value; paintTable(); });
  paintSeg(); paintTable(); paintBar();
  return h("section", { class: "card art-card" }, h("div", { class: "art-toolbar" }, search, seg), table, bar);
}

function siteSettings(x, hasPw, act) {
  const accounts = pinUi.accounts || [];
  const tiktoks = pinUi.tiktoks || [];
  const field = (id, label, el, hint) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el, hint ? h("p", { class: "muted small", style: "margin:4px 0 0", text: hint }) : null);
  const acc = h("select", { id: "st-acc", class: "field" }, h("option", { value: "", text: "Choose the account" }), ...accounts.map((a) => h("option", { value: a.id, selected: a.id === x.pinterest_account_id, text: a.name })));
  const board = h("select", { id: "st-board", class: "field" });
  const fillBoards = () => { const a = accounts.find((y) => y.id === acc.value);
    board.replaceChildren(h("option", { value: "", text: a ? "Choose the board" : "Choose the account first" }), ...(a?.boards || []).map((b) => h("option", { value: b.id, selected: b.id === x.pinterest_board_id, text: b.name }))); };
  fillBoards(); acc.addEventListener("change", fillBoards);
  const user = h("input", { id: "st-user", class: "field", value: x.wp_user || "", placeholder: "WordPress user name", autocomplete: "off" });
  const pass = h("input", { id: "st-pass", class: "field", type: "password", placeholder: hasPw ? "•••• saved (type to replace)" : "Application password", autocomplete: "new-password" });
  const tt = h("select", { id: "st-tt", class: "field" }, h("option", { value: "", text: "No TikTok" }), ...tiktoks.map((a) => h("option", { value: a.id, selected: a.id === x.tiktok_account_id, text: `@${a.name}` })));
  const cta = h("input", { id: "st-cta", class: "field", value: x.tiktok_cta || "", placeholder: "📘 Das Rezeptbuch: Link in der Bio" });
  const netSel = h("select", { id: "st-net", class: "field" }, ...state.channels.map((c) => h("option", { value: c.id, selected: c.id === x.channel_id, text: c.title })));
  const model = h("select", { id: "st-model", class: "field" }, h("option", { value: "claude-sonnet-5-5", text: "Sonnet: about $0.05 a video" }), h("option", { value: "claude-opus-5-5", text: "Opus: best, about $0.15 a video" }));
  model.value = x.ai_model === "claude-opus-5-5" ? "claude-opus-5-5" : "claude-sonnet-5-5";
  const sw = (label, checked, hint) => { const el = h("input", { type: "checkbox", role: "switch", checked }); return [el, h("label", { class: "switch-row" }, el, h("span", null, h("strong", { text: label }), h("span", { class: "muted small", text: hint })))]; };
  const [daily, dailyRow] = sw("One video a day", x.daily, "Every morning, the newest article without a video.");
  const [pin, pinRow] = sw("Pin it on Pinterest", x.pin, "With the article's link, on the board above.");
  const [embed, embedRow] = sw("Put it in the article", x.embed, "Needs the WordPress login. Never two videos in one article.");
  const save = async () => {
    const a = accounts.find((y) => y.id === acc.value), b = a?.boards.find((y) => y.id === board.value);
    await q(sb.from("sites").update({ wp_user: user.value.trim() || null, channel_id: netSel.value || null, ai_model: model.value, daily: daily.checked, embed: embed.checked, pin: pin.checked,
      ...(accounts.length ? { pinterest_account_id: a?.id || null, pinterest_account_name: a?.name || null, pinterest_board_id: b?.id || null, pinterest_board_name: b?.name || null } : {}),
      tiktok_account_id: tt.value || null, tiktok_account_name: tiktoks.find((y) => y.id === tt.value)?.name || null, tiktok_cta: cta.value.trim() || null }).eq("id", x.id));
    if (pass.value) { const { error } = await sb.rpc("site_set_wp_password", { p_site: x.id, p_password: pass.value }); if (error) throw new Error(error.message); }
  };
  const group = (title, hint, ...kids) => h("div", { class: "set-group" }, h("div", { class: "set-head" }, h("h3", { text: title }), hint ? h("p", { class: "muted small", text: hint }) : null), h("div", { class: "set-body" }, ...kids));
  return h("section", { class: "card set-card" },
    group("Pinterest", pinUi.accountsError ? `Blotato: ${pinUi.accountsError}` : "The Blotato account and the board the pins go to.", h("div", { class: "form-grid" }, field("st-acc", "Account", acc), field("st-board", "Board", board))),
    group("WordPress", x.wp_ok ? "Connected: the videos can go into the articles." : "Optional: without it the videos are pinned and posted, not put in the articles.",
      h("div", { class: "form-grid" }, field("st-user", "User", user), field("st-pass", "Application password", pass, "WordPress → Users → Profile → Application Passwords. Stored encrypted (Vault)."))),
    group("TikTok", "Optional: the site's videos also go to this account, with your call to action at the end of the caption.",
      h("div", { class: "form-grid" }, field("st-tt", "Account", tt), field("st-cta", "Call to action", cta))),
    group("Videos", "The voice and language come from the network.", h("div", { class: "form-grid" }, field("st-net", "Network", netSel), field("st-model", "Claude for the plan", model))),
    group("Automation", null, dailyRow, pinRow, embedRow),
    h("div", { class: "row set-actions" },
      act("Save", async () => { await save(); toast("Saved"); render(); }, "btn primary"),
      act("Test WordPress", async () => { await save(); const out = await sitesCall({ action: "test", site_id: x.id }); toast(out.ok ? `Connected as ${out.name}` : out.error); render(); }),
      act("Read the articles again", async () => { const out = await sitesCall({ action: "sync", site_id: x.id }); toast(`${out.articles} articles`); render(); }, "btn ghost")));
}

// ==================================================================
// Brain: one per network plus a general one (All networks). You talk to it; it reads the app, remembers, adds ideas,
// and proposes videos you approve (supabase/functions/brain, supabase/migrations/0030_brain.sql).
// ==================================================================
const BRAIN_PROVIDERS = [["deepseek", "DeepSeek"], ["anthropic", "Claude"], ["openai", "OpenAI"]];
const MEMORY_KINDS = { rule: "Rule", preference: "Preference", fact: "Fact", lesson: "Lesson", profile: "Profile", event: "Event" };
const brainUi = { mem: "all", models: {} };
const TOOL_NAMES = { network_overview: "read the stats", top_videos: "read the top videos", list_ideas: "read the ideas", recent_videos: "read the videos",
  calendar: "read the calendar", ai_costs: "read the costs", trending_now: "read the trends", search_memory: "searched its memory", remember: "remembered",
  create_ideas: "added ideas", propose_video: "proposed a video" };

/** A little Markdown, built as DOM (never as HTML): paragraphs, lists, **bold**. */
function mdLite(text) {
  const inline = (s) => String(s).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part) => (/^\*\*[^*]+\*\*$/.test(part) ? h("strong", { text: part.slice(2, -2) }) : document.createTextNode(part)));
  const out = [];
  let list = null;
  for (const line of String(text || "").split("\n")) {
    const item = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (item) { if (!list) { list = h(/^\s*\d/.test(line) ? "ol" : "ul", {}); out.push(list); } list.append(h("li", {}, inline(item[1]))); continue; }
    list = null;
    if (line.trim()) out.push(h("p", {}, inline(line.replace(/^#+\s*/, ""))));
  }
  return out;
}

VIEWS.brain = async () => {
  const channelId = state.channel !== "all" ? state.channel : null;
  const findBrain = async () => (await q(channelId ? sb.from("brains").select("*").eq("channel_id", channelId) : sb.from("brains").select("*").is("channel_id", null)))[0];
  // made the first time it's opened (the app also makes one for each network it logs an event for)
  let brain = await findBrain();
  if (!brain) { try { brain = await q(sb.from("brains").insert({ channel_id: channelId }).select().single()); } catch { brain = await findBrain(); } }
  const [keys, msgsDesc, mems, acts] = await Promise.all([
    q(sb.rpc("ai_key_status")).catch(() => []),
    q(sb.from("brain_messages").select("*").eq("brain_id", brain.id).order("created_at", { ascending: false }).limit(60)),
    q(sb.from("brain_memory").select("*").eq("brain_id", brain.id).order("created_at", { ascending: false }).limit(300)),
    q(sb.from("brain_actions").select("*").eq("brain_id", brain.id).order("created_at", { ascending: false }).limit(80)),
  ]);
  const msgs = [...msgsDesc].reverse();
  brain.provider ||= "deepseek";
  const net = channelById(channelId);
  const hasKey = keys.some((k) => k.provider === brain.provider);
  const provLabel = Object.fromEntries(BRAIN_PROVIDERS)[brain.provider];

  // ---- the conversation ----
  const thread = h("div", { class: "brain-thread", "aria-live": "polite" });
  const actionCard = (a) => {
    const done = { done: ["Started", "ok"], rejected: ["Declined", "short"], failed: ["Failed", "crit"] }[a.status];
    return h("div", { class: "brain-action" },
      h("div", { class: "small", style: "font-weight:600", text: "Proposed" }), h("div", { class: "small", dir: "auto", text: a.summary }),
      done ? h("div", { class: "row" }, h("span", { class: `pill ${done[1]}`, text: done[0] }), a.status === "failed" ? h("span", { class: "small idea-error", text: a.result?.error || "" }) : null,
        a.status === "done" ? h("a", { class: "small", href: a.args?.kind === "clips" ? "#/ideas" : "#/animation", text: "Follow it" }) : null)
        : h("div", { class: "row" },
          h("button", { class: "btn small primary", type: "button", text: "Yes, make it", onclick: (e) => decide(a, true, e.target) }),
          h("button", { class: "btn small ghost", type: "button", text: "No", onclick: (e) => decide(a, false, e.target) })));
  };
  const bubble = (m) => {
    const mine = m.role === "user";
    const meta = m.meta || {};
    const tools = [...new Set((meta.tools || []).map((t) => TOOL_NAMES[t.name] || t.name))];
    return h("div", { class: `brain-msg ${mine ? "me" : "it"}` },
      h("div", { class: "brain-text", dir: "auto" }, mine ? h("p", { text: m.content }) : mdLite(m.content)),
      !mine && (tools.length || meta.model) ? h("div", { class: "brain-meta muted small" },
        [tools.length ? `It ${tools.join(", ")}` : null, meta.model, meta.cost_usd != null ? `$${Number(meta.cost_usd).toFixed(3)}` : null].filter(Boolean).join(" · ")) : null,
      ...acts.filter((a) => a.message_id === m.id).map(actionCard));
  };
  const paintThread = () => {
    thread.replaceChildren(...(msgs.length ? msgs.map(bubble) : [h("div", { class: "brain-empty" },
      h("p", { class: "muted", text: channelId ? `This is ${net?.title}'s brain. It reads the network's numbers, ideas, videos and calendar, remembers what you tell it, adds ideas and proposes videos you approve.`
        : "This is the general brain: it sees every network. Each network also has its own brain: pick it in the bar above." }),
      h("div", { class: "row" }, (channelId ? ["Learn this network: read its numbers and top videos, then remember what matters", "How are we doing this month?", "Give me 5 ideas for this week", "What did the app do lately?"]
        : ["Which network is doing best this month?", "What did the app do lately?", "What did the AI cost this month?"]).map((t) => h("button", { class: "chip-tab", type: "button", text: t, onclick: () => send(t) }))))]));
    // after the page is on screen, so the height is known
    setTimeout(() => { thread.scrollTop = thread.scrollHeight; }, 0);
  };
  const input = h("textarea", { class: "field brain-input", rows: 2, dir: "auto", placeholder: hasKey ? "Ask, or give an order… (Enter to send)" : "Add an AI key first", disabled: !hasKey,
    onkeydown: (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } } });
  const sendBtn = h("button", { class: "btn primary", type: "submit", text: "Send", disabled: !hasKey });
  const error = h("p", { class: "small idea-error", role: "alert" });
  const send = async (text) => {
    text = String(text || "").trim();
    if (!text || sendBtn.disabled) return;
    error.textContent = "";
    msgs.push({ id: `tmp${Date.now()}`, role: "user", content: text }, { id: "thinking", role: "assistant", content: "Thinking…", meta: {} });
    input.value = ""; sendBtn.disabled = true; input.disabled = true; paintThread();
    try { await aiCall({ action: "chat", brain_id: brain.id, message: text }, "brain"); render(); }
    catch (err) { msgs.splice(-1, 1); paintThread(); error.textContent = err.message; sendBtn.disabled = false; input.disabled = false; input.value = text; }
  };
  const decide = async (a, approve, btn) => {
    btn.disabled = true;
    try { await aiCall({ action: "decide", action_id: a.id, approve }, "brain"); toast(approve ? "Started: follow it on the Animation or Ideas page" : "Declined"); render(); }
    catch (err) { toast(err.message); render(); }
  };
  const form = h("form", { class: "brain-form", onsubmit: (e) => { e.preventDefault(); send(input.value); } }, input, sendBtn);
  paintThread();

  // ---- its settings ----
  const prov = h("select", { id: "b-provider", class: "field" }, BRAIN_PROVIDERS.map(([v, t]) => h("option", { value: v, selected: brain.provider === v, text: `${t}${keys.some((k) => k.provider === v) ? "" : " (no key)"}` })));
  const model = h("select", { id: "b-model", class: "field" });
  const fillModels = async () => {
    const p = prov.value;
    model.replaceChildren(h("option", { value: brain.provider === p && brain.model ? brain.model : "", text: brain.provider === p && brain.model ? brain.model : "Default" }));
    if (!keys.some((k) => k.provider === p)) return;
    try {
      const out = brainUi.models[p] || (brainUi.models[p] = await aiCall({ action: "models", provider: p }, "brain"));
      const cur = brain.provider === p ? brain.model : null;
      model.replaceChildren(h("option", { value: "", text: `Default${out.default ? ` (${out.default})` : ""}` }), ...out.models.map((m) => h("option", { value: m, selected: m === cur, text: m })));
    } catch { /* keeps the current value */ }
  };
  prov.addEventListener("change", fillModels);
  fillModels();
  const rules = h("textarea", { id: "b-rules", class: "field", rows: 4, dir: "auto", placeholder: "Standing instructions, e.g. Always answer in French. Our audience is 18-30 in Morocco. Never more than 2 videos a day.", value: brain.instructions || "" });
  rules.value = brain.instructions || "";
  const settings = h("section", { class: "card brain-card" }, h("h2", { text: "Its settings" }),
    h("div", { class: "form-grid" }, h("div", { class: "field-wrap" }, h("label", { for: "b-provider", text: "AI" }), prov), h("div", { class: "field-wrap" }, h("label", { for: "b-model", text: "Model" }), model)),
    h("div", { class: "field-wrap" }, h("label", { for: "b-rules", text: "Standing instructions" }), rules),
    h("div", { class: "row" }, h("button", { class: "btn small primary", type: "button", text: "Save", onclick: async () => {
      await q(sb.from("brains").update({ provider: prov.value, model: model.value || null, instructions: rules.value.trim() }).eq("id", brain.id));
      toast("Saved"); render();
    } }), h("span", { class: "muted small", text: "It proposes, you decide. (More autonomy comes with the calendar.)" })));

  // ---- its memory ----
  const memList = h("div", { class: "brain-mem-list" });
  const memTabs = h("div", { class: "seg", role: "group", "aria-label": "Memory" });
  const paintMem = () => {
    memTabs.replaceChildren(...[["all", "All"], ["pinned", "Pinned"], ["notes", "Notes"], ["event", "Events"]].map(([k, t]) => h("button", { type: "button", "aria-pressed": String(brainUi.mem === k), text: t, onclick: () => { brainUi.mem = k; paintMem(); } })));
    const shown = mems.filter((m) => brainUi.mem === "all" || (brainUi.mem === "pinned" ? m.pinned : brainUi.mem === "event" ? m.kind === "event" : m.kind !== "event"));
    memList.replaceChildren(...(shown.length ? shown.slice(0, 120).map((m) => h("div", { class: "brain-mem" },
      h("div", { class: "row small", style: "gap:6px" }, h("span", { class: `pill ${m.kind === "rule" ? "warn" : "short"}`, text: MEMORY_KINDS[m.kind] || m.kind }), h("span", { class: "muted", text: ago(m.created_at) }),
        h("button", { class: "btn small ghost icon", type: "button", title: m.pinned ? "Unpin" : "Pin: always in view", "aria-label": m.pinned ? "Unpin" : "Pin", text: m.pinned ? "★" : "☆",
          onclick: async () => { await q(sb.from("brain_memory").update({ pinned: !m.pinned }).eq("id", m.id)); m.pinned = !m.pinned; paintMem(); } }),
        h("button", { class: "btn small ghost icon", type: "button", title: "Forget", "aria-label": "Forget", onclick: async () => {
          if (!confirm("Forget this?")) return; await q(sb.from("brain_memory").delete().eq("id", m.id)); mems.splice(mems.indexOf(m), 1); paintMem(); } }, icon("i-x"))),
      h("div", { class: "small", dir: "auto", text: m.content }))) : [h("p", { class: "muted small", text: "Nothing here yet." })]));
  };
  paintMem();
  const note = h("input", { class: "field", dir: "auto", placeholder: "Teach it something, e.g. Our best hours are 19h-21h", "aria-label": "New memory" });
  const noteKind = h("select", { class: "field", "aria-label": "Kind", style: "flex:0 0 auto" }, ["rule", "preference", "fact", "lesson"].map((k) => h("option", { value: k, text: MEMORY_KINDS[k] })));
  const memory = h("section", { class: "card brain-card" }, h("div", { class: "card-head" }, h("h2", { text: `Its memory · ${mems.length}` }), memTabs),
    h("form", { class: "row", onsubmit: async (e) => {
      e.preventDefault(); const t = note.value.trim(); if (!t) return;
      const row = await q(sb.from("brain_memory").insert({ brain_id: brain.id, kind: noteKind.value, content: t.slice(0, 600), source: "user", pinned: noteKind.value === "rule" }).select().single());
      mems.unshift(row); note.value = ""; paintMem();
    } }, note, noteKind, h("button", { class: "btn small", type: "submit", text: "Add" })),
    memList);

  return [
    pageHead("Brain", channelId ? `${net?.title}'s brain · ${provLabel}` : `General brain, for every network · ${provLabel}`),
    hasKey ? null : h("div", { class: "card brain-nokey", role: "status" }, h("strong", { text: `No ${provLabel} key yet.` }),
      h("span", { text: " Paste one in Settings, then come back. Or switch this brain to an AI you have a key for." }), h("a", { class: "btn small", href: "#/settings", text: "Go to AI keys" })),
    h("div", { class: "brain" },
      h("section", { class: "card brain-chat" }, thread, error, form),
      h("div", { class: "brain-side" }, settings, memory)),
  ];
};

// ==================================================================
// Costs: what the AI calls cost, per network, task and model (supabase/migrations/0029_ai_costs.sql sums ai_runs).
// ==================================================================
// $ per million tokens, from the providers' price pages (checked 10 Nov 2026). DeepSeek doubles on weekday peak hours
// (01:00-04:00 and 06:00-10:00 UTC). Cache discounts aren't logged, so the real bill can be a little lower.
const AI_PRICES = {
  "claude-opus-5-5": { provider: "Claude", in: 4, out: 20 },
  "claude-fable-5-2": { provider: "Claude", in: 8, out: 40 },
  "claude-sonnet-5-5": { provider: "Claude", in: 2, out: 10 },
  "deepseek-flash": { provider: "DeepSeek", in: 0.15, out: 0.6, peak: 2 },
  "deepseek-v4-pro": { provider: "DeepSeek", in: 0.66, out: 1.98, peak: 2 },
};
const priceFor = (model) => AI_PRICES[model] || (/^deepseek/.test(model) ? AI_PRICES["deepseek-flash"] : /^claude/.test(model) ? AI_PRICES["claude-opus-5-5"] : null);
const aiCost = (r) => { const p = priceFor(r.model); return p ? ((Number(r.prompt_tokens) * p.in + Number(r.completion_tokens) * p.out) / 1e6) * (r.peak && p.peak ? p.peak : 1) : 0; };
// DeepSeek's weekday peak hours (UTC), when its price doubles
const deepseekPeak = (iso) => { const d = new Date(iso); const hr = d.getUTCHours(), wd = d.getUTCDay(); return wd >= 1 && wd <= 5 && ((hr >= 1 && hr < 4) || (hr >= 6 && hr < 10)); };
/** What each video run's AI calls cost: the ai_runs of its idea while it ran (voices and rendering are free). Map run id -> $. */
async function runCosts(runs) {
  const list = runs.filter((r) => r.idea_id && r.created_at);
  if (!list.length) return new Map();
  const since = list.reduce((m, r) => (r.created_at < m ? r.created_at : m), list[0].created_at);
  const rows = await q(sb.from("ai_runs").select("idea_id,model,prompt_tokens,completion_tokens,created_at").in("idea_id", [...new Set(list.map((r) => r.idea_id))]).gte("created_at", since).limit(5000)).catch(() => []);
  const out = new Map();
  for (const r of list) {
    const from = Date.parse(r.created_at) - 5000, to = isActiveRun(r) ? Infinity : Date.parse(r.updated_at || r.created_at) + 120000;
    out.set(r.id, rows.filter((x) => x.idea_id === r.idea_id && Date.parse(x.created_at) >= from && Date.parse(x.created_at) <= to)
      .reduce((t, x) => t + aiCost({ ...x, peak: deepseekPeak(x.created_at) }), 0));
  }
  return out;
}
const usd = (v) => (!v ? "$0" : v >= 100 ? `$${Math.round(v)}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toFixed(v >= 0.1 ? 2 : 3)}`);
const AI_TASKS = {
  script: "Writing scripts", review: "Reviewing scripts", clips: "Choosing clips", clip_check: "Checking clips by eye", sounds: "Choosing sound effects",
  thumbnail: "Thumbnail text", brief: "Production brief", blueprint: "Outlier blueprints", hooks: "Other openings", translate: "Translations",
  trends: "Picking trends", trend_ideas: "Trends into ideas", brain: "Brain chat", explainer: "Animation plans", explainer_mix: "Mix plans", recipe: "Recipe plans", explainer_outline: "Animation outlines", explainer_chapter: "Animation chapters",
  clipper: "Clipper", clipper_memory: "Clipper", clipper_narrate: "Clipper", clipper_lines: "Clipper",
};
const COST_PERIODS = [["7", "7 days"], ["30", "30 days"], ["month", "This month"], ["90", "90 days"]];
const costsUi = { period: "30" };
const PROVIDER_COLORS = { Claude: "#D97757", DeepSeek: "#60A5FA" };

VIEWS.costs = async () => {
  const now = new Date();
  const since = costsUi.period === "month" ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)) : new Date(Date.now() - Number(costsUi.period) * 864e5);
  const [rows, runs, capRows] = await Promise.all([
    q(sb.rpc("ai_cost_rows", { p_since: since.toISOString() })),
    q(sb.from("video_runs").select("id,channel_id,status,created_at").gte("created_at", since.toISOString()).in("status", ["ready", "review"]).limit(1000)),
    q(sb.rpc("ai_runs_status")).catch(() => []),  // the AI safety cap (Settings), all networks together
  ]);
  const aiCap = capRows?.[0];
  const one = state.channel !== "all";
  const mine = rows.map((r) => ({ ...r, cost: aiCost(r), provider: priceFor(r.model)?.provider || "Other" })).filter((r) => !one || r.channel_id === state.channel);
  const videos = runs.filter((r) => !one || r.channel_id === state.channel).length;
  const sum = (list, f = (r) => r.cost) => list.reduce((t, r) => t + f(r), 0);
  const total = sum(mine), calls = sum(mine, (r) => Number(r.runs));
  const byProvider = (p) => sum(mine.filter((r) => r.provider === p));
  const shared = sum(mine.filter((r) => !r.channel_id));

  // one column a day (a week when it's 90 days), split by network (all) or by provider (one network)
  const days = [];
  for (let d = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), since.getUTCDate())); d <= now; d = new Date(d.getTime() + 864e5)) days.push(utcDay(d));
  const weekly = days.length > 45;
  const buckets = weekly ? days.filter((_, i) => i % 7 === 0) : days;
  const bucketOf = (day) => (weekly ? buckets.filter((b) => b <= day).pop() || buckets[0] : day);
  const parts = one
    ? Object.keys(PROVIDER_COLORS).map((p) => ({ name: p, color: PROVIDER_COLORS[p], match: (r) => r.provider === p }))
    : [...state.channels.map((c) => ({ name: c.title, color: netColor(c.id), match: (r) => r.channel_id === c.id })), { name: "Shared", color: "#71717A", match: (r) => !r.channel_id }];
  const cols = buckets.map((b) => ({ label: dayLabel(b), parts: parts.map((p) => ({ name: p.name, color: p.color, value: sum(mine.filter((r) => bucketOf(r.day) === b && p.match(r))) })) }));

  const group = (key) => {
    const m = new Map();
    for (const r of mine) {
      const k = key(r);
      const g = m.get(k) || { key: k, calls: 0, cost: 0, tin: 0, tout: 0, claude: 0, deepseek: 0 };
      g.calls += Number(r.runs); g.cost += r.cost; g.tin += Number(r.prompt_tokens); g.tout += Number(r.completion_tokens);
      if (r.provider === "Claude") g.claude += r.cost; else g.deepseek += r.cost;
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.cost - a.cost);
  };
  const share = (v) => h("div", { class: "cost-share", title: `${total ? Math.round((v / total) * 100) : 0}%` }, h("span", { style: `width:${total ? Math.max(2, (v / total) * 100) : 0}%` }));
  const tokens = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n));
  const table = (head, body, min = 560) => h("div", { class: "tablebox" }, h("table", { style: `min-width:${min}px` },
    h("thead", {}, h("tr", {}, head.map((t, i) => h("th", { class: i ? "num" : "", text: t })))), h("tbody", {}, body)));
  const k = (label, value, foot) => h("div", { class: "kpi" }, h("div", { class: "label", text: label }), h("div", { class: "value", text: value }), foot ? h("div", { class: "muted small", text: foot }) : null);
  const seg = h("div", { class: "seg", role: "group", "aria-label": "Period" }, COST_PERIODS.map(([v, t]) => h("button", { type: "button", "aria-pressed": String(costsUi.period === v), text: t,
    onclick: () => { costsUi.period = v; render(); } })));

  const nets = group((r) => r.channel_id || "");
  const tasks = group((r) => AI_TASKS[r.kind] || r.kind);
  const models = group((r) => r.model);
  return [
    pageHead("Costs", one ? `What the AI cost for ${channelById(state.channel)?.title}` : "What the AI cost, for every network", seg),
    h("section", { class: "kpis" },
      k("AI cost", usd(total), `${fmt(calls)} AI calls`),
      k("Claude", usd(byProvider("Claude")), "Animation plans"),
      k("DeepSeek", usd(byProvider("DeepSeek")), "Scripts, reviews, clips, trends"),
      k("Per finished video", videos ? usd((total - (one ? 0 : shared)) / videos) : "—", `${videos} video${videos === 1 ? "" : "s"} finished`),
      aiCap ? h("a", { class: "kpi kpi-link", href: "#/settings", "aria-label": `AI runs in the last 24 hours: ${aiCap.used} of ${aiCap.cap}. Change the cap in Settings.` },
        h("div", { class: "label", text: "AI runs, last 24 h" }), h("div", { class: "value", text: `${fmt(aiCap.used)} / ${fmt(aiCap.cap)}` }),
        bar(Math.min(100, (aiCap.used / aiCap.cap) * 100), aiCap.used >= aiCap.cap * 0.9 ? "#F87171" : null, true),
        h("div", { class: "muted small", text: aiCap.used >= aiCap.cap ? "Cap reached: new videos wait" : "Safety cap, all networks" })) : null),
    h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", { text: weekly ? "Cost per week" : "Cost per day" }),
      h("div", { class: "row small muted" }, parts.filter((p) => sum(mine.filter(p.match)) > 0).map((p) => h("span", { class: "row", style: "gap:6px" }, h("span", { class: "dot", style: `background:${p.color}` }), p.name)))),
      total ? stackedCols(cols, "AI cost over time", (v) => (v ? usd(v) : "$0"), 0.01) : empty("No AI calls in this period.")),
    one ? null : h("section", { class: "card" }, h("h2", { text: "By network" }),
      nets.length ? table(["Network", "AI calls", "Claude", "DeepSeek", "Total", "Share"], nets.map((g) => h("tr", {},
        h("td", {}, g.key ? h("span", { class: "row", style: "gap:7px" }, h("span", { class: "dot", style: `background:${netColor(g.key)}` }), channelById(g.key)?.title || "Removed network")
          : h("span", { title: "Calls that belong to no idea yet: picking trends, the Clipper", text: "Shared (trends, Clipper)" })),
        h("td", { class: "num mono", text: fmt(g.calls) }), h("td", { class: "num mono", text: usd(g.claude) }), h("td", { class: "num mono", text: usd(g.deepseek) }),
        h("td", { class: "num mono", text: usd(g.cost) }), h("td", { class: "num" }, share(g.cost))))) : empty("No AI calls in this period.")),
    h("section", { class: "card" }, h("h2", { text: "By task" }),
      tasks.length ? table(["Task", "AI calls", "Tokens", "Cost", "Share"], tasks.map((g) => h("tr", {}, h("td", { text: g.key }),
        h("td", { class: "num mono", text: fmt(g.calls) }), h("td", { class: "num mono", text: tokens(g.tin + g.tout) }), h("td", { class: "num mono", text: usd(g.cost) }), h("td", { class: "num" }, share(g.cost))))) : empty("Nothing yet.")),
    h("section", { class: "card" }, h("h2", { text: "By model" }),
      models.length ? table(["Model", "Price in / out (per M tokens)", "AI calls", "Tokens in", "Tokens out", "Cost"], models.map((g) => {
        const p = priceFor(g.key);
        return h("tr", {}, h("td", { class: "mono", text: g.key }), h("td", { class: "num mono", text: p ? `$${p.in} / $${p.out}${p.peak ? " (×2 at peak)" : ""}` : "unknown" }),
          h("td", { class: "num mono", text: fmt(g.calls) }), h("td", { class: "num mono", text: tokens(g.tin) }), h("td", { class: "num mono", text: tokens(g.tout) }), h("td", { class: "num mono", text: usd(g.cost) }));
      }), 680) : empty("Nothing yet.")),
    h("p", { class: "muted small", text: "Estimated from the tokens of every AI call and the providers' list prices (DeepSeek's weekday peak hours count double). Cache discounts aren't counted, so the real bill can be a little lower. The voice, the render, stock footage and music cost nothing." }),
  ];
};

// ==================================================================
// Studio: script -> render -> download (MoneyPrinterTurbo on GitHub Actions)
// ==================================================================
VIEWS.studio = async (route) => {
  if (route.id) return studioEditor(route.id);
  // every video belongs to a network: choose it first
  if (state.channel === "all") {
    return [pageHead("Studio", "Which network are you working on?"),
      state.channels.length ? h("section", { class: "grid-cards wide" }, state.channels.map((c) => h("button", { class: "ch-card net-pick", type: "button", onclick: () => setChannel(c.id) },
        h("div", { class: "row", style: "gap:12px;flex-wrap:nowrap" }, c.thumbnail_url ? h("img", { class: "avatar", src: c.thumbnail_url, alt: "" }) : h("span", { class: "avatar" }),
          h("div", { style: "min-width:0;text-align:left" }, h("div", { style: "font-weight:600", text: c.title }), h("div", { class: "muted small", text: `${state.niches.find((n) => n.id === c.niche_id)?.name || "No niche"} · ${(c.language || "—").toUpperCase()}` }))))))
        : empty("No networks yet.", h("a", { class: "btn primary", href: "#/channels", text: "Create a network" }))];
  }
  let iq = sb.from("ideas").select("*").in("stage", ["shortlisted", "assigned", "scripted", "produced", "scheduled"]).order("updated_at", { ascending: false });
  if (state.channel !== "all") iq = iq.eq("channel_id", state.channel);
  const [ideas, jobs] = await Promise.all([q(iq), q(sb.from("render_jobs").select("*").eq("channel_id", state.channel).order("created_at", { ascending: false }).limit(15))]);
  const newBtn = h("button", { class: "btn primary", type: "button", text: "+ New video", onclick: async () => {
    const idea = await q(sb.from("ideas").insert({ title: "Untitled video", stage: "assigned", channel_id: state.channel !== "all" ? state.channel : null, sources: [{ type: "manual" }] }).select().single());
    go(`#/studio/${idea.id}`);
  } });
  return [
    pageHead("Studio", "Write the script, pick the style, render the video.", newBtn),
    h("section", { class: "card" }, h("h2", { text: "Projects" }),
      ideas.length ? ideas.map((i) => h("a", { class: "listrow link", href: `#/studio/${i.id}` },
        h("span", { class: `pill ${i.stage === "produced" || i.stage === "scheduled" ? "ok" : i.script ? "info" : "warn"}`, text: i.stage === "produced" || i.stage === "scheduled" ? "Rendered" : i.script ? "Scripted" : "No script" }),
        h("div", { style: "flex:1 1 240px;min-width:0" }, h("div", { style: "font-weight:500", text: i.video_title || i.title }), h("div", { class: "muted small", text: channelById(i.channel_id)?.title || "No channel" })),
        h("span", { class: "muted small", text: ago(i.updated_at) })))
        : empty("No projects yet. Shortlist an idea or start a new video.")),
    h("section", { class: "card" }, h("h2", { text: "Recent renders" }), jobs.length ? jobs.map((j) => renderRow(j)) : empty("Nothing rendered yet.")),
  ];
};

function renderRow(j) {
  const cls = { done: "ok", failed: "crit", running: "info", dispatched: "info", queued: "warn" }[j.status];
  const label = { done: "Ready", failed: "Failed", running: "Rendering…", dispatched: "Starting…", queued: "Queued" }[j.status];
  const preview = h("div", {});
  const row = h("div", { class: "listrow", style: "align-items:flex-start" },
    h("span", { class: `pill ${cls}`, text: label }),
    h("div", { style: "flex:1 1 260px;min-width:0;display:flex;flex-direction:column;gap:6px" },
      h("div", { style: "font-weight:500", text: (j.params?.title || "Video") + ` · ${j.params?.aspect || "9:16"}` }),
      h("div", { class: "muted small", text: `${when(j.created_at)}${j.duration_s ? ` · ${Math.round(j.duration_s)} s` : ""}` }),
      j.error ? h("pre", { class: "err", text: j.error }) : null, preview),
    h("div", { class: "row" },
      j.status === "done" ? h("button", { class: "btn small", type: "button", text: "Preview", onclick: async (e) => {
        const button = e.currentTarget;
        const url = await videoLink(j);
        if (url) { preview.replaceChildren(h("video", { class: "player", src: url, controls: true, playsinline: true })); button.remove(); }
      } }) : null,
      j.status === "done" ? h("button", { class: "btn small primary", type: "button", text: "Download", onclick: async () => {
        const url = await videoLink(j, true);
        if (url) location.href = url;
      } }) : null,
      j.status === "done" && j.project_id ? h("a", { class: "btn small", href: `#/edit/${j.project_id}?tab=publish`, text: "Publish" }) : null,
      j.status === "failed" ? h("button", { class: "btn small", type: "button", text: "Retry", onclick: async () => {
        const { error } = await sb.functions.invoke("render", { body: { retry: j.id } }); toast(error ? "Retry failed" : "Render restarted"); render();
      } }) : null,
      j.run_url ? h("a", { class: "btn small ghost", href: j.run_url, target: "_blank", rel: "noopener", text: "Log" }) : null));
  return row;
}

/** A link to a final video: on the VDS ("vds:" paths, signed by the studio function) or in Supabase Storage. */
async function videoLink(j, download) {
  if (String(j.output_path).startsWith("vds:")) {
    const { data, error } = await sb.functions.invoke("studio", { body: { action: "video_link", job_id: j.id, download: !!download } });
    if (error || !data?.url) { toast(data?.error || "Couldn't open the video"); return null; }
    return data.url;
  }
  const { data } = await sb.storage.from("renders").createSignedUrl(j.output_path, 3600, download ? { download: `${(j.params?.title || "video").replace(/[^\w-]+/g, "_").slice(0, 60)}.mp4` } : undefined);
  return data?.signedUrl;
}

// Language, voice, speed and format on screen when an AI run re-renders the script page, so they survive it.
const studioPicks = new Map();
async function studioEditor(ideaId) {
  const idea = await q(sb.from("ideas").select("*").eq("id", ideaId).maybeSingle());
  if (!idea) return [empty("Project not found.", h("a", { class: "btn", href: "#/studio", text: "Back to Studio" }))];
  const [projects, jobs] = await Promise.all([
    q(sb.from("video_projects").select("*").eq("idea_id", ideaId).order("updated_at", { ascending: false }).limit(1)),
    q(sb.from("render_jobs").select("*").eq("idea_id", ideaId).is("project_id", null).order("created_at", { ascending: false }).limit(5)),
  ]);
  const project = projects[0] || null;
  const ch = channelById(idea.channel_id);
  const style = { language: ch?.language || "en", voice: "en-US-AndrewNeural-Male", voice_rate: 1.1, aspect: "9:16", ...(ch?.video_style || {}),
    // an AI script was written for a language and format: the page stays on them
    ...(idea.ai?.language ? { language: idea.ai.language } : {}), ...(idea.ai?.aspect ? { aspect: idea.ai.aspect } : {}),
    ...(project ? { language: project.language, voice: project.voice, voice_rate: Number(project.voice_rate), aspect: project.aspect } : {}),
    ...(studioPicks.get(ideaId) || {}) };

  const f = {};
  const field = (id, label, el, hint) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el, hint ? h("div", { class: "muted small", text: hint }) : null);
  f.title = h("input", { id: "s-title", class: "field", dir: "auto", value: project?.title || idea.video_title || idea.title });
  f.channel = h("select", { id: "s-channel", class: "field" }, h("option", { value: "", text: "No network" }), state.channels.map((c) => h("option", { value: c.id, selected: c.id === (idea.channel_id || (state.channel !== "all" ? state.channel : null)), text: c.title })));
  f.script = h("textarea", { id: "s-script", class: "field script", rows: "14", dir: "auto", value: idea.script || "",
    placeholder: "One line = one scene. First line = the hook.\nAdd footage words in brackets at the end of a line:\n\nWhat if Lamine Yamal signed for Real Madrid? [football stadium night, crowd cheering]\nThe Bernabéu explodes. [stadium fireworks]\n\nOr one block per scene (every line but VO is optional):\n\nTITLE: YAMAL TO MADRID?\nVO: What if Lamine Yamal signed for Real Madrid?\nFOOTAGE: image: Lamine Yamal | video: football stadium night\nCARD: Lamine Yamal | 19 goals | #A50044 #004D98" });
  const counter = h("div", { class: "muted small" });
  const updateCount = () => {
    // voice lines only: VO: lines and plain lines; TITLE / FOOTAGE / CARD lines are not spoken
    const voice = f.script.value.split("\n").map((l) => l.trim()).filter((l) => l && !/^(TITLE|FOOTAGE|CARD)\s*:/i.test(l))
      .map((l) => l.replace(/^(VO|VOICE)\s*:\s*/i, "").replace(/\[[^\]]*\]\s*$/, "")).filter((l) => l.trim());
    const w = voice.join(" ").trim().split(/\s+/).filter(Boolean).length;
    counter.textContent = `${voice.length} scene${voice.length === 1 ? "" : "s"} · ${w} words · about ${Math.round(w / 2.6)} s of voice`;
  };
  f.script.addEventListener("input", updateCount); updateCount();
  f.terms = h("input", { id: "s-terms", class: "field", value: (idea.search_terms || []).join(", "), placeholder: "e.g. football stadium, night city, car showroom" });
  f.language = h("select", { id: "s-lang", class: "field" }, LANGS.filter(([v]) => VOICES[v]).map(([v, t]) => h("option", { value: v, selected: v === style.language, text: t })));
  f.voice = h("select", { id: "s-voice", class: "field" });
  const fillVoices = () => { const list = VOICES[f.language.value] || VOICES.en; f.voice.replaceChildren(...list.map(([v, t]) => h("option", { value: v, selected: v === style.voice, text: t }))); };
  f.language.addEventListener("change", fillVoices); fillVoices();
  f.rate = h("select", { id: "s-rate", class: "field" }, rateOptions(style.voice_rate).map(([v, t]) => h("option", { value: v, selected: Number(style.voice_rate) === v, text: t })));
  const startFx = voiceFx(project ? project.settings : ch?.video_style?.editor);
  const startStyle = studioPicks.get(ideaId)?.voice_style || startFx.style;
  f.voiceStyle = h("select", { id: "s-voice-style", class: "field" },
    Object.entries(PRESETS).map(([k, p]) => h("option", { value: k, selected: k === startStyle, text: p.label })),
    startStyle === "custom" ? h("option", { value: "custom", selected: true, text: "Custom (set in the editor)" }) : null);
  f.voiceStyle.addEventListener("change", () => {
    const rate = PRESETS[f.voiceStyle.value]?.rate;
    if (!rate) return;
    if (![...f.rate.options].some((o) => Number(o.value) === rate)) f.rate.append(h("option", { value: rate, text: `${rate}×` }));
    f.rate.value = String(rate);
  });
  const pickedFx = () => (f.voiceStyle.value === "custom" ? startFx : presetFx(f.voiceStyle.value));
  const listen = h("button", { class: "btn small", type: "button", text: "▶ Listen", onclick: async () => {
    try { listen.textContent = (await playSample(sampleUrl(f.language.value, f.voice.value, f.voiceStyle.value))) ? "■ Stop" : "▶ Listen"; }
    catch (e) { listen.textContent = "▶ Listen"; if (e.name !== "AbortError") toast("This sample isn't available yet."); }
  } });
  for (const el of [f.language, f.voice, f.voiceStyle]) el.addEventListener("change", () => { listen.textContent = "▶ Listen"; });
  f.aspect = h("select", { id: "s-aspect", class: "field" }, [["9:16", "Short / Reel (9:16)"], ["16:9", "Long video (16:9), not a Short"], ["1:1", "Square (1:1)"]].map(([v, t]) => h("option", { value: v, selected: v === style.aspect, text: t })));
  f.desc = h("textarea", { id: "s-desc", class: "field", rows: "3", dir: "auto", value: idea.video_description || "" });
  f.tags = h("input", { id: "s-tags", class: "field", value: (idea.video_tags || []).join(", ") });

  const terms = () => f.terms.value.split(",").map((t) => t.trim()).filter(Boolean);
  // AI suggestions (hook text, music mood) go into the editor settings unless the project already has its own
  const withAi = (settings) => {
    const ai = idea.ai || {};
    const out = JSON.parse(JSON.stringify(settings || {}));
    if (ai.hook_text && !out.hook?.text) out.hook = { enabled: true, ...(out.hook || {}), text: ai.hook_text };
    if (ai.music_mood && ai.music_mood !== "none" && (!out.music || !out.music.mood || out.music.mood === "none")) out.music = { volume: 0.22, start: 0, ...(out.music || {}), mood: ai.music_mood, track_id: null };
    return out;
  };
  const save = async (quiet) => {
    const early = ["new", "shortlisted", "assigned"].includes(idea.stage);
    const stage = early ? (f.script.value.trim() ? "scripted" : "assigned") : idea.stage;
    const title = f.title.value.trim();
    await q(sb.from("ideas").update({ video_title: title, title: idea.title === "Untitled video" ? title : idea.title, channel_id: f.channel.value || null,
      script: f.script.value.trim(), search_terms: terms(), video_description: f.desc.value, video_tags: f.tags.value.split(",").map((t) => t.trim()).filter(Boolean), stage }).eq("id", ideaId));
    idea.stage = stage;
    if (!quiet) toast("Saved");
  };
  const build = async (btn) => {
    if (!f.script.value.trim()) return toast("Write the voice-over first: one line per scene.");
    btn.disabled = true; btn.textContent = "Building scenes…";
    try {
      await save(true);
      const chosen = channelById(f.channel.value);
      const { data, error } = await sb.functions.invoke("studio", { body: {
        action: "build", project_id: project?.id || null, idea_id: ideaId, channel_id: f.channel.value || null,
        title: f.title.value.trim(), script: f.script.value, language: f.language.value, voice: f.voice.value, voice_rate: Number(f.rate.value), aspect: f.aspect.value,
        settings: { ...withAi(project?.settings || chosen?.video_style?.editor || {}), voice_fx: pickedFx() }, default_terms: terms(),
      } });
      if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
      if (data.error) toast(data.error);
      else if (!data.footage) toast("Scenes ready. Stock clip search isn't set up yet (PEXELS_API_KEY or PIXABAY_API_KEY in Supabase).");
      go(`#/edit/${data.project_id}`);
    } catch (e) { toast(e.message); btn.disabled = false; btn.textContent = project ? "Rebuild scenes →" : "Create scenes →"; }
  };
  const buildBtn = h("button", { class: "btn primary", type: "button", text: project ? "Rebuild scenes →" : "Create scenes →", onclick: (e) => build(e.currentTarget) });
  const saveStyle = h("button", { class: "btn small ghost", type: "button", text: "Use as this network’s default voice & format", onclick: async () => {
    if (!f.channel.value) return toast("Pick a network first");
    const cur = channelById(f.channel.value)?.video_style || {};
    await q(sb.from("channels").update({ video_style: { ...cur, language: f.language.value, voice: f.voice.value, voice_rate: Number(f.rate.value), aspect: f.aspect.value, editor: { ...(cur.editor || {}), voice_fx: pickedFx() } } }).eq("id", f.channel.value));
    await loadShared(); toast("Saved as this network's default");
  } });

  const aiPanel = studioAiPanel(idea, f, buildBtn, save);

  const flow = h("ol", { class: "flow", "aria-label": "Steps" },
    h("li", { "aria-current": "step" }, h("span", { text: "1. Script" })),
    h("li", {}, project ? h("a", { href: `#/edit/${project.id}`, text: "2. Scenes & style" }) : h("span", { class: "muted", text: "2. Scenes & style" })),
    h("li", {}, project ? h("a", { href: `#/edit/${project.id}`, text: "3. Render" }) : h("span", { class: "muted", text: "3. Render" })),
    h("li", {}, project ? h("a", { href: `#/edit/${project.id}?tab=publish`, text: "4. Publish" }) : h("span", { class: "muted", text: "4. Publish" })));
  // a new video follows the network it's for, until you change something yourself
  f.channel.addEventListener("change", () => {
    const style = channelById(f.channel.value)?.video_style;
    if (project || !style) return;
    if (style.language) { f.language.value = style.language; fillVoices(); }
    if (style.voice) f.voice.value = style.voice;
    if (style.voice_rate) { if (![...f.rate.options].some((o) => Number(o.value) === Number(style.voice_rate))) f.rate.append(h("option", { value: style.voice_rate, text: `${style.voice_rate}×` })); f.rate.value = String(style.voice_rate); }
    if (style.aspect) { f.aspect.value = style.aspect; f.aspect.dispatchEvent(new Event("change")); }
    const fx = voiceFx(style.editor);
    if (PRESETS[fx.style]) f.voiceStyle.value = fx.style;
  });
  return [flow,
    h("header", { class: "head" }, h("div", { class: "head-text" }, h("a", { href: "#/studio", class: "small", text: "← Studio" }), h("h1", { text: project?.title || idea.video_title || idea.title }))),
    aiPanel,
    h("section", { class: "card" }, h("h2", { text: "Your script" }),
      field("s-title", "Video title", f.title), field("s-script", "Voice-over · one line per scene, or TITLE / VO / FOOTAGE / CARD blocks", f.script), counter,
      h("details", {}, h("summary", { class: "small", text: "Footage and format tips" }),
        h("p", { class: "muted small", text: "FOOTAGE: “image: …” searches real photos (Wikimedia Commons, Pexels, Unsplash, Pixabay), “video: …” searches clips. CARD: name | stat | two colours, shown as an animated card." }),
        field("s-terms", "Default footage searches (used for lines without [brackets])", f.terms, "English visual words work best: “crowd cheering”, “red sports car”."))),
    h("section", { class: "card" }, h("h2", { text: "Voice" }),
      h("div", { class: "form-grid" }, field("s-voice", "Voice", f.voice), field("s-voice-style", "Voice style", f.voiceStyle), field("s-rate", "Voice speed", f.rate)),
      h("div", { class: "row" }, listen, saveStyle),
      h("p", { class: "muted small", style: "margin:0", text: "Captions, hook text, music, sound effects and the thumbnail are set in the next step." })),
    h("details", { class: "card" }, h("summary", { text: "Description and tags" }),
      field("s-desc", "Description", f.desc), field("s-tags", "Tags (comma-separated)", f.tags),
      h("p", { class: "muted small", style: "margin:0", text: "Turn on “Altered or synthetic content” when uploading videos with realistic AI visuals of real people." })),
    h("div", { class: "studio-actions" },
      h("span", { class: "muted small", text: project ? "Rebuilding keeps the voice and clip of every line you didn't change." : "Next: scenes, style, render and publish." }),
      h("div", { class: "row" }, h("button", { class: "btn", type: "button", text: "Save", onclick: () => save(false) }),
        project ? h("a", { class: "btn", href: `#/edit/${project.id}`, text: "Open editor" }) : null, buildBtn)),
    ytQuizCard(idea),
    jobs.length ? h("section", { class: "card" }, h("h2", { text: "Earlier quick renders" }), jobs.map((j) => renderRow(j))) : null,
  ];
}

// "AI script" card on the script page: the outlier it copies the format of, its blueprint, and the generator.
function studioAiPanel(idea, f, buildBtn, save) {
  const src = idea.source_video;
  const bp = idea.blueprint;
  const ai = idea.ai;
  const isOutlier = srcList(idea).some((x) => x.type === "outlier");
  const angle = h("input", { id: "ai-angle", class: "field", dir: "auto", placeholder: "Optional: your twist, e.g. “make it about Real Madrid instead of Barça”" });
  const transcript = h("textarea", { id: "ai-transcript", class: "field", rows: "4", dir: "auto", value: idea.transcript || "",
    placeholder: "Optional: on YouTube open the video → ··· → Show transcript, copy it and paste it here. The AI then copies the structure more precisely.",
    onchange: async (e) => { await q(sb.from("ideas").update({ transcript: e.target.value.trim() || null, blueprint: null }).eq("id", idea.id)); idea.transcript = e.target.value; idea.blueprint = null; toast("Transcript saved"); } });
  const aspectNote = h("div", { class: "row", role: "status" }, h("span", { class: "pill warn", text: "Note" }), h("span", { class: "small", text: "A 16:9 video goes to YouTube as a normal video, never as a Short. For a Short, choose 9:16." }));
  const showAspectNote = () => { aspectNote.style.display = f.aspect.value === "16:9" ? "" : "none"; };
  f.aspect.addEventListener("change", showAspectNote);
  showAspectNote();
  const lengthFor = () => (f.aspect.value === "16:9" ? "long3" : "short45");
  const length = h("select", { id: "ai-length", class: "field", onchange: (e) => { e.currentTarget.dataset.picked = "1"; } },
    [["short45", "Short, about 45 s"], ["short60", "Short, about 60 s"], ["long3", "Long, about 3 min"]].map(([v, t]) => h("option", { value: v, selected: v === (ai?.length || lengthFor()), text: t })));
  f.aspect.addEventListener("change", () => { if (!length.dataset.picked) length.value = lengthFor(); });
  const status = h("span", { class: "muted small", role: "status" });
  const busy = (on) => [genBtn, goBtn, improveBtn, restoreBtn].forEach((b) => { if (b) b.disabled = on; });
  const run = async ({ thenBuild = false, improve = false } = {}) => {
    if (!f.channel.value) return toast("Pick the network first: the script is written for its audience.");
    busy(true);
    try {
      // saved first, so Improve and Restore work from exactly what is on screen now
      if (f.script.value.trim()) await save(true);
      await q(sb.from("ideas").update({ channel_id: f.channel.value }).eq("id", idea.id));
      const fresh = await generateScript({ ...idea, channel_id: f.channel.value }, { channel_id: f.channel.value, language: f.language.value, angle: angle.value.trim(), aspect: f.aspect.value, length: length.value, draft: improve ? f.script.value.trim() : "" }, (t) => { status.textContent = t; });
      Object.assign(idea, fresh);
      f.title.value = fresh.video_title || f.title.value;
      f.script.value = fresh.script || ""; f.script.dispatchEvent(new Event("input"));
      f.desc.value = fresh.video_description || ""; f.tags.value = (fresh.video_tags || []).join(", ");
      f.terms.value = (fresh.search_terms || []).join(", ");
      status.textContent = "";
      if (thenBuild) { busy(false); buildBtn.click(); return; }
      studioPicks.set(idea.id, { language: f.language.value, voice: f.voice.value, voice_rate: Number(f.rate.value), aspect: f.aspect.value, voice_style: f.voiceStyle.value });
      toast(improve ? "Script improved: check it, then continue at the bottom" : "Script ready: check it, then continue at the bottom"); render();
    } catch (e) { status.textContent = ""; toast(e.message); busy(false); }
  };
  const genBtn = h("button", { class: `btn ${idea.script ? "" : "primary"}`, type: "button", text: idea.script ? "Regenerate script" : "✨ Generate script", onclick: () => run() });
  const goBtn = h("button", { class: "btn primary", type: "button", text: "✨ Generate & build video", onclick: () => run({ thenBuild: true }) });
  const improveBtn = h("button", { class: "btn", type: "button", text: "Improve current", title: "Keeps what works in the script below and fixes weak hooks and pacing", hidden: !f.script.value.trim(), onclick: () => run({ improve: true }) });
  f.script.addEventListener("input", () => { improveBtn.hidden = !f.script.value.trim(); });
  // ideas.ai.previous: the version the last AI run replaced
  const restoreBtn = ai?.previous ? h("button", { class: "btn ghost", type: "button", text: "Restore previous script", title: "Go back to the script from before the last AI run", onclick: async () => {
    if (!confirm("Go back to the script from before the last AI run? The current script will be replaced.")) return;
    const { script, video_title, video_description, video_tags, search_terms, ai: before } = ai.previous;
    busy(true);
    try { await q(sb.from("ideas").update({ script, video_title, video_description, video_tags, search_terms, ai: before }).eq("id", idea.id)); studioPicks.set(idea.id, { language: before?.language || f.language.value, voice: f.voice.value, voice_rate: Number(f.rate.value), aspect: before?.aspect || f.aspect.value, voice_style: f.voiceStyle.value }); toast("Previous script restored"); render(); }
    catch (e) { toast(e.message); busy(false); }
  } }) : null;

  const field = (id, label, el) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el);
  return h("section", { class: "card ai-card" },
    h("div", { class: "card-head" }, h("h2", { text: "Write with AI" }), h("span", { class: "muted small", text: "Choose these first, then generate" })),
    h("div", { class: "form-grid" }, field("s-channel", "Network", f.channel), field("s-lang", "Language", f.language), field("s-aspect", "Format", f.aspect), field("ai-length", "Length", length)),
    aspectNote,
    field("ai-angle", "Angle (optional)", angle),
    src ? h("div", { class: "ai-src" },
      src.thumbnail ? h("a", { href: src.url, target: "_blank", rel: "noopener", class: "ai-thumb" }, h("img", { src: src.thumbnail, alt: "" })) : null,
      h("div", { style: "min-width:0;display:flex;flex-direction:column;gap:4px" },
        h("a", { href: src.url, target: "_blank", rel: "noopener", style: "font-weight:600;color:inherit", text: src.title }),
        h("div", { class: "muted small", text: `${src.channel_title || ""} · ${fmtc(src.channel_subscribers)} subs · ${fmtc(src.views)} views · ${fmtc(src.views_per_day)}/day${src.outlier_score ? ` · ${Number(src.outlier_score).toFixed(1)}× outlier` : ""}${src.duration_s ? ` · ${src.duration_s} s` : ""}` }),
        src.keyword ? h("div", { class: "muted small", text: `Ranks for “${src.keyword}”` }) : null))
      : isOutlier ? h("p", { class: "muted small", style: "margin:0", text: "The outlier's details are copied when you generate." })
      : h("p", { class: "muted small", style: "margin:0", text: "Not saved from an outlier: the AI picks a proven format for the title and your keywords." }),
    bp ? h("details", { class: "ai-bp" }, h("summary", { text: `Format: ${bp.format || "—"} · ${bp.length_seconds ? Math.round(bp.length_seconds) + " s" : ""} · hook: ${bp.hook?.type || "—"}` }),
      h("div", { class: "small", style: "display:flex;flex-direction:column;gap:6px" },
        bp.hook?.pattern ? h("div", {}, h("b", { text: "Hook pattern: " }), bp.hook.pattern) : null,
        bp.beats?.length ? h("div", {}, h("b", { text: "Beats: " }), bp.beats.map((b) => b.role).join(" → ")) : null,
        bp.title_pattern ? h("div", {}, h("b", { text: "Title pattern: " }), bp.title_pattern) : null,
        bp.why_it_worked?.length ? h("div", {}, h("b", { text: "Why it worked" }), h("ul", { style: "margin:4px 0 0;padding-left:18px" }, bp.why_it_worked.map((w) => h("li", { text: w })))) : null)) : null,
    isOutlier ? h("details", {}, h("summary", { text: idea.transcript ? "Transcript (pasted)" : "Paste the transcript (optional, better copy of the structure)" }), transcript) : null,
    h("div", { class: "row" }, genBtn, idea.script ? null : goBtn, improveBtn, restoreBtn, status),
    idea.ai_status === "failed" && idea.ai_error ? h("pre", { class: "err", text: idea.ai_error }) : null,
    ai?.title_options?.length ? h("div", { class: "field-wrap" }, h("span", { class: "muted small", text: "Title options (click to use)" }),
      h("div", { class: "chips-tabs" }, ai.title_options.map((t) => h("button", { type: "button", class: "chip-tab", "aria-pressed": String(f.title.value === t), text: t,
        onclick: (e) => { f.title.value = t; e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); } })))) : null,
    ai ? h("div", { class: "muted small", text: [ai.hook_text ? `Hook text: “${ai.hook_text}”` : "", ai.music_mood ? `Music: ${ai.music_mood}` : "", ai.notes || ""].filter(Boolean).join(" · ") }) : null,
    ai?.verify?.length ? h("div", { class: "ai-verify" }, h("div", { class: "row", style: "gap:8px" }, h("span", { class: "pill warn", text: "Check before publishing" })),
      h("ul", { style: "margin:6px 0 0;padding-left:18px" }, ai.verify.map((v) => h("li", { class: "small", text: v })))) : null);
}

// Video editor (React bundle, loaded on demand)
const EDITOR_VERSION = "20";  // bump when editor.bundle.js changes
VIEWS.edit = async (route) => {
  const mod = await import(`./editor.bundle.js?v=${EDITOR_VERSION}`);
  const el = h("div", { class: "ed-root" });
  state.unmount = mod.mountEditor(el, { sb, projectId: route.id, toast, VOICES, LANGS, initialTab: route.params.get("tab") });
  return el;
};

// ==================================================================
// Publishing: one posting schedule per channel + the upload queue
// ==================================================================
const WEEKDAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];
const TIMEZONES = [["Europe/Madrid", "Spain (Madrid)"], ["Europe/London", "UK (London)"], ["Europe/Berlin", "Germany (Berlin)"], ["Europe/Paris", "France (Paris)"],
  ["Africa/Casablanca", "Morocco (Casablanca)"], ["America/New_York", "US East (New York)"], ["America/Los_Angeles", "US West (Los Angeles)"], ["UTC", "UTC"]];
const CATEGORIES = [["22", "People & Blogs"], ["24", "Entertainment"], ["17", "Sports"], ["2", "Autos & Vehicles"], ["27", "Education"], ["28", "Science & Technology"], ["25", "News & Politics"], ["26", "Howto & Style"]];
const DEFAULT_SCHED = { enabled: false, method: "youtube", blotato_account_id: "", days: [1, 2, 3, 4, 5, 6, 0], times: ["18:00"], timezone: "Europe/Madrid",
  privacy: "public", notify_subscribers: true, synthetic_media: false, category_id: "22" };
const inTz = (iso, tz) => new Date(iso).toLocaleString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function publishCall(body) {
  const { data, error } = await sb.functions.invoke("publish", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}

const PLATFORM_NAMES = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", twitter: "X", facebook: "Facebook", pinterest: "Pinterest" };
const PLATFORM_TAGS = { youtube: "YT", tiktok: "TT", instagram: "IG", twitter: "X", facebook: "FB", pinterest: "PIN" };
/** Where a network posts. A schedule from before networks existed posts to YouTube with its one method. */
const targetsOfSchedule = (sc) => (Array.isArray(sc?.targets) ? sc.targets : sc?.channel_id ? [{ platform: "youtube", method: sc.method, account_id: sc.blotato_account_id }] : []);

VIEWS.automation = async () => {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const [scheds, queue, jobs, tokens] = await Promise.all([
    q(sb.from("publish_schedules").select("*")),
    q(sb.from("publish_queue").select("*").neq("status", "cancelled").or(`slot_at.is.null,slot_at.gte.${since}`).order("slot_at", { ascending: true, nullsFirst: true }).limit(2000)),
    q(sb.from("render_jobs").select("id,status,channel_id,project_id,idea_id,params,output_path,run_url,duration_s,finished_at,created_at").eq("status", "done").gte("created_at", since).order("created_at", { ascending: false })),
    q(sb.from("channel_tokens").select("channel_id")),
  ]);
  const connected = new Set(state.channels.filter((c) => c.connected).map((c) => c.id));  // the tokens table is not readable from the browser
  const schedOf = (id) => ({ ...DEFAULT_SCHED, ...(scheds.find((x) => x.channel_id === id) || {}) });
  const channels = state.channel === "all" ? state.channels : state.channels.filter((c) => c.id === state.channel);
  const active = (r) => ["queued", "uploading", "scheduled"].includes(r.status);
  const now = Date.now();

  // ----- consistency: empty slots in the next 7 days
  const week = channels.map((c) => {
    const sc = schedOf(c.id);
    const slots = slotsBetween(sc, now, 7);
    const taken = queue.filter((r) => r.channel_id === c.id && (active(r) || r.status === "published") && r.slot_at).map((r) => Date.parse(r.slot_at));
    const empty = slots.filter((t) => !taken.some((x) => Math.abs(x - t) < 30 * 60e3));
    return { c, sc, slots, empty };
  });
  const weekBox = h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "Next 7 days" }), h("span", { class: "muted small", text: "Empty slots = days you'd miss. Render more videos to fill them." })),
    h("div", { class: "pub-week" }, week.map(({ c, sc, slots, empty }) => h("div", { class: "pub-week-row" },
      h("div", { style: "font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", text: c.title }),
      sc.enabled ? h("div", { class: "pub-dots", "aria-label": `${slots.length - empty.length} of ${slots.length} slots filled` },
        slots.map((t) => h("span", { class: `pub-dot${empty.includes(t) ? "" : " on"}`, title: `${inTz(new Date(t).toISOString(), sc.timezone)}${empty.includes(t) ? " · empty" : " · filled"}` })))
        : h("span", { class: "muted small", text: "Automation off" }),
      sc.enabled ? h("span", { class: `pill ${empty.length ? (empty[0] - now < 2 * 864e5 ? "crit" : "warn") : "ok"}`, text: empty.length ? `${empty.length} empty` : "All filled" }) : null))));

  // ----- schedule per channel
  const schedCard = (c) => {
    const sc = schedOf(c.id);
    const en = h("input", { type: "checkbox", checked: sc.enabled, id: `en-${c.id}` });
    const targets = targetsOfSchedule(sc.channel_id ? sc : { ...sc, channel_id: connected.has(c.id) ? c.id : null });
    const privacy = h("select", { class: "field", id: `p-${c.id}` }, [["public", "Public"], ["unlisted", "Unlisted"], ["private", "Private"]].map(([v, t]) => h("option", { value: v, selected: sc.privacy === v, text: t })));
    const cat = h("select", { class: "field", id: `c-${c.id}` }, CATEGORIES.map(([v, t]) => h("option", { value: v, selected: sc.category_id === v, text: t })));
    const notify = h("input", { type: "checkbox", checked: sc.notify_subscribers });
    const synth = h("input", { type: "checkbox", checked: sc.synthetic_media });
    const fld = (id, label, el) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el);
    const save = h("button", { class: "btn primary small", type: "button", text: "Save schedule", onclick: async () => {
      if (en.checked && !targets.length) return toast("Pick this network's accounts on its page first");
      await q(sb.from("publish_schedules").upsert({ channel_id: c.id, enabled: en.checked,
        days: sc.days, times: sc.times, timezone: sc.timezone, privacy: privacy.value, category_id: cat.value,
        notify_subscribers: notify.checked, synthetic_media: synth.checked }, { onConflict: "channel_id" }));
      toast("Schedule saved"); render();
    } });
    return h("article", { class: "card pub-sched" },
      h("div", { class: "card-head" }, h("h3", { text: c.title }),
        targets.some((x) => x.platform === "youtube" && x.method !== "blotato") && !connected.has(c.id) ? h("span", { class: "pill warn", title: "YouTube direct publishing needs the channel connected on the network's page", text: "YouTube not connected" }) : null),
      h("label", { class: "pub-check", style: "font-weight:600" }, en, "Auto-publish finished renders"),
      h("div", { class: "row", style: "justify-content:space-between" },
        h("div", { class: "net-chips", "aria-label": "Where it posts" }, targets.length ? targets.map((x) => h("span", { class: "pill short", text: PLATFORM_NAMES[x.platform] || x.platform })) : h("span", { class: "muted small", text: "Posts nowhere yet" })),
        h("a", { class: "small", href: `#/channel/${c.id}`, text: "Change accounts" })),
      h("div", { class: "row small", style: "justify-content:space-between" },
        h("span", { text: `${sc.times.length} a day at ${sc.times.join(", ")} · ${sc.days.length === 7 ? "every day" : WEEKDAYS.filter(([d]) => sc.days.includes(d)).map(([, t]) => t).join(" ")} · ${(TIMEZONES.find(([v]) => v === sc.timezone) || [, sc.timezone])[1]}` }),
        h("a", { href: "#/schedule", text: "Change in Schedule" })),
      h("div", { class: "form-grid" }, fld(`p-${c.id}`, "YouTube visibility", privacy), fld(`c-${c.id}`, "Category", cat)),
      h("label", { class: "pub-check small" }, notify, "Notify subscribers"),
      h("label", { class: "pub-check small" }, synth, "Label as altered/synthetic content (realistic AI people or events)"),
      h("div", { class: "row" }, save));
  };

  // ----- renders not queued yet
  const queuedJobs = new Set(queue.map((r) => r.render_job_id));
  const ready = jobs.filter((j) => !queuedJobs.has(j.id) && (state.channel === "all" || j.channel_id === state.channel));
  const pickTime = (j) => {
    const inp = h("input", { type: "datetime-local", class: "field", style: "min-height:36px", "aria-label": "Publish at" });
    const go2 = h("button", { class: "btn small", type: "button", text: "Schedule", onclick: async () => {
      if (!inp.value) return toast("Pick a date and time");
      try { await publishCall({ action: "queue", render_job_id: j.id, when: new Date(inp.value).toISOString() }); toast("Scheduled"); render(); } catch (e) { toast(e.message); }
    } });
    return h("span", { class: "row", style: "gap:6px" }, inp, go2);
  };
  const readyBox = h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "Rendered, not scheduled" }), h("span", { class: "muted small", text: "Last 14 days" })),
    ready.length ? ready.map((j) => h("div", { class: "listrow" },
      h("div", { style: "flex:1 1 240px;min-width:0" }, h("div", { style: "font-weight:500", text: j.params?.title || "Video" }),
        h("div", { class: "muted small", text: [channelById(j.channel_id)?.title || "No network", j.params?.aspect, j.duration_s ? Math.round(j.duration_s) + " s" : "", `rendered ${ago(j.finished_at || j.created_at)}`].filter(Boolean).join(" · ") })),
      h("div", { class: "row" },
        h("button", { class: "btn small primary", type: "button", text: "Next free slot", onclick: async (e) => { e.currentTarget.disabled = true;
          try { const r = await publishCall({ action: "queue", render_job_id: j.id, when: "next" }); toast(r.row?.slot_at ? `Queued for ${inTz(r.row.slot_at, schedOf(j.channel_id).timezone)}` : "Queued"); render(); } catch (err) { toast(err.message); render(); } } }),
        h("button", { class: "btn small", type: "button", text: "Publish now", onclick: async (e) => { e.currentTarget.disabled = true;
          try { await publishCall({ action: "queue", render_job_id: j.id, when: "now" }); toast("Uploading now: live in a few minutes"); render(); } catch (err) { toast(err.message); render(); } } }),
        pickTime(j))))
      : empty("Nothing waiting. Videos you render show up here, or go straight to the queue when auto-publish is on."));

  // ----- queue
  const label = { queued: ["info", "Queued"], uploading: ["info", "Uploading"], scheduled: ["ok", "Scheduled"], published: ["ok", "Published"], failed: ["crit", "Failed"] };
  const rows = queue.filter((r) => state.channel === "all" || r.channel_id === state.channel);
  const queueBox = h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "Queue" }), h("span", { class: "muted small", text: "Scheduled videos stay private on YouTube until their time, then go live automatically." })),
    rows.length ? rows.map((r) => {
      const sc = schedOf(r.channel_id);
      return h("div", { class: "listrow", style: "align-items:flex-start" },
        h("span", { class: `pill ${label[r.status]?.[0] || "info"}`, text: label[r.status]?.[1] || r.status }),
        h("div", { style: "flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:4px" },
          h("div", { style: "font-weight:500", text: r.title }),
          h("div", { class: "muted small", text: `${channelById(r.channel_id)?.title || ""} · ${PLATFORM_NAMES[r.platform] || "YouTube"} · ${r.slot_at ? inTz(r.slot_at, sc.timezone) : "as soon as uploaded"} · ${r.method === "blotato" ? "Blotato" : "YouTube"}` }),
          r.error ? h("pre", { class: "err", text: r.error }) : null),
        h("div", { class: "row" },
          r.public_url ? h("a", { class: "btn small", href: r.public_url, target: "_blank", rel: "noopener", text: "View post" }) : null,
          r.youtube_video_id ? h("a", { class: "btn small", href: `https://studio.youtube.com/video/${r.youtube_video_id}/edit`, target: "_blank", rel: "noopener", text: "YouTube Studio" }) : null,
          r.status === "failed" ? h("button", { class: "btn small primary", type: "button", text: "Retry", onclick: async () => {
            try { await publishCall({ action: "queue", render_job_id: r.render_job_id, platform: r.platform, when: r.slot_at && Date.parse(r.slot_at) > Date.now() + 20 * 60e3 ? r.slot_at : "next" }); toast("Retrying"); } catch (e) { toast(e.message); } render();
          } }) : null,
          ["queued", "failed"].includes(r.status) ? h("button", { class: "btn small ghost", type: "button", text: "Cancel", onclick: async () => {
            try { await publishCall({ action: "cancel", queue_id: r.id }); toast("Cancelled"); } catch (e) { toast(e.message); } render();
          } }) : null,
          r.run_url ? h("a", { class: "btn small ghost", href: r.run_url, target: "_blank", rel: "noopener", text: "Log" }) : null));
    }) : empty("The queue is empty."));

  if (queue.some((r) => ["queued", "uploading"].includes(r.status))) state.timer = setInterval(() => render(), 20000);
  return [pageHead("Publishing", "Each channel posts on its own days and times. Render a video and it lands in the next free slot."),
    weekBox, readyBox, queueBox,
    h("h2", { style: "margin:8px 0 0", text: "Publishing settings" }),
    channels.length ? h("div", { class: "grid-cards wide pub-grid" }, channels.map(schedCard)) : empty("No networks yet.")];
};

// ==================================================================
// Schedule: how many videos a day each network posts, and when
// ==================================================================
const PER_DAY_TIMES = { 1: ["18:00"], 2: ["17:00", "20:00"], 3: ["13:00", "17:00", "20:30"] };  // late afternoon and evening did best on our networks

VIEWS.schedule = async () => {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const [scheds, queue, jobs, tokens] = await Promise.all([
    q(sb.from("publish_schedules").select("*")),
    q(sb.from("publish_queue").select("channel_id,render_job_id,slot_at,status").neq("status", "cancelled").limit(2000)),
    q(sb.from("render_jobs").select("id,channel_id,idea_id,params,created_at").eq("status", "done").gte("created_at", since).order("created_at")),
    q(sb.from("channel_tokens").select("channel_id")),
  ]);
  const connected = new Set(state.channels.filter((c) => c.connected).map((c) => c.id));  // the tokens table is not readable from the browser
  const channels = state.channel === "all" ? state.channels : state.channels.filter((c) => c.id === state.channel);
  const now = Date.now();
  const queuedJobs = new Set(queue.map((r) => r.render_job_id));

  const row = (c) => {
    const saved = scheds.find((x) => x.channel_id === c.id);
    const sc = { ...DEFAULT_SCHED, ...(saved || {}) };
    const days = new Set(sc.days);
    let times = [...sc.times].sort();
    const en = h("input", { type: "checkbox", checked: !!sc.enabled, "aria-label": `Auto-publish on ${c.title}` });
    const tz = h("select", { class: "field", "aria-label": "Time zone", style: "width:auto;min-height:36px" }, TIMEZONES.map(([v, t]) => h("option", { value: v, selected: sc.timezone === v, text: t })));
    const timeBox = h("div", { class: "row sch-times" });
    const perDay = h("div");
    const paintTimes = () => {
      timeBox.replaceChildren(...times.map((t, i) => h("input", { type: "time", class: "field", value: t, step: 300, "aria-label": `Video ${i + 1} time`, style: "width:auto;min-height:36px",
        onchange: (e) => { times[i] = e.target.value; dirty(); } })));
      perDay.replaceChildren(seg([[1, "1 a day"], [2, "2 a day"], [3, "3 a day"]], Math.min(times.length, 3), (n) => {
        times = n === times.length ? times : (PER_DAY_TIMES[n] || PER_DAY_TIMES[1]).slice();
        paintTimes(); dirty();
      }, "Videos per day"));
    };
    const dayBtns = h("div", { class: "chips-tabs", role: "group", "aria-label": "Posting days" }, WEEKDAYS.map(([d, t]) => h("button", { type: "button", class: "chip-tab", "aria-pressed": String(days.has(d)), text: t,
      onclick: (e) => { days.has(d) ? days.delete(d) : days.add(d); e.currentTarget.setAttribute("aria-pressed", String(days.has(d))); dirty(); } })));
    const save = h("button", { class: "btn small primary", type: "button", text: "Save", disabled: true });
    const dirty = () => { save.disabled = false; save.textContent = "Save"; };
    en.addEventListener("change", dirty); tz.addEventListener("change", dirty);
    paintTimes();
    save.addEventListener("click", async () => {
      const list = [...new Set(times.filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort();
      if (!list.length || !days.size) return toast("Pick at least one day and one time");
      for (let i = 1; i < list.length; i++) {
        const [h1, m1] = list[i - 1].split(":").map(Number), [h2, m2] = list[i].split(":").map(Number);
        if ((h2 * 60 + m2) - (h1 * 60 + m1) < 60) return toast("Keep at least 1 hour between two videos");
      }
      save.disabled = true;
      try {
        await q(sb.from("publish_schedules").upsert({ channel_id: c.id, enabled: en.checked, days: [...days], times: list, timezone: tz.value }, { onConflict: "channel_id" }));
        toast(`${c.title}: ${list.length} a day at ${list.join(", ")}`); render();
      } catch (e) { toast(e.message); save.disabled = false; }
    });

    // the next 7 days: which slots have a video
    const slots = slotsBetween(sc, now, 7);
    const taken = [...new Set(queue.filter((r) => r.channel_id === c.id && r.slot_at && ["queued", "uploading", "scheduled", "published"].includes(r.status)).map((r) => Date.parse(r.slot_at)))];
    const filled = (t) => taken.some((x) => Math.abs(x - t) < 30 * 60e3);
    const emptyCount = slots.filter((t) => !filled(t)).length;
    const waiting = jobs.filter((j) => j.channel_id === c.id && !queuedJobs.has(j.id));
    const byDay = new Map();
    for (const t of slots) { const k = new Date(t).toLocaleDateString("en-GB", { timeZone: sc.timezone, weekday: "short", day: "numeric" }); (byDay.get(k) || byDay.set(k, []).get(k)).push(t); }
    const week = h("div", { class: "sch-week" }, [...byDay].map(([day, ts]) => h("div", { class: "sch-day" }, h("span", { class: "muted small", text: day }),
      h("div", { class: "row", style: "gap:4px" }, ts.map((t) => h("span", { class: `pub-dot${filled(t) ? " on" : ""}`, title: `${inTz(new Date(t).toISOString(), sc.timezone)} · ${filled(t) ? "video planned" : "empty"}` }))))));
    const fill = h("button", { class: "btn small", type: "button", disabled: !waiting.length || !emptyCount || !sc.enabled,
      text: waiting.length ? `Fill with ${Math.min(waiting.length, emptyCount || waiting.length)} rendered video${waiting.length > 1 ? "s" : ""}` : "No rendered video waiting",
      title: sc.enabled ? "Puts the videos already rendered for this network into its next free slots" : "Turn auto-publish on and save first",
      onclick: async (e) => {
        const btn = e.currentTarget; btn.disabled = true;
        let ok = 0;
        for (const j of waiting.slice(0, emptyCount)) {
          btn.textContent = `Scheduling ${ok + 1} of ${Math.min(waiting.length, emptyCount)}…`;
          try { await publishCall({ action: "queue", render_job_id: j.id, when: "next" }); ok++; } catch (err) { toast(err.message); break; }
        }
        toast(`${ok} video${ok === 1 ? "" : "s"} scheduled on ${c.title}`); render();
      } });

    return h("article", { class: "card sch-row" },
      h("div", { class: "sch-head" },
        c.thumbnail_url ? h("img", { class: "avatar", src: c.thumbnail_url, alt: "" }) : h("span", { class: "avatar" }),
        h("div", { style: "min-width:0;flex:1" }, h("div", { style: "font-weight:600", text: c.title }),
          h("div", { class: "muted small", text: [connected.has(c.id) ? null : "YouTube not connected", sc.enabled ? "Auto-publish on" : "Auto-publish off", `${waiting.length} rendered, waiting`].filter(Boolean).join(" · ") })),
        h("label", { class: "pub-check small", style: "font-weight:600" }, en, "Auto-publish"),
        h("span", { class: `pill ${!sc.enabled ? "short" : emptyCount ? (slots.find((t) => !filled(t)) - now < 2 * 864e5 ? "crit" : "warn") : "ok"}`, text: !sc.enabled ? "Off" : emptyCount ? `${emptyCount} empty this week` : "Week full" })),
      h("div", { class: "sch-grid" },
        h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Videos per day" }), perDay),
        h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "At (network's time)" }), timeBox),
        h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Time zone" }), tz),
        h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Days" }), dayBtns)),
      h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Next 7 days" }), week),
      h("div", { class: "row" }, save, fill, h("a", { class: "small", href: "#/automation", text: "Queue and publishing settings" })));
  };

  const totalPerDay = channels.reduce((a, c) => { const s = scheds.find((x) => x.channel_id === c.id); return a + (s?.enabled ? (s.times || []).length * ((s.days || []).length / 7) : 0); }, 0);
  return [pageHead("Schedule", `How many videos each network posts a day, and when. ${channels.length} networks · about ${Math.round(totalPerDay * 10) / 10} videos a day in total.`),
    h("p", { class: "muted small", style: "margin:0", text: "Renders go to the next free slot of their network. 1–3 a day per network is the healthy range; keep at least 1 hour between two videos." }),
    ...(channels.length ? channels.map(row) : [empty("No networks yet.")])];
};

// ==================================================================
// Review: finished videos waiting for a yes or no
// ==================================================================
/** The first thing the narrator says, in both ways a script can be written. */
function currentOpening(script) {
  const lines = String(script || "").split("\n");
  const said = lines.find((l) => l.startsWith("VO: "));
  return said ? said.slice(4) : (lines.find((l) => l.trim()) || "").replace(/\s*\[[^\]]*\]\s*$/, "");
}
/** The script with a new first line. The first scene's big text follows it; everything else stays. */
function withOpening(script, { line, text }) {
  const lines = String(script).split("\n");
  const said = lines.findIndex((l) => l.startsWith("VO: "));
  if (said >= 0) {
    lines[said] = `VO: ${line}`;
    const big = lines.slice(0, said).findIndex((l) => l.startsWith("TITLE: "));
    if (big >= 0 && text) lines[big] = `TITLE: ${text}`;
    return lines.join("\n");
  }
  const first = lines.findIndex((l) => l.trim());
  const footage = lines[first].match(/\[[^\]]*\]\s*$/)?.[0] || "";
  lines[first] = `${line} ${footage}`.trim();
  return lines.join("\n");
}

VIEWS.review = async () => {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [jobs, queue, runs, scheds, tokens] = await Promise.all([
    q(sb.from("render_jobs").select("id,channel_id,project_id,idea_id,params,output_path,duration_s,finished_at,created_at").eq("status", "done").not("idea_id", "is", null).gte("created_at", since).order("created_at", { ascending: false }).limit(200)),
    q(sb.from("publish_queue").select("idea_id,render_job_id").neq("status", "cancelled").limit(1000)),
    q(sb.from("video_runs").select("idea_id,status,options,warnings,checks,created_at").order("created_at", { ascending: false }).limit(300)),
    q(sb.from("publish_schedules").select("*")),
    q(sb.from("channel_tokens").select("channel_id")),
  ]);
  const latestRun = new Map(); for (const r of runs) if (!latestRun.has(r.idea_id)) latestRun.set(r.idea_id, r);
  // an idea with a post already on its way never comes back here, so a new render can't go out twice
  const sent = new Set(queue.map((r) => r.idea_id).filter(Boolean));
  const queuedJobs = new Set(queue.map((r) => r.render_job_id));
  const newest = new Map();
  for (const j of jobs) if (!newest.has(j.idea_id)) newest.set(j.idea_id, j);
  const waiting = [...newest.values()].filter((j) => !sent.has(j.idea_id) && !queuedJobs.has(j.id) && !isActiveRun(latestRun.get(j.idea_id)) && (state.channel === "all" || j.channel_id === state.channel));
  const ideaRows = waiting.length ? await q(sb.from("ideas").select("*").in("id", waiting.map((j) => j.idea_id)).not("stage", "in", "(archived,published)")) : [];
  const ideas = new Map(ideaRows.map((i) => [i.id, i]));
  const items = waiting.filter((j) => ideas.has(j.idea_id));
  const projectIds = items.map((j) => j.project_id).filter(Boolean);
  const [scenes, projects] = projectIds.length ? await Promise.all([
    q(sb.from("project_scenes").select("project_id,idx,clip").in("project_id", projectIds).lte("idx", 1).order("idx")),
    q(sb.from("video_projects").select("id,settings").in("id", projectIds)),
  ]) : [[], []];
  const trackOf = new Map(projects.map((p) => [p.id, p.settings?.music?.found]));
  const posters = new Map();
  for (const s of scenes) if (!posters.has(s.project_id) && (s.clip?.thumb || s.clip?.preview)) posters.set(s.project_id, s.clip.thumb || s.clip.preview);
  const connected = new Set(state.channels.filter((c) => c.connected).map((c) => c.id));  // the tokens table is not readable from the browser

  const card = (j) => {
    const i = ideas.get(j.idea_id);
    const run = latestRun.get(i.id);
    const title = i.video_title || j.params?.title || i.title;
    const row = scheds.find((x) => x.channel_id === j.channel_id);
    const sc = { ...DEFAULT_SCHED, ...(row || {}) };
    const targets = targetsOfSchedule(sc.channel_id ? sc : { ...sc, channel_id: connected.has(j.channel_id) ? j.channel_id : null });
    const aspect = j.params?.aspect || i.ai?.aspect || "9:16";
    const issues = [...(run?.warnings || []), ...(run?.checks || []).filter((c) => !c.ok)].length + (i.ai?.verify || []).length;
    const notes = ideaNotes(i, run);
    if (notes) notes.open = true;
    const poster = posters.get(j.project_id);
    const track = trackOf.get(j.project_id);
    const player = h("button", { class: `review-player ${aspect === "16:9" ? "wide" : aspect === "1:1" ? "square" : ""}`, type: "button", "aria-label": `Play “${title}”`, onclick: async (e) => {
      const box = e.currentTarget;
      box.disabled = true;
      const url = await videoLink(j);
      if (!url) { box.disabled = false; return; }
      box.replaceWith(h("video", { class: box.className, src: url, controls: true, autoplay: true, playsinline: true }));
    } }, poster ? h("img", { src: poster, alt: "", loading: "lazy" }) : null, h("span", { class: "review-play" }, icon("i-play")));
    const publish = h("button", { class: "btn primary", type: "button", disabled: !targets.length, text: "Publish", title: "Goes to this network's next free slot", onclick: async (e) => {
      const btn = e.currentTarget;
      if (issues && !confirm(`${issues} thing${issues === 1 ? "" : "s"} to check on this video. Publish it anyway?`)) return;
      btn.disabled = true;
      try { const r = await publishCall({ action: "queue", render_job_id: j.id, when: "next" }); toast(r.row?.slot_at ? `Queued for ${inTz(r.row.slot_at, sc.timezone)}` : "Queued"); render(); }
      catch (err) { toast(err.message); btn.disabled = false; }
    } });
    const useOpening = async (choice, btn) => {
      btn.disabled = true;
      const before = { script: i.script, ai: i.ai };
      try {
        await q(sb.from("ideas").update({ script: withOpening(i.script, choice), ai: { ...(i.ai || {}), hook_text: choice.text } }).eq("id", i.id));
        await aiCall({ action: "auto_start", idea_id: i.id, channel_id: j.channel_id, options: { aspect, ...(run?.options || {}), keep_script: true, publish: "ask" } });
        toast("Making it again with this opening: about 8 minutes"); render();
      } catch (err) {
        await q(sb.from("ideas").update(before).eq("id", i.id)).catch(() => {});
        toast(err.message); btn.disabled = false;
      }
    };
    const openings = h("div", { class: "review-hooks", hidden: true });
    const changeOpening = h("button", { class: "btn", type: "button", text: "Change opening", onclick: async (e) => {
      const btn = e.currentTarget;
      if (!openings.hidden) { openings.hidden = true; return; }
      btn.disabled = true; btn.textContent = "Writing 3 openings…";
      try {
        const out = await aiCall({ action: "hooks", idea_id: i.id });
        if (!out.hooks?.length) throw new Error("No opening came back. Try again.");
        openings.replaceChildren(
          h("div", { class: "muted small", dir: "auto" }, h("strong", { text: "Now: " }), currentOpening(i.script)),
          ...out.hooks.map((o) => h("div", { class: "review-hook" },
            h("div", { style: "min-width:0" }, h("div", { dir: "auto", text: o.line }), o.text ? h("div", { class: "muted small", dir: "auto", text: `On screen: ${o.text}` }) : null),
            h("button", { class: "btn small primary", type: "button", text: "Use this", onclick: (ev) => useOpening(o, ev.currentTarget) }))),
          h("div", { class: "muted small", text: "The video is made again with the opening you pick, in about 8 minutes. The rest of the script stays." }));
        openings.hidden = false;
      } catch (err) { toast(err.message); }
      btn.disabled = false; btn.textContent = "Change opening";
    } });
    return h("article", { class: "card review" },
      player,
      h("div", { class: "review-body" },
        h("h2", { dir: "auto", text: title }),
        h("div", { class: "idea-meta muted small" },
          h("span", { text: channelById(j.channel_id)?.title || "No network" }),
          j.duration_s ? h("span", { text: `${Math.round(j.duration_s)} s` }) : null,
          h("span", { text: ago(j.finished_at || j.created_at) }),
          aspect === "16:9" ? h("span", { class: "pill warn", text: "Long video, not a Short" }) : null,
          run && !issues ? h("span", { class: "pill ok", text: "Checks passed" }) : null),
        targets.length
          ? h("div", { class: "net-chips", "aria-label": "Where it posts" }, targets.map((x) => h("span", { class: "pill short", text: PLATFORM_NAMES[x.platform] || x.platform })))
          : h("a", { class: "small", href: `#/channel/${j.channel_id}`, text: "This network posts nowhere yet: pick its accounts" }),
        notes,
        track ? h("div", { class: "review-music muted small" }, h("span", { dir: "auto", text: `Music: ${track.title}` }),
          h("button", { class: "btn small ghost", type: "button", text: "Ban this music", onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            try {
              await q(sb.from("music_library").upsert(libraryRow(track, "banned"), { onConflict: "track_id" }));
              btn.replaceWith(h("span", { text: "Banned. Use Redo to change it on this video." }));
            } catch (err) { toast(err.message); btn.disabled = false; }
          } })) : null,
        h("div", { class: "review-acts" },
          publish,
          j.project_id ? h("a", { class: "btn", href: `#/edit/${j.project_id}?tab=publish`, text: "Edit" }) : null,
          i.script?.trim() ? changeOpening : null,
          i.script?.trim() ? h("button", { class: "btn", type: "button", text: "Translate", onclick: () => translateDialog(i, render) }) : null,
          h("button", { class: "btn", type: "button", text: "Redo", onclick: () => generateDialog([i], (started) => { if (started) render(); }) }),
          h("button", { class: "btn ghost", type: "button", text: "Reject", onclick: async () => {
            if (!confirm(`Reject “${title}”? It leaves this list and the idea is archived.`)) return;
            await q(sb.from("ideas").update({ stage: "archived" }).eq("id", i.id));
            toast("Rejected"); render();
          } })),
        openings));
  };

  return [pageHead("Review", items.length ? `${items.length} video${items.length === 1 ? "" : "s"} waiting. Watch each one, then publish, redo or reject it.` : "Finished videos wait here for your decision."),
    items.length ? h("div", { class: "review-list" }, items.map(card))
      : empty("No video is waiting for you.", h("a", { class: "btn primary small", href: "#/ideas", text: "Go to Ideas" }))];
};

// ==================================================================
// Music: the team's list of background tracks
// ==================================================================
const MUSIC_LIST_MOODS = [["dark", "Dark"], ["horror", "Horror"], ["epic", "Epic"], ["calm", "Calm"], ["sad", "Sad"], ["happy", "Happy"], ["love", "Love"], ["funny", "Funny"]];
const musicUi = { tab: "find", mood: "dark", q: "", results: null, page: 1, busy: false, error: "" };
const libraryRow = (t, status, mood) => ({ track_id: t.id, status, mood: mood || null, title: t.title, author: t.author, url: t.url, duration: t.duration, license: t.license, license_url: t.license_url, page: t.page });
const clock = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.round((s || 0) % 60)).padStart(2, "0")}`;

VIEWS.music = async () => {
  let library = await q(sb.from("music_library").select("*").order("created_at", { ascending: false }));
  const box = h("div", { class: "music-list" });
  const tabs = h("div", { class: "tabs", role: "tablist" });
  const finder = h("div", { class: "music-finder" });
  const reload = async () => { library = await q(sb.from("music_library").select("*").order("created_at", { ascending: false })); paint(); };
  const mark = async (t, status) => {
    await q(sb.from("music_library").upsert(libraryRow(t, status, status === "saved" ? musicUi.mood : null), { onConflict: "track_id" }));
    toast(status === "saved" ? "Saved" : "Banned: it won't be picked again");
    await reload();
  };
  const forget = async (id) => { await q(sb.from("music_library").delete().eq("track_id", id)); await reload(); };
  const row = (t, actions, extra) => h("article", { class: "music-row" },
    h("div", { class: "music-info" }, h("div", { class: "music-title", dir: "auto", text: t.title }),
      h("div", { class: "muted small", text: [t.author, clock(t.duration), t.license].filter(Boolean).join(" · ") }), extra || null),
    t.url ? h("audio", { src: t.url, controls: true, preload: "none" }) : null,
    h("div", { class: "music-acts" }, actions));
  const search = async (page) => {
    musicUi.busy = true; musicUi.error = ""; musicUi.page = page; paint();
    try {
      const { data, error } = await sb.functions.invoke("studio", { body: { action: "music_search", ...(musicUi.q ? { q: musicUi.q } : { mood: musicUi.mood }), page } });
      if (error || data?.error) throw new Error(data?.error || "The music search isn't responding right now.");
      musicUi.results = page > 1 ? [...(musicUi.results || []), ...(data.results || [])] : data.results || [];
    } catch (e) { musicUi.error = e.message; }
    musicUi.busy = false; paint();
  };
  function paint() {
    const saved = library.filter((x) => x.status === "saved");
    const banned = library.filter((x) => x.status === "banned");
    tabs.replaceChildren(...[["find", "Find music"], ["saved", `Saved ${saved.length}`], ["banned", `Banned ${banned.length}`]].map(([k, label]) =>
      h("button", { type: "button", role: "tab", "aria-selected": String(musicUi.tab === k), text: label, onclick: () => { musicUi.tab = k; paint(); } })));
    finder.hidden = musicUi.tab !== "find";
    if (musicUi.tab === "saved") {
      box.replaceChildren(...(saved.length ? saved.map((x) => row({ ...x, id: x.track_id }, [h("button", { class: "btn small ghost", type: "button", text: "Remove", onclick: () => forget(x.track_id) })],
        x.mood ? h("span", { class: "pill short", text: MUSIC_LIST_MOODS.find(([m]) => m === x.mood)?.[1] || x.mood }) : null))
        : [empty("Nothing saved yet. Tracks you save are used first for videos of that mood.")]));
      return;
    }
    if (musicUi.tab === "banned") {
      box.replaceChildren(...(banned.length ? banned.map((x) => row({ ...x, id: x.track_id }, [h("button", { class: "btn small ghost", type: "button", text: "Allow again", onclick: () => forget(x.track_id) })]))
        : [empty("Nothing banned. A track you ban is never picked again.")]));
      return;
    }
    const known = new Map(library.map((x) => [x.track_id, x.status]));
    const shown = (musicUi.results || []).filter((t) => known.get(t.id) !== "banned");
    box.replaceChildren(
      ...(musicUi.error ? [h("p", { class: "small idea-error", role: "alert", text: musicUi.error })] : []),
      ...(shown.length ? shown.map((t) => row(t, known.get(t.id) === "saved" ? [h("span", { class: "pill ok", text: "Saved" })]
        : [h("button", { class: "btn small primary", type: "button", text: "Save", onclick: () => mark(t, "saved") }), h("button", { class: "btn small ghost", type: "button", text: "Ban", onclick: () => mark(t, "banned") })]))
        : musicUi.busy ? [] : [empty("No track found. Try another mood or word.")]),
      ...(musicUi.busy ? [h("div", { class: "muted small", role: "status", text: "Searching…" })] : shown.length ? [h("button", { class: "btn small", type: "button", text: "Show more", onclick: () => search(musicUi.page + 1) })] : []));
  }
  const words = h("input", { class: "field", type: "search", placeholder: "Or a word, e.g. piano", "aria-label": "Search by word", value: musicUi.q, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); musicUi.q = e.target.value.trim(); search(1); } } });
  const moods = h("div", { class: "chips-tabs", role: "group", "aria-label": "Mood" }, MUSIC_LIST_MOODS.map(([m, label]) => h("button", { type: "button", class: "chip-tab", "aria-pressed": String(musicUi.mood === m), text: label, onclick: (e) => {
    musicUi.mood = m; musicUi.q = ""; words.value = "";
    moods.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true");
    search(1);
  } })));
  finder.append(moods, h("div", { class: "row" }, words, h("button", { class: "btn", type: "button", text: "Search", onclick: () => { musicUi.q = words.value.trim(); search(1); } })),
    h("div", { class: "muted small", text: "Only instrumental tracks you can use for free, with credit. Saved tracks go under the mood selected above." }));
  paint();
  if (!musicUi.results) search(1);
  return [pageHead("Music", "Your background tracks: save the ones you like and ban the ones you don't."), tabs, finder, box];
};

// ==================================================================
// Results: every published video, all networks together
// ==================================================================
const resultsUi = { days: 30, sort: "best" };
VIEWS.results = async () => {
  const [videos, posts, watched] = await Promise.all([
    q(sb.from("v_own_video_latest").select("*").order("published_at", { ascending: false }).limit(1000)),
    q(sb.from("publish_queue").select("youtube_video_id,idea_id").not("youtube_video_id", "is", null).not("idea_id", "is", null).limit(1000)),
    q(sb.from("own_video_daily").select("youtube_video_id,avg_view_pct,day").not("avg_view_pct", "is", null).order("day", { ascending: false }).limit(3000)),
  ]);
  const ideaIds = [...new Set(posts.map((p) => p.idea_id))];
  const ideas = new Map((ideaIds.length ? await q(sb.from("ideas").select("id,title,video_title,script,channel_id").in("id", ideaIds)) : []).map((i) => [i.id, i]));
  const ideaOf = new Map(posts.map((p) => [p.youtube_video_id, ideas.get(p.idea_id)]));
  const pctOf = new Map(); for (const w of watched) if (!pctOf.has(w.youtube_video_id)) pctOf.set(w.youtube_video_id, Number(w.avg_view_pct));
  const summary = h("div", { class: "result-summary" });
  const hero = h("div", {});
  const list = h("div", { class: "result-list" });
  const sorts = { best: (a, b) => (b.vs_baseline ?? -1) - (a.vs_baseline ?? -1) || (b.views ?? 0) - (a.views ?? 0), views: (a, b) => (b.views ?? 0) - (a.views ?? 0), watched: (a, b) => (pctOf.get(b.youtube_video_id) ?? -1) - (pctOf.get(a.youtube_video_id) ?? -1), newest: (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) };
  const watchUrl = (v) => `https://www.youtube.com/watch?v=${v.youtube_video_id}`;
  const thumb = (v) => h("a", { class: "result-thumb", href: watchUrl(v), target: "_blank", rel: "noopener", "aria-label": `Watch “${v.title}” on YouTube` },
    v.thumbnail_url ? h("img", { src: v.thumbnail_url, alt: "", loading: "lazy" }) : icon("i-play"));
  const network = (v) => {
    const ch = channelById(v.channel_id);
    return h("span", { class: "result-network" }, ch?.thumbnail_url ? h("img", { src: ch.thumbnail_url, alt: "", loading: "lazy" }) : null, h("span", { text: ch?.title || "" }));
  };
  const translate = (v, primary) => {
    const idea = ideaOf.get(v.youtube_video_id);
    return idea?.script?.trim() ? h("button", { class: `btn small${primary ? " primary" : " ghost"}`, type: "button", text: "Translate", onclick: () => translateDialog(idea, () => {}) }) : null;
  };
  const level = (m) => (m === null || m === undefined ? "none" : m >= 1.5 ? "up" : m >= 1 ? "even" : "down");
  const stat = (label, value, title) => h("div", { class: "result-stat", title: title || null }, h("strong", { text: value }), h("span", { text: label }));
  const WATCHED_HELP = "Average share of the video people watch. Above 100% means they watch it again.";
  function paint() {
    const since = resultsUi.days ? Date.now() - resultsUi.days * 864e5 : 0;
    const inPeriod = videos.filter((v) => Date.parse(v.published_at) >= since && (state.channel === "all" || v.channel_id === state.channel));
    const top = [...inPeriod].sort(sorts.best)[0];
    const shown = inPeriod.filter((v) => v !== top).sort(sorts[resultsUi.sort]);
    const total = inPeriod.reduce((n, v) => n + Number(v.views || 0), 0);
    const scale = Math.max(2, ...inPeriod.map((v) => Number(v.vs_baseline) || 0));
    const hasWatched = inPeriod.some((v) => pctOf.has(v.youtube_video_id));
    list.classList.toggle("has-watched", hasWatched);
    summary.replaceChildren(stat(inPeriod.length === 1 ? "video" : "videos", fmtc(inPeriod.length)), stat("views", fmtc(total)),
      stat("above their usual", fmtc(inPeriod.filter((v) => Number(v.vs_baseline) >= 1).length)));
    const performance = (v) => {
      const m = v.vs_baseline === null || v.vs_baseline === undefined ? null : Number(v.vs_baseline);
      return h("div", { class: "result-perf", "data-level": level(m), title: "Views compared with this network's usual video" },
        h("span", { class: "result-perf-value", text: m === null ? "—" : `${m.toFixed(1)}×` }),
        h("span", { class: "result-perf-track" }, h("span", { class: "result-perf-mark", style: `left:${(1 / scale) * 100}%` }), m === null ? null : h("span", { class: "result-perf-fill", style: `width:${Math.min(100, (m / scale) * 100)}%` })));
    };
    hero.replaceChildren(...(top ? [h("article", { class: "result-hero" },
      thumb(top),
      h("div", { class: "result-hero-body" },
        h("div", { class: "eyebrow", text: "Best video" }),
        h("a", { class: "result-hero-title", dir: "auto", href: watchUrl(top), target: "_blank", rel: "noopener", text: top.title }),
        h("div", { class: "result-meta" }, network(top), h("span", { text: ago(top.published_at) })),
        h("div", { class: "result-hero-figures" },
          h("div", { class: "result-hero-mult", "data-level": level(top.vs_baseline === null ? null : Number(top.vs_baseline)) }, h("strong", { text: top.vs_baseline === null || top.vs_baseline === undefined ? "—" : `${Number(top.vs_baseline).toFixed(1)}×` }), h("span", { text: "its usual views" })),
          stat("views", fmtc(top.views)), stat("likes", fmtc(top.likes)),
          ...(pctOf.has(top.youtube_video_id) ? [stat("watched", `${Math.round(pctOf.get(top.youtube_video_id))}%`, WATCHED_HELP)] : [])),
        translate(top, true)))] : []));
    list.replaceChildren(...(shown.length ? shown.map((v) => h("article", { class: "result-row" },
      thumb(v),
      h("div", { class: "result-main" },
        h("a", { class: "result-title", dir: "auto", href: watchUrl(v), target: "_blank", rel: "noopener", text: v.title }),
        h("div", { class: "result-meta" }, network(v), h("span", { text: ago(v.published_at) }))),
      stat("views", fmtc(v.views)),
      stat("likes", fmtc(v.likes)),
      ...(hasWatched ? [stat("watched", pctOf.has(v.youtube_video_id) ? `${Math.round(pctOf.get(v.youtube_video_id))}%` : "—", WATCHED_HELP)] : []),
      performance(v),
      h("div", { class: "result-action" }, translate(v, false))))
      : top ? [] : [empty("No published video in this period. Try a longer one.")]));
  }
  const periods = h("div", { class: "seg", role: "group", "aria-label": "Period" }, [[7, "7 days"], [30, "30 days"], [90, "90 days"], [0, "All"]].map(([d, label]) =>
    h("button", { type: "button", "aria-pressed": String(resultsUi.days === d), text: label, onclick: (e) => {
      resultsUi.days = d; periods.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true"); paint();
    } })));
  const sort = h("select", { class: "field idea-sort", "aria-label": "Sort", onchange: (e) => { resultsUi.sort = e.target.value; paint(); } },
    [["best", "Best vs usual"], ["views", "Most views"], ["watched", "Most watched"], ["newest", "Newest"]].map(([v, t]) => h("option", { value: v, selected: resultsUi.sort === v, text: t })));
  paint();
  return [pageHead("Results", "How each video did on YouTube. TikTok and Instagram aren't counted yet.", periods, sort), summary, hero, list];
};

// ==================================================================
// Long to Shorts: a long video becomes 1-3 Shorts you review scene by scene
// ==================================================================
const CLIP_LIVE = ["uploading", "queued", "downloading", "transcribing", "finding"];
const CLIP_STATUS = { uploading: ["info", "Uploading"], queued: ["info", "Starting"], downloading: ["info", "Getting the video"], transcribing: ["info", "Transcribing"],
  finding: ["info", "Finding moments"], ready: ["ok", "Ready to review"], failed: ["crit", "Failed"] };
const CROPS = [["stack", "Stream: camera on top, game below"], ["face", "Follow face"], ["center", "Centre"], ["left", "Left"], ["right", "Right"], ["fit", "Whole frame"]];
const CLIP_LENGTHS = [["20-35", "Short (20–35 s)"], ["30-50", "Medium (30–50 s)"], ["45-60", "Long (45–60 s)"], ["50-90", "Up to 90 s"]];
const CLIP_LANGS = [["auto", "Detect language"], ["en", "English"], ["es", "Spanish"], ["fr", "French"], ["de", "German"], ["ar", "Arabic"], ["pt", "Portuguese"], ["it", "Italian"]];
const tc = (t) => { t = Math.max(0, Number(t) || 0); const m = Math.floor(t / 60); return `${m}:${(t % 60).toFixed(1).padStart(4, "0")}`; };

async function clipperCall(body) {
  const { data, error } = await sb.functions.invoke("clipper", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Re-render only when a status or progress changed, so edits on the page aren't thrown away. */
function watchClipper(signature) {
  let last = null;
  state.timer = setInterval(async () => {
    try { const now = await signature(); if (last !== null && now !== last) render(); last = now; } catch { /* next tick */ }
  }, 7000);
}

/** Upload straight from the browser to the VDS, in 16 MB pieces, with the SHA-256 the VDS checks at the end. */
async function uploadToServer(file, putUrl, onProgress) {
  const { createSHA256 } = await import("https://cdn.jsdelivr.net/npm/hash-wasm@4.11.0/+esm");
  const hasher = await createSHA256();
  const CH = 16 * 1024 * 1024;
  for (let o = 0; o < file.size; o += CH) hasher.update(new Uint8Array(await file.slice(o, o + CH).arrayBuffer()));
  const sha = hasher.digest("hex");
  let offset = 0, tries = 0;
  while (offset < file.size || file.size === 0) {
    const chunk = file.slice(offset, offset + CH);
    const last = offset + chunk.size >= file.size;
    const extra = new URLSearchParams({ offset: String(offset) });
    if (offset === 0) extra.set("reset", "1");
    if (last) { extra.set("final", "1"); extra.set("size", String(file.size)); extra.set("sha256", sha); }
    let r;
    try { r = await fetch(`${putUrl}&${extra}`, { method: "PUT", body: chunk }); }
    catch { if (++tries > 4) throw new Error("Your server refused the upload from the browser. Ask for media.php to be updated on the server (see README), or paste a Google Drive / Dropbox link instead."); continue; }
    if (r.status === 409) { offset = Number(r.headers.get("x-offset") || 0); continue; }
    if (!r.ok) throw new Error(`Upload failed (${r.status}): ${(await r.text()).slice(0, 160)}`);
    offset += chunk.size; tries = 0;
    onProgress(Math.round((offset / file.size) * 100));
    if (last) return;
  }
}

VIEWS.clipper = async (route) => (route.id ? clipperSource(route.id) : clipperHome());

async function clipperHome() {
  const sources = await q(sb.from("clip_sources").select("id,title,status,progress,step,error,run_url,duration_s,created_at,settings").order("created_at", { ascending: false }).limit(50));
  const counts = sources.length ? await q(sb.from("clips").select("source_id,status").in("source_id", sources.map((x) => x.id))) : [];
  const link = h("input", { class: "field", id: "cl-link", type: "url", placeholder: "Google Drive, Dropbox or direct .mp4 link", autocomplete: "off" });
  const title = h("input", { class: "field", id: "cl-title", placeholder: "e.g. Podcast #12 with Sara", maxlength: 120 });
  const net = h("select", { class: "field", id: "cl-net" }, h("option", { value: "", text: "Choose later" }),
    state.channels.map((c) => h("option", { value: c.id, selected: state.channel === c.id, text: c.title })));
  let count = 3;
  const countSeg = h("div", {});
  const pickCount = (v) => { count = v; countSeg.replaceChildren(seg([[1, "1"], [2, "2"], [3, "3"]], count, pickCount, "How many Shorts")); };
  pickCount(3);
  const length = h("select", { class: "field", id: "cl-len" }, CLIP_LENGTHS.map(([v, t]) => h("option", { value: v, selected: v === "30-50", text: t })));
  const lang = h("select", { class: "field", id: "cl-lang" }, CLIP_LANGS.map(([v, t]) => h("option", { value: v, text: t })));
  const layout = h("select", { class: "field", id: "cl-layout" }, [["auto", "Automatic"], ["stream", "Stream: camera on top, game below"], ["single", "One picture (no split)"]].map(([v, t]) => h("option", { value: v, text: t })));
  const settings = () => { const [min_s, max_s] = length.value.split("-").map(Number); return { count, min_s, max_s, language: lang.value, channel_id: net.value || null, layout: layout.value }; };
  const fld = (id, label, el) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el);
  const status = h("p", { class: "muted small", style: "margin:0", hidden: true });
  const start = h("button", { class: "btn primary", type: "submit", text: "Find the Shorts" });
  const fileIn = h("input", { type: "file", accept: "video/*", hidden: true, onchange: async () => {
    const f = fileIn.files[0]; if (!f) return;
    if (f.size > 5 * 1024 ** 3) return toast("Files up to 5 GB");
    start.disabled = upBtn.disabled = true; status.hidden = false; status.textContent = "Preparing the upload…";
    try {
      const r = await clipperCall({ action: "upload_start", title: title.value.trim() || f.name.replace(/\.[^.]+$/, ""), settings: settings(), size: f.size });
      await uploadToServer(f, r.put_url, (pct) => { status.textContent = `Uploading to your server: ${pct}%`; });
      await clipperCall({ action: "uploaded", source_id: r.source_id });
      go(`#/clipper/${r.source_id}`);
    } catch (e) { toast(e.message); status.textContent = e.message; start.disabled = upBtn.disabled = false; }
  } });
  const upBtn = h("button", { class: "btn", type: "button", text: "Upload a file", onclick: () => fileIn.click() });
  const form = h("form", { class: "card clip-form", onsubmit: async (e) => {
    e.preventDefault();
    if (!link.value.trim()) return toast("Paste a link to the video file, or upload it");
    start.disabled = true;
    try { const r = await clipperCall({ action: "start", title: title.value.trim(), source_url: link.value.trim(), settings: settings() }); go(`#/clipper/${r.source_id}`); }
    catch (err) { toast(err.message); start.disabled = false; }
  } },
    h("h2", { text: "New long video" }),
    h("div", { class: "form-grid" }, fld("cl-link", "Video link", link), fld("cl-title", "Name", title)),
    h("div", { class: "form-grid" }, fld("cl-net", "For network", net), h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "How many Shorts" }), countSeg), fld("cl-len", "Length", length), fld("cl-lang", "Language spoken", lang), fld("cl-layout", "Layout", layout)),
    h("div", { class: "row" }, start, upBtn, fileIn, h("span", { class: "muted small", text: "Your own videos only. YouTube, TikTok and Twitch links aren't supported." })),
    status);

  const row = (x) => {
    const [cls, label] = CLIP_STATUS[x.status] || ["info", x.status];
    const n = counts.filter((c) => c.source_id === x.id && c.status !== "discarded").length;
    const done = counts.filter((c) => c.source_id === x.id && c.status === "done").length;
    return h("a", { class: "listrow link", href: `#/clipper/${x.id}`, style: "align-items:flex-start" },
      h("span", { class: `pill ${cls}`, text: label }),
      h("div", { style: "flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:4px" },
        h("div", { style: "font-weight:500", text: x.title }),
        h("div", { class: "muted small", text: [x.duration_s ? `${Math.round(x.duration_s / 60)} min` : null, n ? `${n} Short${n > 1 ? "s" : ""}${done ? `, ${done} rendered` : ""}` : null, channelById(x.settings?.channel_id)?.title, ago(x.created_at)].filter(Boolean).join(" · ") }),
        CLIP_LIVE.includes(x.status) ? [bar(x.progress || 2, "var(--action)"), h("span", { class: "muted small", text: x.step || "" })] : null,
        x.status === "failed" && x.error ? h("span", { class: "down small", text: x.error }) : null));
  };
  if (sources.some((x) => CLIP_LIVE.includes(x.status))) watchClipper(async () => JSON.stringify(await q(sb.from("clip_sources").select("status,progress").in("id", sources.filter((x) => CLIP_LIVE.includes(x.status)).map((x) => x.id)))));
  return [pageHead("Long to Shorts", "Give it a long video: it transcribes it, finds the scenes and proposes the best Shorts. You review each scene, then render."),
    form,
    h("section", { class: "card" }, h("h2", { text: "Long videos" }), sources.length ? sources.map(row) : empty("Nothing yet. Add your first long video above."))];
}

async function clipperSource(id) {
  const [src] = await q(sb.from("clip_sources").select("*").eq("id", id));
  if (!src) return [pageHead("Long to Shorts"), empty("This long video was deleted.", h("a", { class: "btn", href: "#/clipper", text: "Back" }))];
  const clips = await q(sb.from("clips").select("*").eq("source_id", id).neq("status", "discarded").order("idx"));
  const links = src.proxy_path || clips.length ? (await clipperCall({ action: "links", source_id: id }).catch(() => ({ links: {} }))).links || {} : {};
  const voicePaths = [...new Set(clips.flatMap((c) => (c.scenes || []).map((s) => s.voice_path).filter(Boolean)))];
  if (voicePaths.length) {
    const { data } = await sb.storage.from("renders").createSignedUrls(voicePaths, 6 * 3600);
    for (const x of data || []) if (x.signedUrl) links[`renders:${x.path}`] = x.signedUrl;
  }
  const words = src.words || [];
  const [cls, label] = CLIP_STATUS[src.status] || ["info", src.status];
  const head = pageHead(src.title, [src.duration_s ? `${Math.round(src.duration_s / 60)} min` : null, src.language ? src.language.toUpperCase() : null, ago(src.created_at)].filter(Boolean).join(" · "),
    h("a", { class: "btn ghost", href: "#/clipper", text: "← All long videos" }),
    src.status === "failed" || src.status === "ready" ? h("button", { class: "btn", type: "button", text: src.status === "failed" ? "Try again" : "Find Shorts again", onclick: async (e) => {
      if (src.status === "ready" && !confirm("Find new Shorts? The ones not rendered yet are replaced.")) return;
      e.currentTarget.disabled = true;
      try { await clipperCall({ action: "retry", source_id: id }); render(); } catch (err) { toast(err.message); e.currentTarget.disabled = false; }
    } }) : null);
  watchClipper(async () => {
    const [s] = await q(sb.from("clip_sources").select("status,progress,step").eq("id", id));
    const c = await q(sb.from("clips").select("id,status,voice_state").eq("source_id", id));
    return JSON.stringify([s, c]);
  });
  if (src.status !== "ready") {
    return [head, h("section", { class: "card" },
      h("div", { class: "row" }, h("span", { class: `pill ${cls}`, text: label }), src.run_url ? h("a", { class: "small", href: src.run_url, target: "_blank", rel: "noopener", text: "Log" }) : null),
      CLIP_LIVE.includes(src.status) ? [bar(src.progress || 2, "var(--action)", true), h("p", { class: "muted", text: src.step || "Working…" }),
        h("p", { class: "muted small", text: "A 30-minute video takes about 10 minutes, a 1-hour one about 20–30. You can leave this page: it carries on." })] : null,
      src.status === "failed" ? h("pre", { class: "err", text: src.error || "Something went wrong." }) : null)];
  }
  if (!clips.length) return [head, empty("No Shorts left for this video.", null)];
  const waiting = clips.filter((c) => c.status === "draft" || c.status === "failed");
  const renderAll = waiting.length > 1 ? h("section", { class: "card clip-all" },
    h("div", {}, h("b", { text: `${waiting.length} Shorts not rendered yet` }),
      h("p", { class: "muted small", style: "margin:2px 0 0", text: "Check each one below, then render them together. Each takes about 2–6 minutes, at the same time." })),
    h("button", { class: "btn primary", type: "button", text: `Render all ${waiting.length}`, onclick: async (e) => {
      const btn = e.currentTarget;
      const fresh = await q(sb.from("clips").select("id,idx,channel_id,scenes,status").in("id", waiting.map((c) => c.id)));
      const ready = [], skipped = [];
      for (const c of fresh.sort((a, b) => a.idx - b.idx)) {
        const n = clips.findIndex((x) => x.id === c.id) + 1;
        const sc = c.scenes || [];
        if (!["draft", "failed"].includes(c.status)) continue;
        if (!c.channel_id) skipped.push(`Short ${n}: pick a network`);
        else if (!sc.length) skipped.push(`Short ${n}: no scenes`);
        else if (sc.some((s) => s.kind === "narrator" && !(s.text || "").trim())) skipped.push(`Short ${n}: a narrator line is empty`);
        else ready.push(c);
      }
      if (!ready.length) return toast(skipped.join(" · ") || "Nothing to render");
      if (!confirm(`Render ${ready.length} Short${ready.length > 1 ? "s" : ""}?${skipped.length ? `\n\nNot rendered:\n${skipped.join("\n")}` : ""}`)) return;
      btn.disabled = true;
      const failed = [];
      for (const c of ready) { try { await clipperCall({ action: "render", clip_id: c.id }); } catch (err) { failed.push(err.message); } }
      toast(failed.length ? `Started ${ready.length - failed.length}, ${failed.length} failed: ${failed[0]}` : `Rendering ${ready.length} Short${ready.length > 1 ? "s" : ""}: about 2–6 minutes`);
      render();
    } })) : null;
  return [head, renderAll, ...clips.map((c, n) => clipCard(c, n, src, words, links))];
}

const NARRATOR_WPS = 2.6;  // words per second, to estimate a narrator line before it's rendered
const voiceFits = (s) => !!s.voice_path && s.voice_text === (s.text || "").trim();
const sceneSeconds = (s) => (s.kind === "narrator" ? (voiceFits(s) && s.voice_duration ? Number(s.voice_duration) + 0.25 : Math.max(1.5, (s.text || "").trim().split(/\s+/).filter(Boolean).length / NARRATOR_WPS + 0.4)) : Math.max(0, s.end - s.start));
const edgeVoices = (lang) => (VOICES[lang] || VOICES.en).filter(([v]) => !v.startsWith("supertonic"));

/** Frames of the long video's small preview, drawn in the browser (one hidden player, one frame at a time). */
const frameGrabbers = new Map();
function frameGrabber(url) {
  if (!url) return null;
  if (frameGrabbers.has(url)) return frameGrabbers.get(url);
  const v = h("video", { src: url, preload: "auto", playsinline: true });
  v.muted = true;
  const queue = [];
  let busy = false;
  const next = () => {
    if (busy || !queue.length) return;
    const job = queue.shift();
    if (!job.canvas.isConnected && performance.now() - job.at > 1500) { next(); return; }  // gone from the page
    busy = true;
    const done = () => {
      v.removeEventListener("seeked", onSeek);
      clearTimeout(timer);
      busy = false; next();
    };
    const onSeek = () => {
      try {
        const cw = job.canvas.width, ch = job.canvas.height, vw = v.videoWidth || 16, vh = v.videoHeight || 9;
        const ctx = job.canvas.getContext("2d");
        const s = Math.max(cw / vw, ch / vh);
        ctx.drawImage(v, (cw - vw * s) / 2, (ch - vh * s) / 2, vw * s, vh * s);
        job.canvas.classList.add("ready");
      } catch { /* leave it blank */ }
      done();
    };
    const timer = setTimeout(done, 8000);
    v.addEventListener("seeked", onSeek);
    v.currentTime = Math.max(0.05, job.t);
  };
  const api = {
    draw(t, canvas, urgent = false) {
      const job = { t, canvas, at: performance.now() };
      urgent ? queue.unshift(job) : queue.push(job);
      setTimeout(() => (v.readyState >= 1 ? next() : v.addEventListener("loadedmetadata", next, { once: true })), 0);
    },
    clear() { queue.length = 0; },
  };
  frameGrabbers.set(url, api);
  return api;
}
const frameCanvas = (cls = "clip-frame") => h("canvas", { class: cls, width: 320, height: 180 });

async function footageSearch(q, kind) {
  const { data, error } = await sb.functions.invoke("studio", { body: { action: "search", q, kind, aspect: "9:16" } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data?.results || [];
}

// ---- 9:16 preview of a Short before rendering: crop, hook, word-by-word captions, narrator (browser voice), stock footage
const CAP_ARABIC = /[؀-ۿݐ-ݿ]/;
function captionGroups(timed) {
  const groups = [];
  for (const w of timed) {
    const g = groups[groups.length - 1];
    const len = g ? g.reduce((n, x) => n + x[2].length + 1, 0) : 0;
    if (!g || g.length >= 3 || len + w[2].length > 18 || w[0] - g[g.length - 1][1] > 0.5 || /[.!?…،؟,]$/.test(g[g.length - 1][2])) groups.push([w]);
    else g.push(w);
  }
  return groups;
}
function narratorWords(text, dur) {
  const ws = (text || "").trim().split(/\s+/).filter(Boolean);
  const chars = ws.reduce((n, w) => n + w.length + 1, 0) || 1;
  const span = Math.max(0.5, dur - 0.4);
  let t = 0;
  return ws.map((w) => { const d = ((w.length + 1) / chars) * span; const out = [t, t + d, w]; t += d; return out; });
}
function browserVoice(lang) {
  const all = window.speechSynthesis?.getVoices?.() || [];
  return all.find((v) => v.lang?.toLowerCase().startsWith(lang) && /natural|neural|google|premium|enhanced/i.test(v.name)) || all.find((v) => v.lang?.toLowerCase().startsWith(lang)) || null;
}

function clipPreview({ getScenes, src, words, links, getHook, getLang, getVoice, onScene }) {
  const vo = new Audio();
  const proxyUrl = links[src.proxy_path] || "";
  const vid = h("video", { class: "cp-src", playsinline: true, preload: "auto", src: proxyUrl });
  const stockV = h("video", { class: "cp-layer", playsinline: true, loop: true, hidden: true });
  stockV.muted = true;
  const stockI = h("img", { class: "cp-layer cp-photo", alt: "", hidden: true });
  const bg = h("img", { class: "cp-bg", alt: "", hidden: true });
  const hookEl = h("div", { class: "cp-hook", hidden: true });
  const capEl = h("div", { class: "cp-cap" });
  const big = h("button", { class: "cp-big", type: "button", "aria-label": "Play the preview" }, icon("i-play"));
  const fill = h("div", { class: "cp-fill" });
  const ticks = h("div", { class: "cp-ticks" });
  const timeEl = h("span", { class: "mono small muted", text: "0:00" });
  const toggle = h("button", { class: "btn small", type: "button", text: "▶ Play" });
  const track = h("div", { class: "cp-track", role: "slider", "aria-label": "Position in the Short", tabindex: "0" }, ticks, fill);
  const phone = h("div", { class: "cp-phone" }, bg, vid, stockV, stockI, hookEl, capEl, big);
  let items = [], total = 0, i = -1, playing = false, single = false, clockStart = 0, raf = 0, words_ = [], groups = [];

  const timeline = () => {
    let t = 0;
    items = getScenes().map((s) => {
      const dur = s.kind === "narrator" ? sceneSeconds(s) : Math.max(0.3, s.end - s.start);
      const it = { s, dur, t0: t }; t += dur; return it;
    });
    total = t;
    ticks.replaceChildren(...items.slice(1).map((it) => h("span", { style: `left:${(it.t0 / (total || 1)) * 100}%` })));
  };
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const usesSource = (s) => !s.footage?.url || s.kind !== "narrator" || Number(s.under || 0) > 0;
  const local = () => {
    const it = items[i]; if (!it) return 0;
    const wall = (performance.now() - clockStart) / 1000;
    // follow the video's own clock (keeps captions on the words) unless it hasn't reached the scene yet or stalls
    const own = vid.currentTime - it.s.start;
    return !it.s.footage?.url && !vid.paused && vid.readyState >= 2 && own > -0.3 && Math.abs(own - wall) < 1.5 ? Math.max(0, own) : wall;
  };
  const stopMedia = () => { vid.pause(); stockV.pause(); vo.pause(); try { speechSynthesis.cancel(); } catch { /* no speech */ } };

  function show(k) {
    const it = items[k]; if (!it) return;
    const s = it.s, fo = s.footage?.url ? s.footage : null, narr = s.kind === "narrator";
    i = k; onScene?.(k);
    stopMedia();
    phone.classList.toggle("fit", !fo && s.crop === "fit");
    vid.dataset.crop = s.crop || "center";
    vid.hidden = !!fo;
    bg.hidden = !(!fo && s.crop === "fit" && s.thumb && links[s.thumb]);
    if (!bg.hidden) bg.src = links[s.thumb];
    stockV.hidden = !(fo && fo.type !== "image");
    stockI.hidden = !(fo && fo.type === "image");
    if (fo && fo.type !== "image") { if (stockV.dataset.u !== fo.preview) { stockV.src = fo.preview || fo.url; stockV.dataset.u = fo.preview; } stockV.currentTime = 0; stockV.play().catch(() => {}); }
    if (fo && fo.type === "image") { stockI.src = fo.preview || fo.url; stockI.style.animation = "none"; void stockI.offsetWidth; stockI.style.animation = `cp-push ${it.dur}s linear forwards`; }
    if (usesSource(s) && proxyUrl) {
      vid.currentTime = s.start;
      vid.muted = narr && !Number(s.under || 0);
      vid.volume = narr ? Math.min(1, Number(s.under || 0) * 2) : 1;
      vid.play().catch(() => {});
    }
    const real = narr ? getVoice?.(s) : null;
    if (real) { vo.src = real.url; vo.currentTime = 0; vo.play().catch(() => {}); }
    else if (narr && (s.text || "").trim() && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(s.text.trim());
      const lang = getLang(); u.lang = lang; const v = browserVoice(lang); if (v) u.voice = v;
      setTimeout(() => { if (playing && i === k) speechSynthesis.speak(u); }, 60);  // Chrome drops a line spoken right after cancel()
    }
    words_ = narr ? (real?.words?.length ? real.words.map((w) => [Number(w[0]), Number(w[1]), String(w[2])]) : narratorWords(s.text, it.dur))
      : words.filter((w) => w[0] >= s.start - 0.05 && w[0] < s.end).map((w) => [w[0] - s.start, Math.min(w[1], s.end) - s.start, w[2]]);
    groups = captionGroups(words_);
    clockStart = performance.now();
  }

  function paintCaption(t) {
    const g = groups.find((gr, n) => t >= gr[0][0] - 0.02 && t < (groups[n + 1]?.[0][0] ?? gr[gr.length - 1][1] + 0.12));
    if (!g) { capEl.replaceChildren(); return; }
    const arabic = g.some((w) => CAP_ARABIC.test(w[2]));
    capEl.dir = arabic ? "rtl" : "ltr";
    capEl.classList.toggle("ar", arabic);
    const on = g.findIndex((w, n) => t >= w[0] && t < (g[n + 1]?.[0] ?? 1e9));
    capEl.replaceChildren(...g.map((w, n) => h("span", { class: n === on ? "on" : "", text: arabic ? w[2] : w[2].toUpperCase() })));
  }

  function tick() {
    raf = 0;
    if (!phone.isConnected) { stop(); return; }
    if (!playing) return;
    const it = items[i];
    if (!it) { stop(); return; }
    const t = local();
    if (t >= it.dur) {
      if (single || i + 1 >= items.length) { stop(true); return; }
      show(i + 1);
    } else {
      paintCaption(t);
      const g = it.t0 + Math.max(0, t);
      const hook = (getHook() || "").trim();
      hookEl.hidden = !(hook && g < 3.2);
      if (!hookEl.hidden) { hookEl.textContent = CAP_ARABIC.test(hook) ? hook : hook.toUpperCase(); hookEl.dir = "auto"; }
      fill.style.width = `${Math.min(100, (g / (total || 1)) * 100)}%`;
      timeEl.textContent = `${fmt(g)} / ${fmt(total)}`;
    }
    raf = requestAnimationFrame(tick);
  }
  function play(k = 0, one = false) {
    if (!proxyUrl) return toast("The preview isn't ready");
    timeline();
    if (!items.length) return;
    if (clipPreview.active && clipPreview.active !== api) clipPreview.active.stop();
    clipPreview.active = api;
    single = one; playing = true;
    phone.classList.add("playing"); toggle.textContent = "❚❚ Pause";
    show(Math.max(0, Math.min(k, items.length - 1)));
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function stop(ended = false) {
    playing = false; stopMedia();
    if (raf) cancelAnimationFrame(raf); raf = 0;
    phone.classList.remove("playing"); toggle.textContent = "▶ Play"; hookEl.hidden = true;
    if (ended) { capEl.replaceChildren(); onScene?.(-1); i = -1; fill.style.width = "0%"; }
  }
  toggle.addEventListener("click", () => (playing ? stop() : play(i > 0 ? i : 0)));
  big.addEventListener("click", () => (playing ? stop() : play(i > 0 ? i : 0)));
  phone.addEventListener("click", (e) => { if (e.target === phone || e.target === vid || e.target.classList.contains("cp-layer")) playing ? stop() : play(i > 0 ? i : 0); });
  const seekTo = (frac) => { timeline(); const t = frac * total; const k = items.findIndex((it) => t >= it.t0 && t < it.t0 + it.dur); play(k < 0 ? items.length - 1 : k); };
  track.addEventListener("click", (e) => { const r = track.getBoundingClientRect(); seekTo((e.clientX - r.left) / r.width); });
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); play(Math.max(i, 0) + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); play(Math.max(i - 1, 0)); }
  });
  window.speechSynthesis?.getVoices?.();  // loads the voice list early
  timeline();
  timeEl.textContent = `0:00 / ${fmt(total)}`;
  const el = h("div", { class: "cp" }, phone,
    h("div", { class: "cp-bar" }, toggle, track, timeEl),
    h("p", { class: "muted small", style: "margin:0", text: "Preview. Narrator lines with a ready voice play that voice; the others use your browser's voice. “Follow face” shows the centre here: the render finds the face." }));
  const api = { el, play, stop, refresh: () => { timeline(); if (!playing) timeEl.textContent = `0:00 / ${fmt(total)}`; } };
  return api;
}

function clipCard(clip, n, src, words, links) {
  let scenes = (clip.scenes || []).map((s) => ({ kind: "original", ...s }));
  let hookIn = null, langSel = null, voiceSel = null;
  const memory = src.memory?.scenes || {};
  const voiceUrl = (s) => (voiceFits(s) && s.voice_name === (voiceSel?.value || clip.voice) && Number(s.voice_rate || 1) === Number(clip.voice_rate || 1) ? links[`renders:${s.voice_path}`] || null : null);
  const preview = clipPreview({ getScenes: () => scenes, src, words, links, getHook: () => hookIn?.value ?? clip.hook ?? "",
    getLang: () => langSel?.value || (clip.narrator_lang || src.language || "en").slice(0, 2), onScene: (k) => mark(k),
    getVoice: (s) => (voiceUrl(s) ? { url: voiceUrl(s), words: s.voice_words || [] } : null) });
  const playScene = (i, chain = false) => preview.play(i, !chain);
  const total = () => scenes.reduce((a, s) => a + sceneSeconds(s), 0);
  const totalEl = h("span", { class: "mono" });
  const list = h("ol", { class: "clip-scenes" });
  // narrator help: write the empty lines with AI from the video's memory, then the real voice is prepared
  const aiBtn = h("button", { class: "btn small primary", type: "button" });
  const narrScenes = () => scenes.filter((s) => s.kind === "narrator");
  const emptyLines = () => narrScenes().filter((s) => !(s.text || "").trim()).length;
  function setAi() {
    aiBtn.hidden = !narrScenes().length;
    if (aiBtn.disabled) return;
    const n = emptyLines();
    aiBtn.textContent = n ? `✨ Write ${n} narrator line${n > 1 ? "s" : ""} with AI` : "✨ Rewrite narrator lines with AI";
  }
  const writeLines = async (btn) => {
    const overwrite = !emptyLines();
    if (overwrite && !confirm("Rewrite every narrator line with AI? The texts below are replaced.")) return;
    clearTimeout(saveT);
    for (const b of [aiBtn, btn]) if (b) { b.disabled = true; b.textContent = "Writing… (up to a minute the first time)"; }
    try {
      const r = await clipperCall({ action: "narrator_lines", clip_id: clip.id, scenes, language: langSel.value, voice: voiceSel.value, overwrite });
      toast(r.error ? `Lines written, but the voice didn't start: ${r.error}` : `${r.written} line${r.written > 1 ? "s" : ""} written. The voice is being prepared: about 1 minute`);
      render();
    } catch (err) { toast(err.message); aiBtn.disabled = false; setAi(); drawScenes(); }
  };
  aiBtn.addEventListener("click", () => writeLines(null));
  const makeVoices = async (btn) => {
    clearTimeout(saveT);
    if (btn) btn.disabled = true;
    try {
      await q(sb.from("clips").update({ scenes, voice: voiceSel.value, narrator_lang: langSel.value, voice_rate: Number(clip.voice_rate || 1) }).eq("id", clip.id));
      await clipperCall({ action: "voice", clip_id: clip.id });
      toast("Preparing the voice: about 1 minute"); render();
    } catch (err) { toast(err.message); if (btn) btn.disabled = false; }
  };
  const voiceState = clip.voice_state === "working" ? h("p", { class: "muted small", style: "margin:0", text: "Preparing the narrator voice… it plays in the preview when it's ready." })
    : clip.voice_state === "failed" && clip.voice_error ? h("p", { class: "down small", style: "margin:0", text: `Narrator voice failed: ${clip.voice_error}` }) : null;
  function voiceLine(s) {
    if (!(s.text || "").trim()) {
      const n = emptyLines();
      return h("div", { class: "row small clip-voice" },
        h("button", { class: "btn small primary", type: "button", text: n > 1 ? `✨ Write the ${n} empty lines with AI` : "✨ Write this line with AI",
          title: "The AI writes it from what the video says and shows around this scene, then the voice is made", onclick: (e) => writeLines(e.currentTarget) }),
        h("span", { class: "muted", text: "or type it" }));
    }
    const url = voiceUrl(s);
    if (url) return h("div", { class: "row small clip-voice" }, h("span", { class: "pill ok", text: "Voice ready" }), h("span", { class: "mono muted", text: `${Number(s.voice_duration || 0).toFixed(1)} s` }),
      tiny("▶ Listen", "Listen to this line", () => { const a = new Audio(url); a.play().catch(() => {}); }));
    if (clip.voice_state === "working") return h("div", { class: "row small clip-voice" }, h("span", { class: "pill info", text: "Preparing the voice…" }));
    return h("div", { class: "row small clip-voice" }, h("span", { class: "muted", text: s.voice_path ? "The text or voice changed since the voice was made." : "No voice for this line yet." }),
      tiny("Make the voice", "Prepare the narrator voice for every line", (e) => makeVoices(e.currentTarget)));
  }
  const mark = (i) => [...list.children].forEach((li, k) => li.classList.toggle("on", k === i));
  let saveT = null;
  const save = (patch) => { clearTimeout(saveT); saveT = setTimeout(async () => { try { await q(sb.from("clips").update(patch).eq("id", clip.id)); } catch (e) { toast(`Not saved: ${e.message}`); } }, 400); };
  const saveScenes = (redraw = true) => { save({ scenes }); if (redraw) drawScenes(); else totalEl.textContent = `≈ ${Math.round(total())} s`; preview.refresh(); setAi(); };
  const textOf = (a, b) => words.filter((w) => w[0] >= a - 0.05 && w[0] < b).map((w) => w[2]).join(" ");
  const nudge = (i, key, d) => {
    const s = scenes[i];
    const v = Math.round((s[key] + d) * 10) / 10;
    if (key === "start" && (v < 0 || (s.kind !== "narrator" && v > s.end - 0.5))) return;
    if (key === "end" && (v < s.start + 0.5 || v > (src.duration_s || 1e9))) return;
    if (key === "start" && s.kind === "narrator") s.end = Math.round((v + sceneSeconds(s)) * 10) / 10;
    s[key] = v; saveScenes();
  };
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= scenes.length) return; [scenes[i], scenes[j]] = [scenes[j], scenes[i]]; saveScenes(); };
  const tiny = (text, label, fn, extra = {}) => h("button", { class: "btn small ghost", type: "button", "aria-label": label, title: label, text, onclick: fn, ...extra });
  const addNarrator = (i) => {
    const prev = scenes[i];
    scenes.splice(i + 1, 0, { kind: "narrator", text: "", start: prev ? (prev.kind === "narrator" ? prev.start : prev.end) : 0, end: 0, under: 0, crop: prev?.crop || "center", thumb: prev?.thumb || null, footage: null });
    saveScenes();
    list.children[i + 1]?.querySelector("textarea")?.focus();
  };

  // footage picker: the long video's own footage by default, or a stock clip / photo
  function footagePanel(s, holder) {
    const qIn = h("input", { class: "field", type: "search", placeholder: "Search footage in English, e.g. sports car night", value: s.search || "", style: "flex:1 1 200px" });
    const kindSel = h("select", { class: "field", style: "width:auto", "aria-label": "Footage type" }, [["video", "Videos"], ["image", "Photos"], ["both", "Both"]].map(([v, t]) => h("option", { value: v, text: t })));
    const grid = h("div", { class: "clip-stock" });
    const go2 = async () => {
      if (!qIn.value.trim()) return;
      grid.replaceChildren(h("span", { class: "muted small", text: "Searching…" }));
      try {
        const res = await footageSearch(qIn.value.trim(), kindSel.value);
        grid.replaceChildren(...(res.length ? res.slice(0, 18).map((c) => h("button", { class: "clip-stock-item", type: "button", title: `${c.source}${c.author ? ` · ${c.author}` : ""}`, onclick: () => {
          s.footage = { type: c.type, url: c.url, preview: c.preview, thumb: c.thumb, source: c.source, id: c.id, duration: c.duration, author: c.author, license: c.license, page: c.page };
          s.search = qIn.value.trim(); saveScenes();
        } }, h("img", { src: c.thumb || c.preview, alt: c.tags || "", loading: "lazy" }), c.type === "video" ? h("span", { class: "clip-stock-badge", text: c.duration ? `${Math.round(c.duration)} s` : "video" }) : null))
          : [h("span", { class: "muted small", text: "Nothing found. Try other words." })]));
      } catch (e) { grid.replaceChildren(h("span", { class: "down small", text: e.message })); }
    };
    holder.replaceChildren(h("div", { class: "clip-stock-panel" },
      h("form", { class: "row", onsubmit: (e) => { e.preventDefault(); go2(); } }, qIn, kindSel, h("button", { class: "btn small", type: "submit", text: "Search" }),
        tiny("Close", "Close the search", () => holder.replaceChildren())), grid));
    if (qIn.value) go2();
    qIn.focus();
  }

  // another moment of the long video for a scene: the moments around it (scene changes), or any second of the video
  const grab = frameGrabber(links[src.proxy_path]);
  const cuts = Array.isArray(src.scene_cuts) ? src.scene_cuts.map(Number).filter(Number.isFinite) : [];
  const duration = Number(src.duration_s) || 0;
  function momentPanel(s, holder) {
    if (!grab) return toast("The preview isn't ready");
    const len = s.kind === "narrator" ? sceneSeconds(s) : Math.max(0.5, s.end - s.start);
    const choose = (t) => {
      t = Math.round(Math.max(0, Math.min(t, Math.max(0, duration - len))) * 10) / 10;
      s.start = t; s.end = Math.round((t + len) * 10) / 10;
      s.thumb = null; s.footage = null;
      holder.replaceChildren();
      saveScenes();
      toast(`Scene moved to ${tc(t)}`);
    };
    let around = 90;
    const grid = h("div", { class: "clip-moments" });
    const fill = () => {
      const lo = Math.max(0, s.start - around), hi = Math.min(duration || s.start + around, s.start + around);
      let ts = cuts.filter((c) => c >= lo && c <= hi).map((c) => c + 0.25);
      if (ts.length < 8) for (let t = Math.ceil(lo / 5) * 5; t <= hi; t += 5) ts.push(t);  // few scene changes: every 5 seconds
      ts = [...new Set(ts.map((t) => Math.round(t * 10) / 10))].sort((a, b) => a - b);
      if (ts.length > 36) ts = ts.filter((_, k) => k % Math.ceil(ts.length / 36) === 0);
      grab.clear();
      grid.replaceChildren(...ts.map((t) => {
        const cv = frameCanvas();
        grab.draw(t, cv);
        const said = textOf(t, t + Math.min(len, 6));
        const near = Math.abs(t - s.start) < 1;
        return h("button", { class: `clip-moment${near ? " on" : ""}`, type: "button", title: said || "(no speech)", onclick: () => choose(t) },
          cv, h("span", { class: "mono clip-moment-t", text: tc(t) }), h("span", { class: "clip-moment-said", text: said || "(no speech)" }));
      }));
    };
    // any second of the video
    const big = frameCanvas("clip-frame big");
    const at = h("span", { class: "mono", text: tc(s.start) });
    const slider = h("input", { type: "range", min: 0, max: Math.max(1, Math.floor(duration)), step: 0.5, value: s.start, "aria-label": "Moment in the long video", class: "clip-scrub" });
    const said = h("p", { class: "clip-words", style: "margin:0" });
    let deb = null;
    const showAt = () => { const t = Number(slider.value); at.textContent = tc(t); said.textContent = textOf(t, t + Math.min(len, 8)) || "(no speech)"; clearTimeout(deb); deb = setTimeout(() => grab.draw(t + 0.1, big, true), 120); };
    slider.addEventListener("input", showAt);
    holder.replaceChildren(h("div", { class: "clip-stock-panel" },
      h("div", { class: "row", style: "justify-content:space-between" },
        h("b", { class: "small", text: `Pick another moment for this scene (${len.toFixed(1)} s)` }),
        h("div", { class: "row", style: "gap:6px" },
          tiny("Wider", "Show moments further away", () => { around = Math.min(around * 2, duration || 1e9); fill(); }),
          tiny("Close", "Close", () => { grab.clear(); holder.replaceChildren(); }))),
      h("p", { class: "muted small", style: "margin:0", text: s.kind === "narrator" ? "The narrator speaks over the picture you pick." : "The scene plays the long video from the moment you pick, with its sound, for the same length." }),
      grid,
      h("div", { class: "clip-any" }, big,
        h("div", { class: "clip-any-side" },
          h("span", { class: "muted small", text: "Or any moment of the video:" }), slider,
          h("div", { class: "row", style: "gap:8px" }, at, h("button", { class: "btn small primary", type: "button", text: "Use this moment", onclick: () => choose(Number(slider.value)) })),
          said))));
    fill(); showAt();
  }


  // the narrator's voice: pick it by ear, set its speed, remake the lines when it changes
  const voiceList = h("div", { class: "clip-voices", role: "radiogroup", "aria-label": "Narrator voice" });
  const rateIn = h("input", { type: "range", min: 0.8, max: 1.25, step: 0.05, value: 1, class: "clip-scrub", "aria-label": "Voice speed" });
  const rateOut = h("span", { class: "mono small", text: "1.00×" });
  const voiceNote = h("div", { class: "row small", style: "gap:8px" });
  const curRate = () => Number(rateIn.value) || 1;
  rateIn.addEventListener("input", () => { rateOut.textContent = `${curRate().toFixed(2)}×`; });
  rateIn.addEventListener("change", () => { clip.voice_rate = curRate(); save({ voice_rate: curRate() }); drawScenes(); });
  function paintVoices() {
    if (!voiceSel) return;
    const lang = langSel.value;
    voiceList.replaceChildren(...[...voiceSel.options].map((o) => {
      const on = o.value === voiceSel.value;
      const [name, ...rest] = o.textContent.split(" · ");
      return h("div", { class: `clip-voice-opt${on ? " on" : ""}` },
        h("button", { class: "clip-voice-pick", type: "button", role: "radio", "aria-checked": String(on), onclick: () => { voiceSel.value = o.value; voiceSel.dispatchEvent(new Event("change")); } },
          h("span", { class: "clip-voice-name", text: name }), rest.length ? h("span", { class: "muted small", text: rest.join(" · ") }) : null),
        h("button", { class: "clip-ibtn", type: "button", "aria-label": `Listen to ${name}`, title: `Listen to ${name}`, text: "▶",
          onclick: async (e) => { const b = e.currentTarget; const on2 = await playSample(sampleUrl(lang, o.value, "natural")); b.textContent = on2 ? "■" : "▶"; } }));
    }));
  }
  function paintVoiceNote() {
    if (!voiceSel) return;
    const spoken = narrScenes().filter((s) => (s.text || "").trim());
    const stale = spoken.filter((s) => !(voiceFits(s) && s.voice_name === voiceSel.value && Number(s.voice_rate || 1) === curRate()));
    voiceNote.replaceChildren(...(spoken.length && stale.length && clip.voice_state !== "working"
      ? [h("span", { class: "muted", text: `${stale.length} line${stale.length > 1 ? "s" : ""} not spoken with this voice yet.` }),
        h("button", { class: "btn small primary", type: "button", text: "Make the voice", onclick: (e) => makeVoices(e.currentTarget) })]
      : []));
  }
  const voiceCard = h("div", { class: "clip-voice-card", hidden: true },
    h("div", { class: "row", style: "justify-content:space-between;gap:10px" }, h("b", { text: "Narrator voice" }),
      h("div", { class: "row small", style: "gap:8px" }, h("span", { class: "muted", text: "Speed" }), rateIn, rateOut)),
    voiceList, voiceNote);

  function drawScenes() {
    setAi();
    totalEl.textContent = `≈ ${Math.round(total())} s`;
    totalEl.className = `mono ${total() > 60 ? "down" : ""}`;
    voiceCard.hidden = !narrScenes().length;
    paintVoiceNote();
    list.replaceChildren(...scenes.map((s, i) => {
      const narr = s.kind === "narrator";
      const stockThumb = s.footage?.thumb || s.footage?.preview;
      const picker = h("div");
      const thumb = h("button", { class: "clip-thumb", type: "button", "aria-label": `Play scene ${i + 1}`, title: "Play this scene", onclick: () => playScene(i) },
        stockThumb ? h("img", { src: stockThumb, alt: "", loading: "lazy" }) : s.thumb && links[s.thumb] ? h("img", { src: links[s.thumb], alt: "", loading: "lazy" })
          : grab ? (() => { const cv = frameCanvas(); grab.draw(Number(s.start) + 0.3, cv); return cv; })() : null,
        h("span", { class: "clip-thumb-t mono", text: tc(s.start) }),
        h("span", { class: "review-play" }, icon("i-play")));
      const setKind = (k) => {
        if ((s.kind || "original") === k) return;
        s.kind = k;
        if (k === "narrator") { s.text = s.text || ""; s.under = s.under ?? 0; } else if (s.end - s.start < 1) s.end = Math.round((s.start + 5) * 10) / 10;
        saveScenes();
        if (k === "narrator") list.children[i]?.querySelector("textarea")?.focus();
      };
      const kindSeg = h("div", { class: "seg clip-kind", role: "group", "aria-label": "What is heard in this scene" },
        [["original", "Original sound"], ["narrator", "Narrator"]].map(([k, t]) => h("button", { type: "button", "aria-pressed": String((s.kind || "original") === k), text: t, onclick: () => setKind(k) })));
      const iconBtn = (text, label, fn, extra = {}) => h("button", { class: "clip-ibtn", type: "button", "aria-label": label, title: label, text, onclick: fn, ...extra });
      const timeCtl = (key, label) => h("div", { class: "clip-time" },
        h("span", { class: "clip-ctl-label", text: label }),
        iconBtn("−", `${label} 0.5 s earlier`, () => nudge(i, key, -0.5)),
        h("span", { class: "mono", text: tc(s[key]) }),
        iconBtn("+", `${label} 0.5 s later`, () => nudge(i, key, 0.5)));
      const group = (label, ...kids) => h("div", { class: `clip-group${label === "Picture" || label === "Timing" ? " wide" : ""}` }, h("span", { class: "clip-group-label", text: label }), h("div", { class: "clip-group-body" }, ...kids));
      const pictureText = s.footage?.url ? `${s.footage.type === "image" ? "Photo" : "Clip"} from ${s.footage.source}${s.footage.author ? ` (${s.footage.author})` : ""}` : `The long video at ${tc(s.start)}`;
      return h("li", { class: `clip-scene${narr ? " narr" : ""}` }, thumb,
        h("div", { class: "clip-scene-body" },
          h("div", { class: "clip-scene-head" },
            h("b", { text: `Scene ${i + 1}` }), kindSeg,
            h("span", { class: "mono muted small clip-dur", text: narr ? `≈ ${sceneSeconds(s).toFixed(1)} s (the voice)` : `${(s.end - s.start).toFixed(1)} s` }),
            h("div", { class: "clip-scene-actions" },
              iconBtn("↑", "Move up", () => move(i, -1), { disabled: i === 0 }),
              iconBtn("↓", "Move down", () => move(i, 1), { disabled: i === scenes.length - 1 }),
              iconBtn("+ Narrator", "Add a narrator line after this scene", () => addNarrator(i), { class: "clip-ibtn wide" }),
              iconBtn("✕", "Remove this scene", () => { if (confirm(`Remove scene ${i + 1}?`)) { scenes.splice(i, 1); saveScenes(); } }, { class: "clip-ibtn danger" }))),
          narr ? [h("textarea", { class: "field clip-vo", rows: 2, maxlength: 400, placeholder: "What the narrator says", value: s.text || "", oninput: (e) => { s.text = e.target.value; saveScenes(false); }, onchange: () => drawScenes() }), voiceLine(s)]
            : h("p", { class: "clip-words", text: textOf(s.start, s.end) || "(no speech)" }),
          !s.footage?.url && memory[s.thumb]?.sees ? h("p", { class: "clip-sees", text: `Seen: ${memory[s.thumb].sees}` }) : null,
          h("div", { class: "clip-groups" },
            group(narr ? "Picture from" : "Timing", narr ? timeCtl("start", "From") : [timeCtl("start", "Start"), timeCtl("end", "End")]),
            group("Picture", h("span", { class: "small clip-pic", text: pictureText }),
              h("div", { class: "row", style: "gap:4px" },
                tiny("Change moment", "Pick another moment of the long video for this scene", () => momentPanel(s, picker)),
                tiny(s.footage?.url ? "Other footage" : "Stock footage", "Search stock clips and photos for this scene", () => footagePanel(s, picker)),
                s.footage?.url ? tiny("Use the video", "Back to the long video's own picture", () => { s.footage = null; saveScenes(); }) : null),
              s.search && !s.footage?.url ? h("span", { class: "muted small", text: `Idea: “${s.search}”` }) : null),
            group("Framing", h("select", { class: "field clip-sel", "aria-label": "Framing", onchange: (e) => { s.crop = e.target.value; saveScenes(); } },
              CROPS.map(([v, t]) => h("option", { value: v, selected: s.crop === v, text: t })))),
            narr ? group("Video sound", h("select", { class: "field clip-sel", "aria-label": "Video sound under the voice", onchange: (e) => { s.under = Number(e.target.value); saveScenes(); } },
              [[0, "Off"], [0.12, "Low"], [0.25, "Medium"]].map(([v, t]) => h("option", { value: v, selected: Number(s.under || 0) === v, text: t })))) : null),
          picker));
    }));
  }
  drawScenes();

  const inp = (id, label, value, key, attrs = {}) => {
    const el = h(attrs.rows ? "textarea" : "input", { class: "field", id, value: value || "", ...attrs, oninput: (e) => save({ [key]: key === "tags" ? e.target.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 15) : e.target.value }) });
    if (attrs.rows) el.value = value || "";
    return h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el);
  };
  const netSel = h("select", { class: "field", id: `cn-${clip.id}`, onchange: (e) => save({ channel_id: e.target.value || null }) },
    h("option", { value: "", text: "Choose a network" }), state.channels.map((c) => h("option", { value: c.id, selected: c.id === clip.channel_id, text: c.title })));

  // narrator: brief, language, voice
  const defLang = (clip.narrator_lang || channelById(clip.channel_id)?.language || src.language || "en").slice(0, 2);
  langSel = h("select", { class: "field", id: `nl-${clip.id}` }, CLIP_LANGS.filter(([v]) => v !== "auto").map(([v, t]) => h("option", { value: v, selected: v === defLang, text: t })));
  voiceSel = h("select", { class: "field", id: `nv-${clip.id}`, hidden: true });
  const fillVoices = () => {
    const opts = edgeVoices(langSel.value);
    const want = clip.voice && opts.some(([v]) => v === clip.voice) ? clip.voice : opts[0]?.[0];
    voiceSel.replaceChildren(...opts.map(([v, t]) => h("option", { value: v, selected: v === want, text: t })));
  };
  fillVoices();
  langSel.addEventListener("change", () => { fillVoices(); save({ narrator_lang: langSel.value, voice: voiceSel.value }); paintVoices(); drawScenes(); });
  voiceSel.addEventListener("change", () => { save({ voice: voiceSel.value }); paintVoices(); drawScenes(); });
  paintVoices();
  rateIn.value = String(Number(clip.voice_rate || 1));
  rateOut.textContent = `${Number(rateIn.value).toFixed(2)}×`;
  paintVoiceNote();
  const brief = h("textarea", { class: "field", id: `nb-${clip.id}`, rows: 3, maxlength: 2000, value: clip.brief || "",
    placeholder: "Optional. E.g. “Our narrator opens: do you remember when Speed raced Usain Bolt? Then Speed's own reaction, then the narrator explains the result and asks who would win.”" });
  brief.value = clip.brief || "";
  const hasNarrator = () => scenes.some((s) => s.kind === "narrator");

  const hookField = inp(`ch-${clip.id}`, "Hook (on screen, first 3 s)", clip.hook, "hook", { maxlength: 60 });
  hookIn = hookField.querySelector("input");
  const rendering = clip.status === "rendering";
  const doRender = async (btn) => {
    clearTimeout(saveT);
    if (!netSel.value) return toast("Pick the network this Short is for");
    if (scenes.some((s) => s.kind === "narrator" && !(s.text || "").trim())) return toast("A narrator scene has no text: write it or remove the scene");
    if (total() > 60 && !confirm(`This Short is about ${Math.round(total())} s. YouTube Shorts work best under 60 s. Render anyway?`)) return;
    btn.disabled = true;
    try {
      await q(sb.from("clips").update({ scenes, channel_id: netSel.value, voice: voiceSel.value, narrator_lang: langSel.value, brief: brief.value.trim() || null }).eq("id", clip.id));
      await clipperCall({ action: "render", clip_id: clip.id }); toast("Rendering: about 2–6 minutes"); render();
    } catch (err) { toast(err.message); btn.disabled = false; }
  };
  const goBtn = h("button", { class: "btn primary", type: "button", disabled: rendering });
  const willWrite = () => !!brief.value.trim() && brief.value.trim() !== (clip.brief || "").trim();
  const setGo = () => {
    goBtn.textContent = rendering ? "Rendering…" : willWrite() ? "Write it with the narrator" : clip.status === "done" ? "Render again" : "Render this Short";
    if (typeof renderBtn !== "undefined") renderBtn.hidden = !willWrite();
  };
  brief.addEventListener("input", setGo); setGo();
  goBtn.addEventListener("click", async () => {
    const text = brief.value.trim();
    if (text && text !== (clip.brief || "").trim()) {
      if (hasNarrator() && !confirm("Write a new version? The scenes below are replaced.")) return;
      goBtn.disabled = true; goBtn.textContent = "Writing… (about 20 s)";
      try {
        await q(sb.from("clips").update({ channel_id: netSel.value || null }).eq("id", clip.id));
        await clipperCall({ action: "narrate", clip_id: clip.id, brief: text, language: langSel.value, voice: voiceSel.value });
        toast("Done: check the scenes, then render"); render();
      } catch (err) { toast(err.message); goBtn.disabled = false; setGo(); }
      return;
    }
    doRender(goBtn);
  });
  var renderBtn = h("button", { class: "btn", type: "button", disabled: rendering, hidden: !willWrite(), text: "Render as it is", title: "Render the scenes below without writing a new version", onclick: (e) => doRender(e.currentTarget) });
  const result = clip.status === "done" && links[clip.output_path]
    ? h("div", { class: "clip-result" }, h("video", { class: "clip-final", src: links[clip.output_path], poster: links[clip.thumb_path] || "", controls: true, playsinline: true, preload: "metadata" }),
      h("div", { class: "row" }, h("a", { class: "btn small primary", href: "#/review", text: "Publish from Review" }), h("span", { class: "muted small", text: `${Math.round(clip.duration_s || 0)} s · rendered ${ago(clip.updated_at)}` })))
    : null;
  const statusPill = clip.status === "done" ? h("span", { class: "pill ok", text: "Rendered" }) : rendering ? h("span", { class: "pill info", text: "Rendering" })
    : clip.status === "failed" ? h("span", { class: "pill crit", text: "Render failed" }) : null;
  return h("section", { class: "card clip-card" },
    h("div", { class: "card-head" }, h("div", { class: "row", style: "gap:10px" }, scorePill(clip.score), h("h2", { text: `Short ${n + 1}` }), statusPill),
      h("div", { class: "row small" }, h("span", { class: "muted", text: "Length" }), totalEl)),
    clip.reason ? h("p", { class: "muted", style: "margin:0", text: clip.reason }) : null,
    clip.status === "failed" && clip.error ? h("pre", { class: "err", text: clip.error }) : null,
    h("div", { class: "clip-layout" },
      h("div", { class: "clip-side" }, preview.el, result),
      h("div", { class: "clip-main" },
        h("div", { class: "clip-brief" },
          h("div", { class: "field-wrap" }, h("label", { for: `nb-${clip.id}`, text: "What do you want? (leave empty to keep the clip as it is)" }), brief),
          h("div", { class: "form-grid" }, h("div", { class: "field-wrap" }, h("label", { for: `cn-${clip.id}`, text: "Network" }), netSel),
            h("div", { class: "field-wrap" }, h("label", { for: `nl-${clip.id}`, text: "Narrator language" }), langSel)),
          h("div", { class: "row" }, goBtn, renderBtn)),
        hookField,
        inp(`ct-${clip.id}`, "Title", clip.title, "title", { maxlength: 100 }),
        inp(`cd-${clip.id}`, "Description", clip.description, "description", { rows: 3 }),
        inp(`cg-${clip.id}`, "Tags (comma separated)", (clip.tags || []).join(", "), "tags"),
        h("div", { class: "row", style: "justify-content:space-between" }, h("h3", { style: "margin:6px 0 0", text: "Scenes" }), aiBtn,
          tiny("+ Narrator line at the start", "Add a narrator line before the first scene", () => { scenes.unshift({ kind: "narrator", text: "", start: scenes[0]?.start || 0, end: 0, under: 0, crop: scenes[0]?.crop || "center", thumb: scenes[0]?.thumb || null, footage: null }); saveScenes(); list.children[0]?.querySelector("textarea")?.focus(); })),
        voiceCard,
        voiceState,
        list,
        h("div", { class: "row" },
          h("button", { class: "btn ghost", type: "button", text: "Back to the AI's clip", title: "The scenes as first found, without narrator", onclick: () => { if (!confirm("Go back to the original clip? Narrator lines are removed.")) return; scenes = (clip.ai_scenes || []).map((s) => ({ kind: "original", ...s })); saveScenes(); } }),
          h("button", { class: "btn ghost", type: "button", text: "Discard this Short", onclick: async () => { if (!confirm("Discard this Short?")) return; await q(sb.from("clips").update({ status: "discarded" }).eq("id", clip.id)); render(); } })))));
}

// ==================================================================
// Channels
// ==================================================================
// ==================================================================
// Calendar: every post by day, like Blotato's
// ==================================================================
const calendar = { anchor: null, mode: "month", platform: "all", status: "all", open: null };
const POST_STATUS = { queued: ["info", "Queued"], uploading: ["info", "Uploading"], scheduled: ["warn", "Scheduled"], published: ["ok", "Published"], failed: ["crit", "Failed"] };
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const postTime = (r) => new Date(r.slot_at || r.created_at);
// YouTube makes a scheduled video public by itself, without telling the app
const postStatus = (r) => (r.status === "scheduled" && r.method !== "blotato" && r.slot_at && Date.parse(r.slot_at) <= Date.now() ? "published" : r.status);
// YouTube sends a video that isn't a Short from /shorts/ on to its normal page
const postLink = (r) => r.public_url || (r.youtube_video_id ? `https://www.youtube.com/shorts/${r.youtube_video_id}` : null);
/** Monday of the week d is in. */
const weekStart = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

// ==================================================================
// Campaigns (paid "content rewards" campaigns: Whop and similar)
// ==================================================================
async function campaignCall(body) {
  const { data, error } = await sb.functions.invoke("campaigns", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}
const CAMP_STATUS = { draft: ["short", "Draft"], active: ["ok", "Active"], paused: ["warn", "Paused"], ended: ["short", "Ended"], skipped: ["short", "Skipped"] };
const CAMP_RISK = { green: ["ok", "Low risk"], orange: ["warn", "Be careful"], red: ["crit", "High risk"] };
const CAMP_TYPES = [["promo", "Promo: we make our own videos"], ["clipping", "Clipping: they give long videos to cut"], ["assets", "Assets: they give clips, logos or a song"]];
const CAMP_PLATS = [["youtube", "YouTube Shorts"], ["tiktok", "TikTok"], ["instagram", "Instagram Reels"], ["facebook", "Facebook Reels"], ["x", "X"]];
const money = (v) => (v === null || v === undefined || v === "" ? "—" : `$${Number(v).toLocaleString("en", Number(v) % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {})}`);

VIEWS.campaigns = async () => {
  const rows = await q(sb.from("campaigns").select("id,title,brand,status,risk,rate_per_1k,cap_per_post,deadline,platforms,content_type,matches,created_at").order("created_at", { ascending: false }).limit(100));
  const postRows = rows.length ? await q(sb.from("campaign_posts").select("campaign_id,status,est_payout").in("campaign_id", rows.map((r) => r.id))) : [];
  const waitingRows = postRows.filter((r) => r.status === "awaiting_approval");
  const text = h("textarea", { class: "field", id: "camp-text", rows: 8, placeholder: "Paste everything from the campaign page: pay, rules, requirements…" });
  const url = h("input", { class: "field", id: "camp-url", type: "url", placeholder: "…or a link: Google Doc, Whop page, Notion, any page", autocomplete: "off" });
  const status = h("p", { class: "muted small", style: "margin:0", hidden: true });
  const btn = h("button", { class: "btn primary", type: "submit", text: "Read the campaign" });
  const form = h("form", { class: "card", onsubmit: async (e) => {
    e.preventDefault();
    if (!text.value.trim() && !url.value.trim()) return toast("Paste the campaign text or a link");
    btn.disabled = true; status.hidden = false;
    try {
      status.textContent = "Reading the campaign… (about 20–40 s)";
      const { campaign } = await campaignCall({ action: "parse", text: text.value.trim(), url: url.value.trim() });
      status.textContent = "Finding the networks that fit… (about 20–40 s)";
      await campaignCall({ action: "match", campaign_id: campaign.id }).catch((err) => toast(`Matching failed: ${err.message}`));
      go(`#/campaign/${campaign.id}`);
    } catch (err) { status.textContent = err.message; toast(err.message); btn.disabled = false; }
  } },
    h("h2", { text: "New campaign" }),
    h("div", { class: "field-wrap" }, h("label", { for: "camp-text", text: "Campaign text" }), text),
    h("div", { class: "field-wrap" }, h("label", { for: "camp-url", text: "Or a link" }), url),
    h("div", { class: "row" }, btn, h("span", { class: "muted small", text: "Claude reads the rules, checks the risk and ranks your networks. Nothing is posted." })),
    status);
  const row = (c) => {
    const [scls, slabel] = CAMP_STATUS[c.status] || ["short", c.status];
    const [rcls, rlabel] = CAMP_RISK[c.risk] || ["short", c.risk];
    const best = (c.matches || []).find((m) => m.eligible);
    return h("a", { class: "listrow link", href: `#/campaign/${c.id}`, style: "align-items:flex-start" },
      h("span", { class: `pill ${scls}`, text: slabel }),
      h("div", { style: "flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:4px" },
        h("div", { style: "font-weight:500", text: c.title }),
        h("div", { class: "muted small", text: [c.brand, c.rate_per_1k ? `${money(c.rate_per_1k)} / 1k views` : null, c.cap_per_post ? `max ${money(c.cap_per_post)} / post` : null,
          (c.platforms || []).join(", "), c.deadline ? `ends ${c.deadline}` : null, ago(c.created_at)].filter(Boolean).join(" · ") }),
        h("div", { class: "muted small", text: best ? `Best fit: ${channelById(best.channel_id)?.title || best.title} (${best.score})` : c.matches ? "No network fits: a new account is suggested" : "Not matched yet" }),
        (() => { const n = waitingRows.filter((w) => w.campaign_id === c.id).length; return n ? h("div", { class: "small", style: "color:var(--cue)", text: `${n} video${n === 1 ? "" : "s"} waiting for your approval` }) : null; })(),
        (() => { const mine = postRows.filter((r) => r.campaign_id === c.id && ["live", "submitted", "paid"].includes(r.status)); const e = mine.reduce((a, r) => a + Number(r.est_payout || 0), 0);
          return mine.length ? h("div", { class: "small", text: `${mine.length} live · ${money(e)} estimated` }) : null; })()),
      h("span", { class: `pill ${rcls}`, text: rlabel }));
  };
  return [pageHead("Campaigns", "Paid campaigns (Whop and similar): paste one, see the rules, the risk, and which network should make it."),
    form,
    h("section", { class: "card" }, h("h2", { text: "Your campaigns" }), rows.length ? rows.map(row) : empty("No campaign yet. Paste your first one above."))];
};

VIEWS.campaign = async (route) => {
  const [c] = await q(sb.from("campaigns").select("*").eq("id", route.id));
  if (!c) return [pageHead("Campaigns"), empty("This campaign was deleted.", h("a", { class: "btn", href: "#/campaigns", text: "Back" }))];
  const card = c.card || {};
  const [scls, slabel] = CAMP_STATUS[c.status] || ["short", c.status];
  const [rcls, rlabel] = CAMP_RISK[c.risk] || ["short", c.risk];
  const setStatus = async (s) => { await q(sb.from("campaigns").update({ status: s }).eq("id", c.id)); toast(`Campaign ${CAMP_STATUS[s][1].toLowerCase()}`); render(); };
  const rematch = async (e) => {
    const b = e?.currentTarget; if (b) { b.disabled = true; b.textContent = "Matching…"; }
    try { await campaignCall({ action: "match", campaign_id: c.id }); toast("Networks ranked again"); render(); }
    catch (err) { toast(err.message); if (b) { b.disabled = false; b.textContent = "Match again"; } }
  };
  const head = pageHead(c.title, [c.brand, card.product].filter(Boolean).join(" · ") || null,
    h("a", { class: "btn ghost", href: "#/campaigns", text: "← All campaigns" }),
    h("button", { class: "btn", type: "button", text: "Match again", onclick: rematch }),
    c.status !== "active" ? h("button", { class: "btn primary", type: "button", text: "Activate", onclick: () => {
      if (c.risk === "red" && !confirm("This campaign is high risk for your channels. Activate it anyway?")) return;
      setStatus("active");
    } }) : h("button", { class: "btn", type: "button", text: "Pause", onclick: () => setStatus("paused") }),
    c.status !== "skipped" ? h("button", { class: "btn ghost", type: "button", text: "Skip", onclick: () => setStatus("skipped") }) : null,
    h("button", { class: "btn ghost", type: "button", text: "Delete", onclick: async () => {
      if (!confirm("Delete this campaign?")) return;
      await q(sb.from("campaigns").delete().eq("id", c.id)); toast("Deleted"); go("#/campaigns");
    } }));

  const pills = h("div", { class: "row" }, h("span", { class: `pill ${scls}`, text: slabel }), h("span", { class: `pill ${rcls}`, text: rlabel }),
    h("span", { class: "pill short", text: (CAMP_TYPES.find(([v]) => v === c.content_type) || [, c.content_type])[1] }));
  const risk = c.risk !== "green" || (c.risk_notes || []).length ? h("section", { class: "card", style: `border-color:var(--${c.risk === "red" ? "crit" : c.risk === "orange" ? "cue" : "line"})` },
    h("h2", { text: c.risk === "red" ? "High risk: we recommend skipping it" : c.risk === "orange" ? "Allowed, but be careful" : "Risk check" }),
    (c.risk_notes || []).length ? h("ul", {}, c.risk_notes.map((n) => h("li", { text: n }))) : h("p", { class: "muted", text: "Nothing flagged." })) : null;

  const stat = (label, value, sub) => h("div", { class: "stat" }, h("div", { class: "label", text: label }), h("div", { class: "value", text: value }), sub ? h("div", { class: "muted small", text: sub }) : null);
  const geo = (card.audience?.countries || []).map((g) => `${g.codes.join("+")}${g.min_pct ? ` ≥ ${g.min_pct}%` : ""}`).join(", ");
  const numbers = h("section", { class: "stats" },
    stat("Pay", c.rate_per_1k ? `${money(c.rate_per_1k)} / 1k` : "—", card.min_views_to_pay ? `paid from ${fmt(card.min_views_to_pay)} views` : "per 1,000 views"),
    stat("Max per post", money(c.cap_per_post), c.rate_per_1k && c.cap_per_post ? `reached at ${fmtc((c.cap_per_post / c.rate_per_1k) * 1000)} views` : null),
    stat("Budget", money(c.budget), c.deadline ? `ends ${c.deadline}` : "no end date given"),
    stat("Platforms", (c.platforms || []).length ? c.platforms.map((p) => ({ youtube: "YT", tiktok: "TikTok", instagram: "IG", facebook: "FB", x: "X" })[p] || p).join(" · ") : "Any", [card.languages?.length ? card.languages.join("/").toUpperCase() : null, geo || null, card.min_followers ? `${fmt(card.min_followers)}+ followers` : null].filter(Boolean).join(" · ") || null));

  const listBlock = (title, items, empty_) => h("div", { style: "display:flex;flex-direction:column;gap:6px;min-width:0" }, h("h3", { style: "margin:0;font-size:14px", text: title }),
    items?.length ? h("ul", { style: "margin:0;padding-left:18px" }, items.map((x) => h("li", { text: x }))) : h("span", { class: "muted small", text: empty_ || "—" }));
  const rules = h("section", { class: "card" }, h("h2", { text: "What they want" }),
    card.summary ? h("p", { text: card.summary }) : null,
    h("div", { class: "form-grid", style: "align-items:start" },
      listBlock("Must include", [...(card.must_include || []), ...(card.hashtags?.length ? [`Hashtags: ${card.hashtags.join(" ")}`] : []), ...(card.tags_mentions?.length ? [`Tag: ${card.tags_mentions.join(" ")}`] : []),
        ...(card.bio_link ? [`Link in bio: ${card.bio_link}`] : []), ...(card.links || []).map((l) => `Link: ${l}`)]),
      listBlock("Gets rejected if", card.banned),
      listBlock("Details", [card.page_type ? `Page type: ${card.page_type}` : null, card.audience?.min_age ? `Audience ${card.audience.min_age}+` : null, card.audience?.notes || null,
        `AI content: ${card.ai_content || "unclear"}`, card.length?.min_s || card.length?.max_s ? `Length: ${card.length.min_s || "?"}–${card.length.max_s || "?"} s` : null,
        card.submission ? `Submit: ${card.submission}` : null, ...(card.assets || []).map((a) => `Their files: ${a}`)].filter(Boolean))));

  // ---- the networks, ranked ----
  const ms = c.matches || [];
  const matchRow = (m) => {
    const ch = channelById(m.channel_id);
    return h("tr", {},
      h("td", {}, h("div", { class: "row", style: "gap:8px;flex-wrap:nowrap" }, ch?.thumbnail_url ? h("img", { src: ch.thumbnail_url, alt: "", width: 28, height: 28, style: "border-radius:50%" }) : null,
        h("a", { href: `#/channel/${m.channel_id}`, text: ch?.title || m.title }))),
      h("td", {}, scorePill(m.score)),
      h("td", {}, h("span", { class: `pill ${m.eligible ? "ok" : "crit"}`, text: m.eligible ? "Eligible" : "Not eligible" })),
      h("td", { class: "mono", text: m.avg_views ? fmtc(m.avg_views) : "—" }),
      h("td", { class: "mono", text: m.est_payout === null || m.est_payout === undefined ? "—" : money(m.est_payout) }),
      h("td", { style: "min-width:260px" },
        [...(m.blockers || []).map((t) => h("div", { class: "down small", text: `✕ ${t}` })), ...(m.reasons || []).map((t) => h("div", { class: "small", text: `✓ ${t}` })),
          ...(m.todo || []).map((t) => h("div", { class: "muted small", text: `• ${t}` })),
          m.top_countries?.length ? h("div", { class: "muted small", text: `Top countries: ${m.top_countries.map(([k, v]) => `${k} ${v}%`).join(", ")}` }) : null]));
  };
  const goodFit = ms.some((m) => m.eligible && m.score >= 60);
  const networks = h("section", { class: "card" }, h("h2", { text: "Which network should make it" }),
    ms.length ? [h("p", { class: "muted small", text: `Score = topic fit 40 + language 15 + audience countries 20 + platform 10 + recent views 15. Estimated pay per post uses each network's average views per video over 28 days.${c.matched_at ? ` Matched ${ago(c.matched_at)}.` : ""}` }),
      h("div", { class: "tablebox" }, h("table", { style: "min-width:760px" },
        h("thead", {}, h("tr", {}, ["Network", "Score", "Eligible", "Avg views", "Est. per post", "Why"].map((t) => h("th", { text: t })))),
        h("tbody", {}, ms.map(matchRow))))]
      : empty("Not matched yet.", h("button", { class: "btn", type: "button", text: "Match now", onclick: rematch })));

  const na = c.new_account;
  const newAcc = na ? h(goodFit ? "details" : "section", { class: "card", ...(goodFit ? {} : { style: "border-color:var(--signal)" }) },
    goodFit ? h("summary", { text: "Or open a new account just for it" }) : h("h2", { text: "No network fits well: open a new account" }),
    h("div", { class: "form-grid", style: "align-items:start;margin-top:8px" },
      h("div", {}, h("div", { class: "muted small", text: "Name" }), h("div", { style: "font-weight:600", text: na.name }), h("div", { class: "muted small", text: na.handle })),
      h("div", {}, h("div", { class: "muted small", text: "Niche · language" }), h("div", { text: `${na.niche} · ${String(na.language || "").toUpperCase()}` })),
      h("div", {}, h("div", { class: "muted small", text: "Open first on" }), h("div", { text: (na.platforms || []).join(", ") }))),
    h("div", { style: "margin-top:10px" }, h("div", { class: "muted small", text: "Bio" }), h("div", { class: "row", style: "gap:8px" }, h("span", { text: na.bio }),
      h("button", { class: "btn ghost", type: "button", text: "Copy", onclick: () => navigator.clipboard?.writeText(na.bio).then(() => toast("Bio copied")) }))),
    na.angles?.length ? h("div", { style: "margin-top:10px" }, h("div", { class: "muted small", text: "First video angles" }), h("ol", { style: "margin:4px 0 0;padding-left:18px" }, na.angles.map((a) => h("li", { text: a })))) : null,
    na.why ? h("p", { class: "muted small", text: na.why }) : null,
    h("p", { class: "muted small", text: "Create the account, connect it in Networks, then press “Match again”. Ask Claude for its logo and banner." })) : null;

  // ---- edit what was read ----
  const lines = (a) => (a || []).join("\n");
  const toList = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const f = {
    title: h("input", { class: "field", id: "ce-title", value: c.title }), brand: h("input", { class: "field", id: "ce-brand", value: c.brand || "" }),
    rate: h("input", { class: "field", id: "ce-rate", type: "number", step: "0.01", min: 0, value: c.rate_per_1k ?? "" }),
    cap: h("input", { class: "field", id: "ce-cap", type: "number", step: "1", min: 0, value: c.cap_per_post ?? "" }),
    budget: h("input", { class: "field", id: "ce-budget", type: "number", step: "1", min: 0, value: c.budget ?? "" }),
    deadline: h("input", { class: "field", id: "ce-deadline", type: "date", value: c.deadline || "" }),
    type: h("select", { class: "field", id: "ce-type" }, CAMP_TYPES.map(([v, t]) => h("option", { value: v, selected: v === c.content_type, text: t }))),
    langs: h("input", { class: "field", id: "ce-langs", value: (card.languages || []).join(", "), placeholder: "en, fr (empty = any)" }),
    geo: h("input", { class: "field", id: "ce-geo", value: (card.audience?.countries || []).map((g) => `${g.codes.join("+")}:${g.min_pct ?? ""}`).join(", "), placeholder: "US:40, GB+CA:20" }),
    followers: h("input", { class: "field", id: "ce-fol", type: "number", min: 0, value: card.min_followers ?? "" }),
    must: h("textarea", { class: "field", id: "ce-must", rows: 4, value: lines(card.must_include) }),
    banned: h("textarea", { class: "field", id: "ce-ban", rows: 4, value: lines(card.banned) }),
    tags: h("input", { class: "field", id: "ce-tags", value: (card.hashtags || []).join(" ") }),
    bio: h("input", { class: "field", id: "ce-bio", value: card.bio_link || "" }),
    ai: h("select", { class: "field", id: "ce-ai" }, [["allowed", "Allowed"], ["banned", "Banned"], ["unclear", "Unclear"]].map(([v, t]) => h("option", { value: v, selected: v === (card.ai_content || "unclear"), text: t }))),
  };
  const plats = CAMP_PLATS.map(([v, t]) => h("label", { class: "row", style: "gap:6px" }, h("input", { type: "checkbox", value: v, checked: (c.platforms || []).includes(v) }), t));
  const fld = (id, label, el) => h("div", { class: "field-wrap" }, h("label", { for: id, text: label }), el);
  const numOrNull = (el) => (el.value === "" ? null : Number(el.value));
  const edit = h("details", { class: "card" }, h("summary", { text: "Fix what was read" }),
    h("form", { style: "display:flex;flex-direction:column;gap:12px;margin-top:12px", onsubmit: async (e) => {
      e.preventDefault();
      const platforms = plats.map((l) => l.querySelector("input")).filter((i) => i.checked).map((i) => i.value);
      const countries = f.geo.value.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
        const [codes, pct] = s.split(":");
        return { codes: codes.split("+").map((x) => x.trim().toUpperCase()).filter((x) => /^[A-Z]{2}$/.test(x)), min_pct: pct ? Number(pct) : null };
      }).filter((g) => g.codes.length);
      const next = { ...card, title: f.title.value.trim() || c.title, brand: f.brand.value.trim(), rate_per_1k: numOrNull(f.rate), cap_per_post: numOrNull(f.cap), budget: numOrNull(f.budget),
        deadline: f.deadline.value || null, platforms, content_type: f.type.value, languages: f.langs.value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
        audience: { ...(card.audience || {}), countries }, min_followers: numOrNull(f.followers), must_include: toList(f.must.value), banned: toList(f.banned.value),
        hashtags: f.tags.value.split(/\s+/).filter(Boolean), bio_link: f.bio.value.trim() || null, ai_content: f.ai.value };
      try {
        await q(sb.from("campaigns").update({ card: next, title: next.title, brand: next.brand || null, rate_per_1k: next.rate_per_1k, cap_per_post: next.cap_per_post,
          budget: next.budget, deadline: next.deadline, platforms, content_type: next.content_type }).eq("id", c.id));
        toast("Saved. Matching again…");
        await rematch();
      } catch (err) { toast(err.message); }
    } },
      h("div", { class: "form-grid" }, fld("ce-title", "Name", f.title), fld("ce-brand", "Brand", f.brand), fld("ce-type", "Type", f.type)),
      h("div", { class: "form-grid" }, fld("ce-rate", "$ per 1k views", f.rate), fld("ce-cap", "Max $ per post", f.cap), fld("ce-budget", "Budget $", f.budget), fld("ce-deadline", "Ends", f.deadline)),
      h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Platforms" }), h("div", { class: "row" }, plats)),
      h("div", { class: "form-grid" }, fld("ce-langs", "Languages", f.langs), fld("ce-geo", "Audience countries (min %)", f.geo), fld("ce-fol", "Min followers", f.followers), fld("ce-ai", "AI content", f.ai)),
      h("div", { class: "form-grid" }, fld("ce-must", "Must include (one per line)", f.must), fld("ce-ban", "Gets rejected if (one per line)", f.banned)),
      h("div", { class: "form-grid" }, fld("ce-tags", "Hashtags", f.tags), fld("ce-bio", "Link in bio", f.bio)),
      h("div", { class: "row" }, h("button", { class: "btn primary", type: "submit", text: "Save and match again" }))));

  const source = h("details", { class: "card" }, h("summary", { text: "Original brief" }),
    c.source_url ? h("p", {}, h("a", { href: c.source_url, target: "_blank", rel: "noopener", text: c.source_url })) : null,
    h("pre", { style: "white-space:pre-wrap;max-height:420px;overflow:auto;font-size:12.5px", text: c.source_text || "" }));

  // ================= Phase 2: making the videos =================
  const eligible = ms.filter((m) => m.eligible).map((m) => m.channel_id);
  const netOptions = [...state.channels].sort((a, b) => Number(eligible.includes(b.id)) - Number(eligible.includes(a.id)));
  const defaultNet = c.angles?.channel_id || eligible[0] || (state.channel !== "all" ? state.channel : netOptions[0]?.id);
  const netSelect = (id) => h("select", { class: "field", id }, netOptions.map((ch) => h("option", { value: ch.id, selected: ch.id === defaultNet,
    text: `${ch.title}${eligible.includes(ch.id) ? " ✓" : ""}` })));
  const confirmRed = () => c.risk !== "red" || confirm("This campaign is high risk for your channels. Make videos anyway?");

  // ---- promo: brainstorm, pick, make ----
  const mkNet = netSelect("cm-net");
  let mkLen = "short45";
  const lenBox = h("div", {});
  const pickLen = (v) => { mkLen = v; lenBox.replaceChildren(seg([["short30", "30 s"], ["short45", "45 s"], ["short60", "60 s"]], mkLen, pickLen, "Length")); };
  pickLen(c.card?.length?.max_s && c.card.length.max_s <= 35 ? "short30" : "short45");
  // the style: stock footage with a narrator (DeepSeek writes the script), or a Story stick film (Claude writes the story and draws it)
  let mkStyle = "stock", mkLook = "noir";
  const styleBox = h("div", {}), lookBox = h("div", {});
  const pickLook = (v) => { mkLook = v; lookBox.replaceChildren(seg([["noir", "Noir"], ["paper", "Storybook"], ["pop", "Pop"], ["atlas", "Talking maps"], ["islamic", "Islamic"]], mkLook, pickLook, "Story look")); };
  const pickStyle = (v) => { mkStyle = v; styleBox.replaceChildren(seg([["stock", "Stock footage"], ["story", "Story stick"]], mkStyle, pickStyle, "Style")); lookWrap.hidden = v !== "story"; styleNote.textContent = STYLE_NOTES[v]; };
  const STYLE_NOTES = { stock: "DeepSeek writes each script with the campaign's rules; the video uses stock footage and a narrator.",
    story: "Claude writes a stick-figure story with the campaign's rules and draws its film (about $0.30 a video, a few minutes each)." };
  const styleNote = h("p", { class: "muted small", style: "margin:0" });
  const lookWrap = h("div", { class: "field-wrap", hidden: true }, h("span", { class: "ed-label", text: "Look" }), lookBox);
  pickLook("noir");
  const mkStatus = h("p", { class: "muted small", style: "margin:0", hidden: true });
  const items = c.angles?.items || [];
  const picks = items.map((a, i) => h("input", { type: "checkbox", value: String(i), checked: i < 3, "aria-label": a.title }));
  const angleList = items.length ? h("div", {}, items.map((a, i) => h("label", { class: "listrow", style: "align-items:flex-start;cursor:pointer" }, picks[i],
    h("div", { style: "flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:3px" },
      h("div", { style: "font-weight:500", text: `${i + 1}. ${a.title}` }),
      h("div", { class: "small", text: `Hook: ${a.hook}` }),
      h("div", { class: "muted small", text: a.idea }),
      a.brand_moment ? h("div", { class: "muted small", text: `Brand: ${a.brand_moment}` }) : null)))) : null;
  const brainstorm = h("button", { class: items.length ? "btn" : "btn primary", type: "button", text: items.length ? "Brainstorm again" : "Brainstorm 10 angles", onclick: async (e) => {
    const b = e.currentTarget; b.disabled = true; mkStatus.hidden = false; mkStatus.textContent = "DeepSeek is brainstorming… (about 20–40 s)";
    try { await campaignCall({ action: "angles", campaign_id: c.id, channel_id: mkNet.value }); render(); }
    catch (err) { toast(err.message); mkStatus.textContent = err.message; b.disabled = false; }
  } });
  const makeBtn = items.length ? h("button", { class: "btn primary", type: "button", text: "Make the ticked videos", onclick: async (e) => {
    const chosen = picks.filter((p) => p.checked).map((p) => items[Number(p.value)]);
    if (!chosen.length) return toast("Tick at least one angle");
    if (chosen.length > 5) return toast("5 videos at a time at most");
    if (!confirmRed()) return;
    const b = e.currentTarget; b.disabled = true; brainstorm.disabled = true; mkStatus.hidden = false;
    let ok = 0;
    for (const [i, angle] of chosen.entries()) {
      mkStatus.textContent = mkStyle === "story" ? `Starting film ${i + 1} of ${chosen.length}: ${angle.title}…` : `Writing script ${i + 1} of ${chosen.length}: ${angle.title}…`;
      try { await campaignCall({ action: "make", campaign_id: c.id, channel_id: mkNet.value, angle, length: mkLen, style: mkStyle, look: mkLook, confirm_red: c.risk === "red" }); ok++; }
      catch (err) { toast(`${angle.title}: ${err.message}`); }
    }
    toast(`${ok} video${ok === 1 ? "" : "s"} started. They show below and wait for your approval.`);
    render();
  } }) : null;
  pickStyle("stock");
  const makeCard = c.content_type !== "clipping" ? h("section", { class: "card" }, h("h2", { text: "Make videos" }),
    h("p", { class: "muted small", text: "DeepSeek brainstorms angles for the network; each ticked angle becomes a video made with the campaign's rules, with no music. Nothing is published: every video waits for your approval below." }),
    h("div", { class: "form-grid" }, h("div", { class: "field-wrap" }, h("label", { for: "cm-net", text: "Network" }), mkNet),
      h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Length" }), lenBox),
      h("div", { class: "field-wrap" }, h("span", { class: "ed-label", text: "Style" }), styleBox), lookWrap),
    styleNote,
    h("div", { class: "row" }, brainstorm, makeBtn, items.length ? h("span", { class: "muted small", text: `${items.length} angles for ${channelById(c.angles.channel_id)?.title || "a network"} · ${ago(c.angles.at)}` }) : null),
    mkStatus, angleList) : null;

  // ---- their long videos: into the Clipper with the campaign's rules ----
  const sources = await q(sb.from("clip_sources").select("id,title,status,progress,step,error,created_at").eq("settings->>campaign_id", c.id).order("created_at", { ascending: false }));
  const lvNet = netSelect("cl-camp-net");
  const lvLink = h("input", { class: "field", id: "cl-camp-link", type: "url", placeholder: "Their Google Drive, Dropbox or direct .mp4 link", autocomplete: "off" });
  const lvStatus = h("p", { class: "muted small", style: "margin:0", hidden: true });
  const lvSettings = () => ({ count: 3, min_s: Math.max(10, c.card?.length?.min_s || 20), max_s: Math.min(90, c.card?.length?.max_s || 55), language: "auto", channel_id: lvNet.value, campaign_id: c.id });
  const lvTitle = () => `${c.brand || c.title} · ${new Date().toLocaleDateString("en-GB")}`;
  const lvFile = h("input", { type: "file", accept: "video/*", hidden: true, onchange: async () => {
    const f = lvFile.files[0]; if (!f) return;
    if (f.size > 5 * 1024 ** 3) return toast("Files up to 5 GB");
    lvStatus.hidden = false; lvStatus.textContent = "Preparing the upload…";
    try {
      const r = await clipperCall({ action: "upload_start", title: f.name.replace(/\.[^.]+$/, ""), settings: lvSettings(), size: f.size });
      await uploadToServer(f, r.put_url, (pct) => { lvStatus.textContent = `Uploading to your server: ${pct}%`; });
      await clipperCall({ action: "uploaded", source_id: r.source_id });
      toast("Sent to the Clipper"); render();
    } catch (err) { toast(err.message); lvStatus.textContent = err.message; }
  } });
  const longCard = h(c.content_type === "clipping" ? "section" : "details", { class: "card" },
    c.content_type === "clipping" ? h("h2", { text: "Their long videos → Shorts" }) : h("summary", { text: "They gave a long video? Cut it into Shorts" }),
    h("p", { class: "muted small", text: "The Clipper finds the best moments and writes the hooks and captions with the campaign's rules. Review and render the Shorts in the Clipper; finished ones come back here for your approval. Only use videos the brand gave you." }),
    h("div", { class: "form-grid" }, h("div", { class: "field-wrap" }, h("label", { for: "cl-camp-link", text: "Video link" }), lvLink),
      h("div", { class: "field-wrap" }, h("label", { for: "cl-camp-net", text: "For network" }), lvNet)),
    h("div", { class: "row" },
      h("button", { class: "btn primary", type: "button", text: "Find the Shorts", onclick: async (e) => {
        if (!lvLink.value.trim()) return toast("Paste the link to their video file, or upload it");
        const b = e.currentTarget; b.disabled = true;
        try { const r = await clipperCall({ action: "start", title: lvTitle(), source_url: lvLink.value.trim(), settings: lvSettings() }); toast("Sent to the Clipper"); go(`#/clipper/${r.source_id}`); }
        catch (err) { toast(err.message); b.disabled = false; }
      } }),
      h("button", { class: "btn", type: "button", text: "Upload a file", onclick: () => lvFile.click() }), lvFile),
    lvStatus,
    sources.length ? sources.map((x) => { const [cls, label] = CLIP_STATUS[x.status] || ["info", x.status];
      return h("a", { class: "listrow link", href: `#/clipper/${x.id}` }, h("span", { class: `pill ${cls}`, text: label }),
        h("div", { style: "flex:1 1 200px;min-width:0" }, h("div", { text: x.title }), h("div", { class: "muted small", text: x.status === "failed" ? x.error || "" : x.step || ago(x.created_at) }))); }) : null);

  // ---- their files (logos, images, short clips) ----
  const folder = `materials/campaigns/${c.id}`;
  const { data: stored } = await sb.storage.from("renders").list(folder, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  const files = (stored || []).filter((f) => f.name && f.id);
  const signedFiles = files.length ? ((await sb.storage.from("renders").createSignedUrls(files.map((f) => `${folder}/${f.name}`), 6 * 3600)).data || []) : [];
  const upIn = h("input", { type: "file", multiple: true, hidden: true, onchange: async () => {
    for (const f of upIn.files) {
      if (f.size > 50 * 1024 ** 2) { toast(`${f.name}: files here are 50 MB at most. Long videos go to the Clipper above.`); continue; }
      const name = `${Date.now().toString(36)}-${f.name.replace(/[^\w.\-]+/g, "_")}`;
      const { error } = await sb.storage.from("renders").upload(`${folder}/${name}`, f, { contentType: f.type || undefined });
      if (error) toast(`${f.name}: ${error.message}`);
    }
    toast("Uploaded"); render();
  } });
  const filesCard = h("details", { class: "card", ...(files.length ? { open: true } : {}) }, h("summary", { text: `Their files${files.length ? ` (${files.length})` : ""}` }),
    h("p", { class: "muted small", text: "Logos, images, short clips or a song the brand gave you, up to 50 MB each. Kept here for the videos you make for them." }),
    h("div", { class: "row" }, h("button", { class: "btn", type: "button", text: "Upload files", onclick: () => upIn.click() }), upIn),
    files.map((f) => {
      const url = signedFiles.find((s) => s.path === `${folder}/${f.name}`)?.signedUrl;
      return h("div", { class: "listrow" }, h("a", { href: url || "#", target: "_blank", rel: "noopener", text: f.name.replace(/^[a-z0-9]+-/, "") }),
        h("span", { class: "muted small", text: f.metadata?.size ? `${fmtc(f.metadata.size)}B` : "" }),
        h("button", { class: "btn ghost", type: "button", text: "Delete", onclick: async () => {
          if (!confirm("Delete this file?")) return;
          await sb.storage.from("renders").remove([`${folder}/${f.name}`]); render();
        } }));
    }));

  // ---- the videos, and your approval ----
  const { posts } = await campaignCall({ action: "sync", campaign_id: c.id }).catch(() => ({ posts: [] }));
  const runIds = posts.filter((p) => p.status === "rendering" && p.video_run_id).map((p) => p.video_run_id);
  const runs = runIds.length ? await q(sb.from("video_runs").select("id,status,steps").in("id", runIds)) : [];
  const ideas = posts.length ? await q(sb.from("ideas").select("id,script,video_title,video_description").in("id", posts.map((p) => p.idea_id).filter(Boolean))) : [];
  const POST_STATUS = { rendering: ["info", "Making"], failed: ["crit", "Failed"], awaiting_approval: ["warn", "Waiting for you"], approved: ["ok", "Approved"],
    rejected: ["short", "Rejected"], scheduled: ["ok", "Scheduled"], live: ["ok", "Live"], submitted: ["ok", "Submitted"], paid: ["ok", "Paid"], draft: ["short", "Draft"] };
  const setPost = async (p, patch, msg) => { await q(sb.from("campaign_posts").update(patch).eq("id", p.id)); toast(msg); render(); };
  // where an approved video goes: the campaign's platforms that its network posts to
  const postNets = [...new Set(posts.map((p) => p.channel_id).filter(Boolean))];
  const scheds = postNets.length ? await q(sb.from("publish_schedules").select("channel_id,targets").in("channel_id", postNets)) : [];
  const PLAT_NAME = { youtube: "YouTube", facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", twitter: "X", x: "X" };
  const wanted = (c.platforms || []).map((x) => (x === "x" ? "twitter" : x));
  const placesFor = (channelId) => {
    const t = scheds.find((x) => x.channel_id === channelId)?.targets;
    const have = Array.isArray(t) ? t.map((x) => x.platform) : ["youtube"];
    return { auto: have.filter((x) => !wanted.length || wanted.includes(x)), manual: wanted.filter((x) => !have.includes(x)) };
  };
  const downloadBtn = (p) => h("button", { class: "btn", type: "button", text: "⬇ Download", onclick: async () => {
    const { data, error } = await sb.functions.invoke("studio", { body: { action: "video_link", job_id: p.render_job_id, download: true } });
    if (error || !data?.url) return toast("The video couldn't be loaded");
    location.href = data.url;
  } });
  const copyCaption = (p) => h("button", { class: "btn ghost", type: "button", text: "Copy caption", onclick: async () => {
    const idea = ideas.find((i) => i.id === p.idea_id);
    const text = [idea?.video_title || p.title, idea?.video_description || ""].filter(Boolean).join("\n\n");
    try { await navigator.clipboard.writeText(text); toast("Caption copied"); } catch { toast("Couldn't copy"); }
  } });
  /** Approve = schedule on every campaign platform the network posts to (next free slot, or a chosen time). */
  const approve = (p, holder) => {
    const bad = (p.checks || []).filter((k) => !k.ok).length;
    const { auto, manual } = placesFor(p.channel_id);
    const when = h("select", { class: "field", "aria-label": "When" }, h("option", { value: "next", text: "Next free slot" }), h("option", { value: "date", text: "Pick a time" }), h("option", { value: "now", text: "Publish now" }));
    const at = h("input", { class: "field", type: "datetime-local", hidden: true, "aria-label": "Time" });
    when.onchange = () => { at.hidden = when.value !== "date"; };
    const go_ = h("button", { class: "btn primary", type: "button", text: auto.length ? `Approve and schedule on ${auto.map((x) => PLAT_NAME[x] || x).join(" + ")}` : "Approve", onclick: async () => {
      if (bad && !confirm(`${bad} check${bad === 1 ? "" : "s"} failed. Approve anyway?`)) return;
      if (when.value === "date" && !at.value) return toast("Pick a time");
      go_.disabled = true;
      const w = when.value === "date" ? new Date(at.value).toISOString() : when.value;
      const errs = [];
      for (const platform of auto) {
        const { data, error } = await sb.functions.invoke("publish", { body: { action: "queue", render_job_id: p.render_job_id, when: w, platform } });
        let msg = error?.message || data?.error || null;
        if (error) { try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } }
        if (msg) errs.push(`${PLAT_NAME[platform] || platform}: ${msg}`);
      }
      await q(sb.from("campaign_posts").update({ status: auto.length && errs.length < auto.length ? "scheduled" : "approved", note: errs.join(" · ") || null }).eq("id", p.id));
      await campaignCall({ action: "sync", campaign_id: c.id }).catch(() => {});
      toast(errs.length ? errs.join(" · ") : auto.length ? "Approved and scheduled" : "Approved");
      render();
    } });
    holder.replaceChildren(h("div", { style: "display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--line);border-radius:12px" },
      auto.length ? h("div", { class: "row", style: "gap:8px" }, when, at) : null,
      h("div", { class: "muted small", text: [auto.length ? `Goes out on ${auto.map((x) => PLAT_NAME[x] || x).join(", ")} with the paid-promotion label on YouTube.` : "None of the campaign's platforms is connected on this network: approve it, then download and post it yourself.",
        manual.length ? `Post it yourself on ${manual.map((x) => PLAT_NAME[x] || x).join(", ")} (Download + Copy caption after approving).` : null].filter(Boolean).join(" ") }),
      h("div", { class: "row" }, go_, h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: () => holder.replaceChildren() }))));
  };
  const postCard = (p) => {
    const [cls, label] = POST_STATUS[p.status] || ["short", p.status];
    const approvePanel = h("div", {});
    const idea = ideas.find((i) => i.id === p.idea_id);
    const run = runs.find((r) => r.id === p.video_run_id);
    const step = run?.steps?.find((s) => s.status === "running") || run?.steps?.filter((s) => s.status === "done").pop();
    const body = h("div", { style: "display:flex;flex-direction:column;gap:10px;min-width:0;flex:1 1 300px" });
    body.append(h("div", { class: "row", style: "gap:8px" }, h("span", { class: `pill ${cls}`, text: label }), h("strong", { text: p.title || "Untitled" })),
      h("div", { class: "muted small", text: [channelById(p.channel_id)?.title, p.angle, ago(p.created_at)].filter(Boolean).join(" · ") }));
    if (p.status === "rendering") body.append(h("div", { class: "muted small", text: step ? `${step.status === "running" ? "Now" : "Done"}: ${step.key}${step.detail ? ` (${step.detail})` : ""}` : "Starting on GitHub…" }));
    if (p.note && ["failed", "rejected"].includes(p.status)) body.append(h("div", { class: "down small", text: p.note }));
    if (p.checks?.length && p.status !== "rendering") body.append(h("ul", { style: "margin:0;padding-left:0;list-style:none;display:flex;flex-direction:column;gap:3px" },
      p.checks.map((k) => h("li", { class: k.ok ? "small" : "down small", text: `${k.ok ? "✓" : "✕"} ${k.name}: ${k.detail}` }))));
    const player = h("div", { style: "flex:0 0 200px;max-width:200px" });
    if (p.render_job_id && !["rendering", "failed"].includes(p.status)) {
      const btn = h("button", { class: "btn", type: "button", text: "▶ Watch", onclick: async () => {
        btn.disabled = true;
        const { data, error } = await sb.functions.invoke("studio", { body: { action: "video_link", job_id: p.render_job_id } });
        if (error || !data?.url) { toast("The video couldn't be loaded"); btn.disabled = false; return; }
        player.replaceChildren(h("video", { src: data.url, controls: true, autoplay: true, playsinline: true, style: "width:100%;border-radius:12px;background:#000;aspect-ratio:9/16" }));
      } });
      player.append(btn);
    }
    const edit = idea && !p.clip_id ? h("details", {}, h("summary", { class: "small", text: "Edit the script and render again" }), (() => {
      const t = h("input", { class: "field", value: idea.video_title || p.title || "", "aria-label": "Title" });
      const d = h("textarea", { class: "field", rows: 4, value: idea.video_description || "", "aria-label": "Description" });
      const s = h("textarea", { class: "field", rows: 10, value: idea.script || "", "aria-label": "Script", style: "font:12.5px/1.45 var(--mono, monospace)" });
      return h("div", { style: "display:flex;flex-direction:column;gap:8px;margin-top:8px" }, t, d, s,
        h("button", { class: "btn", type: "button", text: "Save and render again", onclick: async (e) => {
          e.currentTarget.disabled = true;
          try { await campaignCall({ action: "rerender", post_id: p.id, title: t.value, description: d.value, script: s.value }); toast("Rendering again"); render(); }
          catch (err) { toast(err.message); e.currentTarget.disabled = false; }
        } }));
    })()) : null;
    if (edit && ["awaiting_approval", "failed", "rejected"].includes(p.status)) body.append(edit);
    const actions = h("div", { class: "row" });
    if (p.status === "awaiting_approval") actions.append(
      h("button", { class: "btn primary", type: "button", text: "Approve…", onclick: () => approve(p, approvePanel) }),
      h("button", { class: "btn ghost", type: "button", text: "Reject", onclick: () => { const why = prompt("Why? (optional)"); if (why === null) return; setPost(p, { status: "rejected", note: why || "Rejected" }, "Rejected"); } }));
    if (p.status === "failed" && !p.clip_id) actions.append(h("button", { class: "btn", type: "button", text: "Try again", onclick: async (e) => {
      e.currentTarget.disabled = true;
      try { await campaignCall({ action: "rerender", post_id: p.id }); toast("Started again"); render(); } catch (err) { toast(err.message); }
    } }));
    if (["approved", "scheduled", "live", "submitted", "paid"].includes(p.status)) {
      for (const l of p.links || []) body.append(h("div", { class: l.status === "failed" ? "down small" : "small" },
        `${PLAT_NAME[l.platform] || l.platform}: ${l.status === "scheduled" && l.slot_at ? `scheduled ${when(l.slot_at)}` : l.status}${l.error ? ` (${l.error})` : ""} `,
        l.url ? h("a", { href: l.url, target: "_blank", rel: "noopener", text: "open" }) : null));
      if (p.note && p.status !== "rejected") body.append(h("div", { class: "down small", text: p.note }));
      if (["live", "submitted", "paid"].includes(p.status)) body.append(h("div", { class: "row", style: "gap:14px" },
        h("span", {}, h("strong", { text: fmt(p.views) }), h("span", { class: "muted small", text: " views" })),
        h("span", {}, h("strong", { text: money(p.est_payout) }), h("span", { class: "muted small", text: c.cap_per_post && Number(p.est_payout) >= Number(c.cap_per_post) ? " (cap reached)" : " estimated" })),
        p.views_at ? h("span", { class: "muted small", text: `views ${ago(p.views_at)}` }) : null));
      const { manual } = placesFor(p.channel_id);
      const row = h("div", { class: "row" });
      if (p.render_job_id) row.append(downloadBtn(p), copyCaption(p));
      if (p.status === "approved" && p.render_job_id && placesFor(p.channel_id).auto.length) row.append(h("button", { class: "btn", type: "button", text: "Schedule…", onclick: () => approve(p, approvePanel) }));
      if (p.status === "live") row.append(h("button", { class: "btn", type: "button", text: "Mark submitted", onclick: () => setPost(p, { status: "submitted", submitted_at: new Date().toISOString() }, "Marked as submitted") }));
      if (p.status === "submitted") row.append(h("button", { class: "btn", type: "button", text: "Mark paid", onclick: () => setPost(p, { status: "paid", paid_at: new Date().toISOString() }, "Marked as paid") }));
      if (manual.length && p.status !== "paid") body.append(h("div", { class: "muted small", text: `Post it yourself on ${manual.map((x) => PLAT_NAME[x] || x).join(", ")}: download it and copy the caption.` }));
      body.append(row);
    }
    if (actions.childNodes.length) body.append(actions);
    body.append(approvePanel);
    return h("div", { class: "listrow", style: "align-items:flex-start;gap:16px" }, player, body);
  };
  const waiting = posts.filter((p) => p.status === "awaiting_approval").length;
  // ---- results: views, money, submission links, alerts ----
  const out = posts.filter((p) => ["live", "submitted", "paid"].includes(p.status));
  const earned = out.reduce((a, p) => a + Number(p.est_payout || 0), 0);
  const paid = posts.filter((p) => p.status === "paid").reduce((a, p) => a + Number(p.est_payout || 0), 0);
  const toSubmit = posts.filter((p) => p.status === "live" && (p.links || []).some((l) => l.url));
  const alerts = [];
  const days = c.deadline ? Math.ceil((Date.parse(`${c.deadline}T23:59:59Z`) - Date.now()) / 864e5) : null;
  if (days !== null && days < 0) alerts.push(["crit", `The campaign ended on ${c.deadline}.`]);
  else if (days !== null && days <= 2) alerts.push(["warn", `Ends in ${days} day${days === 1 ? "" : "s"} (${c.deadline}): submit your links.`]);
  if (c.budget && earned >= 0.9 * Number(c.budget)) alerts.push(["warn", `About ${Math.round((earned / c.budget) * 100)}% of the ${money(c.budget)} budget is used by your posts alone: the campaign may close soon.`]);
  for (const p of out) if (c.cap_per_post && Number(p.est_payout) >= Number(c.cap_per_post)) alerts.push(["ok", `"${p.title}" reached the ${money(c.cap_per_post)} cap: more views won't pay more.`]);
  for (const p of out) if (p.views_at && Date.now() - Date.parse(p.created_at) > 3 * 864e5 && Number(p.views) < 300) alerts.push(["warn", `"${p.title}" has only ${fmt(p.views)} views after 3 days: try a new hook on the next one.`]);
  if (toSubmit.length) alerts.push(["info", `${toSubmit.length} live post${toSubmit.length === 1 ? "" : "s"} to submit on ${/whop/i.test(c.source_url || c.source_text || "") ? "Whop" : "the campaign page"}.`]);
  if (c.card?.bio_link && out.length) alerts.push(["info", `Check that ${c.card.bio_link} is in your bio on ${(c.platforms || []).map((x) => PLAT_NAME[x] || x).join(", ") || "every platform"}: it can't be set automatically.`]);
  const resultsCard = posts.some((p) => ["approved", "scheduled", "live", "submitted", "paid"].includes(p.status)) ? h("section", { class: "card" }, h("h2", { text: "Results" }),
    h("section", { class: "stats" },
      stat("Live posts", String(out.length), `${posts.filter((p) => p.status === "scheduled").length} scheduled`),
      stat("Views", fmt(out.reduce((a, p) => a + Number(p.views || 0), 0)), "YouTube, refreshed once a day"),
      stat("Estimated earnings", money(earned), c.budget ? `of ${money(c.budget)} budget` : "views × rate, capped per post"),
      stat("Paid", money(paid), `${posts.filter((p) => p.status === "submitted").length} submitted, waiting`)),
    alerts.length ? h("ul", { style: "margin:12px 0 0;padding-left:0;list-style:none;display:flex;flex-direction:column;gap:6px" },
      alerts.map(([k, t]) => h("li", { class: "row", style: "gap:8px;flex-wrap:nowrap;align-items:flex-start" }, h("span", { class: `pill ${k}`, text: { crit: "!", warn: "Note", ok: "✓", info: "To do" }[k] }), h("span", { class: "small", text: t })))) : null,
    toSubmit.length ? h("div", { class: "row", style: "margin-top:12px" }, h("button", { class: "btn primary", type: "button", text: `Copy ${toSubmit.length} link${toSubmit.length === 1 ? "" : "s"} to submit`, onclick: async () => {
      const text = toSubmit.flatMap((p) => (p.links || []).filter((l) => l.url && (!wanted.length || wanted.includes(l.platform))).map((l) => l.url)).join("\n");
      try { await navigator.clipboard.writeText(text); toast("Links copied: paste them in the campaign's submission form, then press Mark submitted"); } catch { prompt("Copy these links:", text); }
    } }), h("button", { class: "btn ghost", type: "button", text: "Mark all submitted", onclick: async () => {
      await q(sb.from("campaign_posts").update({ status: "submitted", submitted_at: new Date().toISOString() }).in("id", toSubmit.map((p) => p.id)));
      toast("Marked as submitted"); render();
    } })) : null) : null;
  const videosCard = h("section", { class: "card" }, h("h2", { text: `Videos${waiting ? ` · ${waiting} waiting for you` : ""}` }),
    posts.length ? posts.map(postCard) : empty(c.content_type === "clipping" ? "No Shorts yet. Send their long video to the Clipper above." : "No videos yet. Brainstorm angles above, tick the best ones and make them."));
  if (posts.some((p) => p.status === "rendering" || (p.links || []).some((l) => ["queued", "uploading"].includes(l.status)))) state.timer = setInterval(async () => {
    if (parseRoute().name !== "campaign" || document.querySelector(".card details[open] textarea:focus")) return;
    const { posts: now } = await campaignCall({ action: "sync", campaign_id: c.id }).catch(() => ({ posts }));
    const runsNow = runIds.length ? await q(sb.from("video_runs").select("id,status,steps").in("id", runIds)).catch(() => runs) : [];
    if (JSON.stringify(now.map((p) => p.status)) !== JSON.stringify(posts.map((p) => p.status)) || JSON.stringify(runsNow) !== JSON.stringify(runs)) render();
  }, 30000);

  return [head, pills, risk, numbers, resultsCard, rules, networks, newAcc, videosCard, makeCard, longCard, filesCard, edit, source];
};

VIEWS.calendar = async () => {
  await publishCall({ action: "blotato_sync" }).catch(() => {});  // a calendar without it still shows what the app knows
  const rows = await q(sb.from("publish_queue").select("*").neq("status", "cancelled").order("slot_at", { ascending: true, nullsFirst: false }).limit(1000));
  if (!calendar.anchor) calendar.anchor = new Date();
  const posts = rows.filter((r) => (state.channel === "all" || r.channel_id === state.channel)
    && (calendar.platform === "all" || (r.platform || "youtube") === calendar.platform)
    && (calendar.status === "all" || postStatus(r) === calendar.status));
  const byDay = new Map();
  for (const r of posts) { const k = dayKey(postTime(r)); byDay.set(k, [...(byDay.get(k) || []), r]); }
  for (const list of byDay.values()) list.sort((a, b) => postTime(a) - postTime(b));

  const a = calendar.anchor;
  const first = calendar.mode === "week" ? weekStart(a) : weekStart(new Date(a.getFullYear(), a.getMonth(), 1));
  const lastOfMonth = new Date(a.getFullYear(), a.getMonth() + 1, 0);
  const count = calendar.mode === "week" ? 7 : Math.ceil(((lastOfMonth - first) / 864e5 + 1) / 7) * 7;
  const days = Array.from({ length: count }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
  const title = calendar.mode === "week"
    ? `${days[0].toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`
    : a.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const move = (step) => {
    calendar.anchor = calendar.mode === "week" ? new Date(a.getFullYear(), a.getMonth(), a.getDate() + step * 7) : new Date(a.getFullYear(), a.getMonth() + step, 1);
    calendar.open = null; render();
  };
  const today = dayKey(new Date());

  const chip = (r) => {
    const status = postStatus(r);
    const platform = r.platform || "youtube";
    return h("button", { class: `cal-post ${POST_STATUS[status]?.[0] || "info"}`, type: "button", "aria-expanded": calendar.open === r.id,
      "aria-label": `${POST_STATUS[status]?.[1] || status}, ${PLATFORM_NAMES[platform]}, ${r.title}`,
      onclick: () => { calendar.open = calendar.open === r.id ? null : r.id; render(); } },
      h("span", { class: "cal-tag", text: PLATFORM_TAGS[platform] }),
      h("span", { class: "cal-time", text: postTime(r).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) }),
      h("span", { class: "cal-title", dir: "auto", text: r.title }));
  };
  const grid = h("div", { class: `cal-grid cal-${calendar.mode}` },
    days.slice(0, 7).map((d) => h("div", { class: "cal-head", "aria-hidden": "true", text: d.toLocaleDateString(undefined, { weekday: "short" }) })),
    days.map((d) => {
      const k = dayKey(d);
      const list = byDay.get(k) || [];
      return h("div", { class: `cal-day${d.getMonth() !== a.getMonth() && calendar.mode === "month" ? " other" : ""}${k === today ? " today" : ""}${list.length ? "" : " no-posts"}`, role: "group", "aria-label": d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) },
        h("div", { class: "cal-date" }, h("span", { class: "cal-long", text: d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) }), h("span", { class: "cal-short", text: String(d.getDate()) })),
        list.map(chip));
    }));

  const openPost = rows.find((r) => r.id === calendar.open);
  const detail = () => {
    const r = openPost;
    const status = postStatus(r);
    const link = postLink(r);
    return h("section", { class: "card cal-detail", "aria-label": "Post details" },
      h("div", { class: "card-head" }, h("h2", { dir: "auto", text: r.title }), h("span", { class: `pill ${POST_STATUS[status]?.[0] || "info"}`, text: POST_STATUS[status]?.[1] || status })),
      h("div", { class: "muted small", text: [PLATFORM_NAMES[r.platform || "youtube"], channelById(r.channel_id)?.title, postTime(r).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" }), r.method === "blotato" ? "through Blotato" : "direct"].filter(Boolean).join(" · ") }),
      r.description ? h("p", { class: "small cal-text", dir: "auto", text: r.description }) : null,
      r.error ? h("pre", { class: "err", text: r.error }) : null,
      h("div", { class: "row" },
        link ? h("a", { class: "btn small primary", href: link, target: "_blank", rel: "noopener", text: "View post" }) : null,
        r.youtube_video_id ? h("a", { class: "btn small", href: `https://studio.youtube.com/video/${r.youtube_video_id}/edit`, target: "_blank", rel: "noopener", text: "YouTube Studio" }) : null,
        r.method === "blotato" && status === "scheduled" ? h("a", { class: "btn small", href: "https://my.blotato.com/calendar", target: "_blank", rel: "noopener", text: "Open in Blotato" }) : null,
        r.status === "failed" ? h("button", { class: "btn small primary", type: "button", text: "Retry", onclick: async () => {
          try { await publishCall({ action: "queue", render_job_id: r.render_job_id, platform: r.platform, when: r.slot_at && Date.parse(r.slot_at) > Date.now() + 20 * 60e3 ? r.slot_at : "next" }); toast("Queued again"); } catch (e) { toast(e.message); } render();
        } }) : null,
        ["queued", "failed"].includes(r.status) ? h("button", { class: "btn small ghost", type: "button", text: "Cancel post", onclick: async () => {
          try { await publishCall({ action: "cancel", queue_id: r.id }); toast("Cancelled"); calendar.open = null; } catch (e) { toast(e.message); } render();
        } }) : null,
        r.run_url ? h("a", { class: "btn small ghost", href: r.run_url, target: "_blank", rel: "noopener", text: "Log" }) : null));
  };

  const menu = (label, value, options, onchange) => h("label", { class: "cal-filter" }, h("span", { class: "muted small", text: label }),
    h("select", { class: "field", onchange: (e) => onchange(e.target.value) }, options.map(([v, t]) => h("option", { value: v, selected: v === value, text: t }))));
  const toolbar = h("div", { class: "cal-bar" },
    h("div", { class: "row" },
      h("button", { class: "btn small", type: "button", "aria-label": calendar.mode === "week" ? "Previous week" : "Previous month", text: "‹", onclick: () => move(-1) }),
      h("button", { class: "btn small", type: "button", text: "Today", onclick: () => { calendar.anchor = new Date(); calendar.open = null; render(); } }),
      h("button", { class: "btn small", type: "button", "aria-label": calendar.mode === "week" ? "Next week" : "Next month", text: "›", onclick: () => move(1) }),
      h("h2", { class: "cal-month", "aria-live": "polite", text: title })),
    h("div", { class: "row" },
      h("div", { class: "chips-tabs", role: "group", "aria-label": "View" }, [["month", "Month"], ["week", "Week"]].map(([v, t]) => h("button", { class: "chip-tab", type: "button", "aria-pressed": calendar.mode === v, text: t, onclick: () => { calendar.mode = v; render(); } }))),
      menu("Platform", calendar.platform, [["all", "All"], ...Object.entries(PLATFORM_NAMES)], (v) => { calendar.platform = v; calendar.open = null; render(); }),
      menu("Status", calendar.status, [["all", "All"], ...Object.entries(POST_STATUS).map(([k, [, t]]) => [k, t])], (v) => { calendar.status = v; calendar.open = null; render(); })));

  const shown = days.reduce((n, d) => n + (byDay.get(dayKey(d))?.length || 0), 0);
  if (rows.some((r) => ["queued", "uploading"].includes(r.status))) state.timer = setInterval(() => render(), 30000);
  return [pageHead("Calendar", "Every post in one place: scheduled, published or failed."),
    h("section", { class: "card" }, toolbar, grid, shown ? null : h("p", { class: "muted small cal-none", text: "No posts here. Finished videos appear once you schedule them in Publish." })),
    openPost ? detail() : null];
};

VIEWS.channels = async () => {
  const [rows, snaps, vids, scheds] = await Promise.all([
    networkOverview(28),
    q(sb.from("channel_snapshots").select("channel_id,total_views,captured_at").order("captured_at", { ascending: false }).limit(300)),
    q(sb.from("v_own_video_latest").select("channel_id,views,likes,published_at")),
    q(sb.from("publish_schedules").select("*")),
  ]);
  const live = liveCounts(snaps, vids);
  const scheduleOf = (id) => scheds.find((x) => x.channel_id === id);
  const name = h("input", { id: "net-name", class: "field", required: true, maxlength: 60, placeholder: "Dark Psychology" });
  const niche = h("select", { id: "net-niche", class: "field" }, h("option", { value: "", text: "No niche" }), realNiches().map((n) => h("option", { value: n.id, text: n.name })));
  const language = h("select", { id: "net-lang", class: "field" }, LANGS.map(([v, t]) => h("option", { value: v, text: t })));
  const form = h("form", { class: "card net-new", hidden: true, onsubmit: async (e) => {
    e.preventDefault();
    const title = name.value.trim();
    if (!title) return;
    try {
      const created = await q(sb.from("channels").insert({ title, network_name: title, niche_id: niche.value || null, language: language.value, video_style: { language: language.value } }).select().single());
      await q(sb.from("publish_schedules").upsert({ channel_id: created.id, enabled: false, targets: [] }, { onConflict: "channel_id" }));
      await loadShared();
      state.channel = created.id; store.set("ytc.channel", created.id); renderBus();
      toast("Network created. Now connect its accounts.");
      go(`#/channel/${created.id}`);
    } catch (err) { toast(err.message); }
  } },
    h("h2", { text: "New network" }),
    h("div", { class: "form-grid" },
      h("div", { class: "field-wrap" }, h("label", { for: "net-name", text: "Name" }), name),
      h("div", { class: "field-wrap" }, h("label", { for: "net-niche", text: "Niche" }), niche),
      h("div", { class: "field-wrap" }, h("label", { for: "net-lang", text: "Language" }), language)),
    h("div", { class: "row" }, h("button", { class: "btn primary", type: "submit", text: "Create network" }), h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: () => { form.hidden = true; } })));
  const openForm = () => { form.hidden = false; name.focus(); };
  return [
    pageHead("Networks", "One brand, all its accounts: YouTube, TikTok, Instagram, X and Facebook.",
      h("button", { class: "btn", type: "button", text: "Refresh stats", onclick: (e) => refreshChannel(null, e.currentTarget) }),
      h("button", { class: "btn primary", type: "button", text: "+ New network", onclick: openForm })),
    form,
    rows.length ? h("section", { class: "grid-cards wide" }, rows.map((r) => {
      const c = channelById(r.channel_id);
      const targets = targetsOfSchedule(scheduleOf(r.channel_id) || (c?.youtube_channel_id ? { channel_id: r.channel_id, method: "youtube" } : null));
      return h("a", { class: "ch-card", href: `#/channel/${r.channel_id}` },
        h("div", { class: "row", style: "gap:12px;flex-wrap:nowrap" }, r.thumbnail_url ? h("img", { class: "avatar", src: r.thumbnail_url, alt: "" }) : h("span", { class: "avatar" }),
          h("div", { style: "min-width:0" }, h("div", { style: "font-weight:600", text: r.title }), h("div", { class: "muted small", text: `${r.niche_name || "No niche"} · ${(r.language || "—").toUpperCase()}` }))),
        h("div", { class: "net-chips", "aria-label": "Accounts" }, Object.entries(PLATFORM_NAMES).map(([k, label]) => {
          const on = targets.some((x) => x.platform === k);
          return h("span", { class: `pill ${on ? "ok" : "short"}`, text: on ? label : `${label} off` });
        })),
        c?.youtube_channel_id ? h("div", { class: "stats3" },
          h("div", {}, h("span", { text: "Subscribers" }), h("span", { class: "mono", text: fmt(r.subscribers) })),
          h("div", {}, h("span", { text: "Total views" }), h("span", { class: "mono", text: fmt(live[r.channel_id]?.views) })),
          h("div", {}, h("span", { text: "Likes" }), h("span", { class: "mono", text: fmt(live[r.channel_id]?.likes) }))) : h("div", { class: "muted small", text: "No YouTube channel yet" }),
        c?.youtube_channel_id ? h("div", { class: "muted small", text: `Updated ${ago(c.stats_synced_at)}` }) : null);
    })) : empty("No networks yet.", h("button", { class: "btn primary", type: "button", text: "Create a network", onclick: openForm })),
  ];
};

/** The accounts of one network, and where its videos start from. */
function networkPanels(chRow, sc, blotato, metaPages = [], fbFailed = 0) {
  const id = chRow.id;
  const hasYoutube = !!chRow.youtube_channel_id;
  const saved = targetsOfSchedule(sc || (hasYoutube ? { channel_id: id, method: "youtube" } : null));
  const savedOf = (platform) => saved.find((x) => x.platform === platform);
  const accountsFor = (platform) => (blotato.accounts || []).filter((a) => a.platform === platform);
  const keyOf = (a) => (a.page_id ? `${a.id}:${a.page_id}` : a.id);
  const menu = (platform, off) => {
    const t = savedOf(platform);
    const current = t?.account_id ? (t.page_id ? `${t.account_id}:${t.page_id}` : String(t.account_id)) : "";
    const list = accountsFor(platform);
    return h("select", { class: "field", "aria-label": `${PLATFORM_NAMES[platform]} account` }, h("option", { value: "", text: off }),
      list.map((a) => h("option", { value: keyOf(a), selected: keyOf(a) === current, text: a.name })),
      current && !list.some((a) => keyOf(a) === current) ? h("option", { value: current, selected: true, text: `Account ${current} (not found in Blotato)` }) : null);
  };
  const status = (platform, select) => {
    const label = () => {
      if (!select.value) return ["short", "Off"];
      if (blotato.error) return ["warn", "Can't check"];
      return accountsFor(platform).some((a) => keyOf(a) === select.value) ? ["ok", "Connected"] : ["crit", "Not found"];
    };
    const pill = h("span", {});
    const show = () => { const [cls, text] = label(); pill.className = `pill ${cls}`; pill.textContent = text; };
    select.addEventListener("change", show); show();
    return pill;
  };
  const yt = savedOf("youtube");
  const ytMethod = h("select", { class: "field", "aria-label": "How YouTube posts" }, [["youtube", "Direct"], ["blotato", "Through Blotato"], ["off", "Don't post"]].map(([v, t]) => h("option", { value: v, selected: (yt ? yt.method || "youtube" : "off") === v, text: t })));
  const ytBlotato = menu("youtube", "Choose an account");
  const ytWrap = h("div", {}, ytBlotato);
  const showYt = () => { ytWrap.hidden = ytMethod.value !== "blotato"; };
  ytMethod.addEventListener("change", showYt); showYt();
  const ytPill = h("span", { class: `pill ${chRow.connected ? "ok" : hasYoutube ? "warn" : "short"}`, text: chRow.connected ? "Connected" : hasYoutube ? "Public stats only" : "Not connected" });
  const tiktok = menu("tiktok", "Don't post");
  const ttPrivacy = h("select", { class: "field", "aria-label": "TikTok visibility" }, [["PUBLIC_TO_EVERYONE", "Public"], ["SELF_ONLY", "Only me"], ["MUTUAL_FOLLOW_FRIENDS", "Friends"], ["FOLLOWER_OF_CREATOR", "Followers"]].map(([v, t]) => h("option", { value: v, selected: (savedOf("tiktok")?.privacy || "PUBLIC_TO_EVERYONE") === v, text: t })));
  const ttAi = h("input", { type: "checkbox", checked: savedOf("tiktok")?.ai !== false });
  // Instagram: the professional account linked to a Facebook Page connected directly (Reels through the Graph API), or one through Blotato
  const igSaved = savedOf("instagram");
  const igCurrent = igSaved?.method === "meta" && igSaved.page_id ? `meta:${igSaved.page_id}` : igSaved?.account_id ? (igSaved.page_id ? `${igSaved.account_id}:${igSaved.page_id}` : String(igSaved.account_id)) : "";
  const igMeta = metaPages.filter((pg) => pg.ig_user_id);
  const igBlotato = accountsFor("instagram");
  const instagram = h("select", { class: "field", "aria-label": "Instagram account" }, h("option", { value: "", text: "Don't post" }),
    igMeta.length ? h("optgroup", { label: "Direct (through a Facebook Page)" }, igMeta.map((pg) => h("option", { value: `meta:${pg.page_id}`, selected: igCurrent === `meta:${pg.page_id}`, text: `@${pg.ig_username || pg.ig_user_id} (${pg.name})` }))) : null,
    igBlotato.length ? h("optgroup", { label: "Through Blotato" }, igBlotato.map((a) => h("option", { value: keyOf(a), selected: keyOf(a) === igCurrent, text: a.name }))) : null,
    igCurrent && !igMeta.some((pg) => `meta:${pg.page_id}` === igCurrent) && !igBlotato.some((a) => keyOf(a) === igCurrent) ? h("option", { value: igCurrent, selected: true, text: "Saved account (not found)" }) : null);
  const igPill = h("span", {});
  const showIg = () => {
    const v = instagram.value;
    const page = v.startsWith("meta:") ? metaPages.find((pg) => `meta:${pg.page_id}` === v) : null;
    const [cls, text] = !v ? ["short", "Off"] : v.startsWith("meta:") ? (!page?.ig_user_id ? ["crit", "Not found"] : page.needs_reconnect ? ["crit", "Reconnect needed"] : ["ok", "Connected"])
      : blotato.error ? ["warn", "Can't check"] : igBlotato.some((a) => keyOf(a) === v) ? ["ok", "Through Blotato"] : ["crit", "Not found"];
    igPill.className = `pill ${cls}`; igPill.textContent = text;
  };
  instagram.addEventListener("change", showIg); showIg();
  const igHint = h("span", { class: "muted small", text: igMeta.length ? "Reels of 3 to 90 s, 9:16. They go out at their slot." : "To post Reels directly, link an Instagram professional account to your Facebook Page, then Reconnect Facebook." });
  const x = menu("twitter", "Don't post");
  // Pinterest (through Blotato): the account, then the board the video pins go to. The pin links to the recipe or product page.
  const pinterest = menu("pinterest", "Don't post");
  const pinBoard = h("select", { class: "field", "aria-label": "Pinterest board" });
  const fillBoards = () => {
    const acc = accountsFor("pinterest").find((a) => keyOf(a) === pinterest.value);
    const savedBoard = savedOf("pinterest")?.board_id ? String(savedOf("pinterest").board_id) : "";
    const boards = acc?.boards || [];
    pinBoard.replaceChildren(h("option", { value: "", text: boards.length ? "Choose a board" : "No board found" }),
      ...boards.map((b) => h("option", { value: b.id, selected: b.id === savedBoard, text: b.name })),
      ...(savedBoard && !boards.some((b) => b.id === savedBoard) ? [h("option", { value: savedBoard, selected: true, text: savedOf("pinterest")?.board_name || `Board ${savedBoard}` })] : []));
    if (!pinBoard.value && boards.length === 1) pinBoard.value = boards[0].id;
    pinBoard.hidden = !pinterest.value;
  };
  pinterest.addEventListener("change", fillBoards); fillBoards();
  // Facebook: a Page connected directly (Connect Facebook), or one through Blotato
  const fbSaved = savedOf("facebook");
  const fbCurrent = fbSaved?.method === "meta" && fbSaved.page_id ? `meta:${fbSaved.page_id}` : fbSaved?.account_id ? (fbSaved.page_id ? `${fbSaved.account_id}:${fbSaved.page_id}` : String(fbSaved.account_id)) : "";
  const fbBlotato = accountsFor("facebook");
  const facebook = h("select", { class: "field", "aria-label": "Facebook Page" }, h("option", { value: "", text: "Don't post" }),
    metaPages.length ? h("optgroup", { label: "Direct (Connect Facebook)" }, metaPages.map((pg) => h("option", { value: `meta:${pg.page_id}`, selected: fbCurrent === `meta:${pg.page_id}`, text: pg.name }))) : null,
    fbBlotato.length ? h("optgroup", { label: "Through Blotato" }, fbBlotato.map((a) => h("option", { value: keyOf(a), selected: keyOf(a) === fbCurrent, text: a.name }))) : null,
    fbCurrent && !metaPages.some((pg) => `meta:${pg.page_id}` === fbCurrent) && !fbBlotato.some((a) => keyOf(a) === fbCurrent) ? h("option", { value: fbCurrent, selected: true, text: "Saved Page (not found)" }) : null);
  const fbPill = h("span", {});
  const showFb = () => {
    const v = facebook.value;
    const page = v.startsWith("meta:") ? metaPages.find((pg) => `meta:${pg.page_id}` === v) : null;
    const [cls, text] = !v ? ["short", "Off"] : v.startsWith("meta:") ? (!page ? ["crit", "Not found"] : page.needs_reconnect ? ["crit", "Reconnect needed"] : ["ok", "Connected"])
      : blotato.error ? ["warn", "Can't check"] : fbBlotato.some((a) => keyOf(a) === v) ? ["ok", "Through Blotato"] : ["crit", "Not found"];
    fbPill.className = `pill ${cls}`; fbPill.textContent = text;
  };
  facebook.addEventListener("change", showFb); showFb();
  // Meta stopped accepting the saved Page's token (render/publish.mjs → mark_meta_page_broken): reconnect, then send the failed posts again
  const fbPage = fbSaved?.method === "meta" ? metaPages.find((pg) => pg.page_id === String(fbSaved.page_id)) : null;
  const fbBroken = !!fbPage?.needs_reconnect;
  const fbResend = fbPage && fbFailed ? h("button", { class: `btn small${fbBroken ? "" : " primary"}`, type: "button", disabled: fbBroken,
    title: fbBroken ? "Reconnect Facebook first" : "Puts every failed Facebook post of this Page back in the queue, in the next free slots",
    text: `Send again (${fbFailed})`, onclick: async (e) => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Sending…";
      try {
        const out = await publishCall({ action: "resend_meta", page_id: fbPage.page_id });
        toast(out.sent ? `${out.sent} Facebook post${out.sent === 1 ? "" : "s"} queued again${out.first_slot ? `, from ${when(out.first_slot)}` : ""}.` : "Nothing to send again.");
        if (out.errors?.length) toast(out.errors[0]);
        render();
      } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = `Send again (${fbFailed})`; }
    } }) : null;
  const fbNote = fbBroken ? h("p", { class: "small idea-error", style: "margin:0", role: "status",
    text: `Meta stopped accepting ${fbPage.name}'s connection${fbPage.reconnect_since ? ` on ${when(fbPage.reconnect_since)}` : ""}, so its Facebook posts fail. Click Reconnect Facebook${fbFailed ? ", then Send again" : ""}.` }) : null;
  const row = (platform, pill, ...controls) => h("div", { class: "net-row" }, h("strong", { text: PLATFORM_NAMES[platform] }), pill, h("div", { class: "net-controls" }, controls));
  const name = h("input", { id: `net-name-${id}`, class: "field", maxlength: 60, value: chRow.title });
  const save = h("button", { class: "btn primary", type: "button", text: "Save accounts", onclick: async () => {
    if (ytMethod.value === "blotato" && !ytBlotato.value) return toast("Choose the YouTube account in Blotato");
    if (pinterest.value && !pinBoard.value) return toast("Choose the Pinterest board");
    const blotatoTarget = (platform, select, extra = {}) => { if (!select.value) return []; const [account_id, page_id] = select.value.split(":"); return [{ platform, method: "blotato", account_id, ...(page_id ? { page_id } : {}), ...extra }]; };
    const targets = [
      ...(ytMethod.value === "off" ? [] : [{ platform: "youtube", method: ytMethod.value, account_id: ytMethod.value === "blotato" ? ytBlotato.value : null }]),
      ...blotatoTarget("tiktok", tiktok, { privacy: ttPrivacy.value, ai: ttAi.checked }),
      ...(instagram.value.startsWith("meta:") ? [{ platform: "instagram", method: "meta", page_id: instagram.value.slice(5) }] : blotatoTarget("instagram", instagram)),
      ...blotatoTarget("twitter", x),
      ...blotatoTarget("pinterest", pinterest, { board_id: pinBoard.value, board_name: pinBoard.selectedOptions[0]?.text || null }),
      ...(facebook.value.startsWith("meta:") ? [{ platform: "facebook", method: "meta", page_id: facebook.value.slice(5) }] : blotatoTarget("facebook", facebook)),
    ];
    try {
      await q(sb.from("publish_schedules").upsert({ channel_id: id, targets, method: ytMethod.value === "blotato" ? "blotato" : "youtube", blotato_account_id: ytMethod.value === "blotato" ? ytBlotato.value : null }, { onConflict: "channel_id" }));
      const newName = name.value.trim();
      if (newName && newName !== chRow.title) { await q(sb.from("channels").update({ network_name: newName }).eq("id", id)); await loadShared(); }
      toast("Accounts saved"); render();
    } catch (e) { toast(e.message); }
  } });
  const noAccounts = !blotato.error && !(blotato.accounts || []).some((a) => a.platform !== "youtube");
  const accounts = h("section", { class: "card net-accounts" },
    h("div", { class: "card-head" }, h("h2", { text: "Accounts" }), h("a", { class: "small", href: "https://my.blotato.com/accounts", target: "_blank", rel: "noopener", text: "Connect accounts in Blotato" })),
    h("div", { class: "field-wrap" }, h("label", { for: `net-name-${id}`, text: "Network name" }), name),
    blotato.error ? h("p", { class: "muted small", style: "margin:0", text: `Blotato's accounts couldn't load: ${blotato.error}` }) : null,
    noAccounts ? h("p", { class: "muted small", style: "margin:0", text: "No TikTok, Instagram, X, Facebook or Pinterest account in Blotato yet. Connect them there, then reload this page." }) : null,
    row("youtube", ytPill, ytMethod, ytWrap, h("button", { class: `btn small${chRow.connected ? "" : " primary"}`, type: "button", text: chRow.connected ? "Reconnect Google" : "Connect with Google", onclick: () => startOAuth(id) })),
    row("tiktok", status("tiktok", tiktok), tiktok, ttPrivacy, h("label", { class: "pub-check small" }, ttAi, "Mark as AI-generated")),
    row("instagram", igPill, instagram, igHint),
    row("twitter", status("twitter", x), x, h("span", { class: "muted small", text: "Posts the title, 280 characters at most." })),
    row("pinterest", status("pinterest", pinterest), pinterest, pinBoard, h("span", { class: "muted small", text: "Video pins of 4 s to 5 min, linked to the recipe or product page." })),
    row("facebook", fbPill, facebook, h("button", { class: `btn small${metaPages.length && !fbBroken ? "" : " primary"}`, type: "button", text: metaPages.length ? "Reconnect Facebook" : "Connect Facebook",
      title: "Log in with the Facebook profile that manages your Pages: they all appear in this list", onclick: (e) => { e.currentTarget.disabled = true; startMetaOAuth(id); } }),
      fbResend, h("span", { class: "muted small", text: "Pages only. Shorts go up as Reels." })),
    fbNote,
    h("div", { class: "row" }, save));

  const style = chRow.video_style || {};
  const editor = style.editor || {};
  const voiceName = Object.values(VOICES).flat().find(([v]) => v === style.voice)?.[1];
  const line = (label, value) => h("div", { class: "net-default" }, h("span", { class: "muted small", text: label }), h("span", { text: value }));
  const defaults = h("section", { class: "card" },
    h("h2", { text: "New videos start with" }),
    h("div", { class: "net-defaults" },
      line("Voice", voiceName || "App default"), line("Voice style", PRESETS[editor.voice_fx?.style]?.label || (editor.voice_fx?.style === "custom" ? "Custom" : "Natural")),
      line("Voice speed", style.voice_rate ? `${style.voice_rate}×` : "App default"), line("Format", style.aspect || "9:16"),
      line("Captions", { box: "Box", pill: "Pill", clean: "Clean" }[editor.captions?.style] || "Classic"), line("Music level", editor.music ? `${Math.round(editor.music.volume * 100)}%` : "App default"), line("Thumbnail style", editor.thumbnail?.style ? editor.thumbnail.style[0].toUpperCase() + editor.thumbnail.style.slice(1) : "Dark psycho")),
    h("p", { class: "muted small", style: "margin:0", text: "To change these, set up a video the way you like, then press “Use these settings for this network” in the editor's Style tab." }));
  return [accounts, defaults];
}

// Impressions come from YouTube's daily reports: say why they're missing instead of showing an empty number.
function reachNotice(c) {
  if (!c?.connected || !c.reach_error) return null;
  const url = c.reach_error.match(/https:\/\/console\.(?:developers|cloud)\.google\.com\/[^\s"]+/)?.[0]?.replace(/[.,)]+$/, "");
  const disabled = /has not been used|is disabled|SERVICE_DISABLED/i.test(c.reach_error);
  return h("section", { class: "card", style: "border-color:rgba(251,191,36,.4)" },
    h("h2", { text: disabled ? "Impressions need one setting in Google Cloud" : "Impressions couldn't be imported" }),
    h("p", { class: "muted small", style: "margin:0", text: disabled
      ? "Enable the “YouTube Reporting API” in the Google Cloud project used for sign-in, then press Refresh now. YouTube then takes about 2 days to prepare the first impressions file."
      : c.reach_error }),
    url ? h("div", {}, h("a", { class: "btn small", href: url, target: "_blank", rel: "noopener", text: "Open Google Cloud" })) : null);
}
const ctrText = (c) => (c === null || c === undefined ? "—" : `${(Number(c) * 100).toFixed(1)}%`);

VIEWS.channel = async (route) => {
  const id = route.id;
  const tab = route.params.get("tab") || "overview";
  const [overview, daily] = await Promise.all([networkOverview(28), q(sb.rpc("portfolio_daily", { p_days: 28, p_channel: id }))]);
  const ch = overview.find((r) => r.channel_id === id);
  if (!ch) return [empty("Network not found.")];
  const chRow = channelById(id);
  const [scheds, blotato] = await Promise.all([
    q(sb.from("publish_schedules").select("*").eq("channel_id", id)),
    publishCall({ action: "blotato_accounts" }).catch((e) => ({ accounts: [], error: e.message })),
  ]);
  const metaPages = await q(sb.from("meta_pages").select("page_id,name,picture_url,ig_user_id,ig_username,needs_reconnect,reconnect_since").order("name"))
    .catch(() => q(sb.from("meta_pages").select("page_id,name,picture_url,ig_user_id,ig_username").order("name"))).catch(() => []);
  const { count: fbFailed } = await sb.from("publish_queue").select("id", { count: "exact", head: true }).eq("channel_id", id).eq("method", "meta").eq("platform", "facebook").eq("status", "failed");
  const panels = networkPanels(chRow, scheds[0], blotato, metaPages, fbFailed || 0);
  const header = h("header", { class: "head" },
    h("div", { class: "row", style: "gap:16px;flex-wrap:nowrap" }, ch.thumbnail_url ? h("img", { class: "avatar", src: ch.thumbnail_url, alt: "" }) : h("span", { class: "avatar" }),
      h("div", { class: "head-text" }, h("a", { href: "#/channels", class: "small", text: "← Networks" }), h("h1", { style: "font-size:26px", text: ch.title }),
        h("div", { class: "muted small" }, `${ch.niche_name || "No niche"} · `, chRow?.youtube_channel_id ? (ch.connected ? h("span", { class: "up", text: "YouTube connected" }) : h("span", { class: "flat", text: "Public stats only" })) : h("span", { class: "flat", text: "No YouTube channel yet" })))),
    h("div", { class: "row" },
      chRow?.youtube_channel_id ? h("span", { class: "muted small", title: chRow?.stats_synced_at ? when(chRow.stats_synced_at) : "", text: `Updated ${chRow?.stats_synced_at ? ago(chRow.stats_synced_at) : "—"}` }) : null,
      chRow?.youtube_channel_id ? h("button", { class: "btn", type: "button", text: "Refresh now", onclick: (e) => refreshChannel(id, e.currentTarget) }) : null,
      chRow?.youtube_channel_id ? h("button", { class: `btn${ch.connected ? "" : " primary"}`, type: "button", title: "Sign in with Google again to renew this channel's access (same channel, same network)",
        text: ch.connected ? "Reconnect Google" : "Connect with Google", onclick: (e) => { e.currentTarget.disabled = true; startOAuth(id); } }) : null,
      h("a", { class: "btn", href: link("research", { scope: chRow?.niche_id || "global" }), text: "Research for this network" })));
  if (route.params.get("connected")) toast("YouTube reconnected. Stats are loading.");
  if (route.params.get("error")) toast(`Google connection failed: ${route.params.get("error")}`);
  if (route.params.get("fb_connected")) toast(`Facebook connected: ${route.params.get("fb_connected")} Pages. Pick this network's Page under Accounts, then Save accounts.`);
  if (route.params.get("fb_error")) toast(`Facebook connection failed: ${route.params.get("fb_error")}`);
  if (!chRow?.youtube_channel_id) return [header, ...panels];
  const statLine = (v) => [`${fmtc(v.views)} views`, `${fmtc(v.likes)} likes`, v.impressions_28d !== null && v.impressions_28d !== undefined ? `${fmtc(v.impressions_28d)} impr.` : null].filter(Boolean).join(" · ");
  const tabs = h("div", { class: "tabs", role: "tablist" },
    [["overview", "Overview"], ["videos", "Videos"], ["search", "Search terms"], ["audience", "Audience"]].map(([v, t]) =>
      h("button", { role: "tab", type: "button", "aria-selected": String(v === tab), text: t, onclick: () => setParams(route, { tab: v }) })));
  let body;
  if (tab === "overview") {
    const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const [vids, reach] = await Promise.all([
      q(sb.from("v_own_video_latest").select("*").eq("channel_id", id).order("published_at", { ascending: false }).limit(6)),
      q(sb.from("channel_daily_stats").select("day,impressions,impressions_ctr").eq("channel_id", id).gt("day", since).not("impressions", "is", null)),
    ]);
    const impressions = reach.reduce((a, r) => a + Number(r.impressions), 0);
    const clicked = reach.filter((r) => r.impressions_ctr !== null);
    const ctr = clicked.length ? clicked.reduce((a, r) => a + Number(r.impressions) * Number(r.impressions_ctr), 0) / (clicked.reduce((a, r) => a + Number(r.impressions), 0) || 1) : null;
    const lastReach = reach.map((r) => r.day).sort().pop();
    const k = (label, value, d) => h("div", { class: "kpi" }, h("div", { class: "label", text: label }), h("div", { class: "value", style: "font-size:24px", text: value }), d);
    body = [
      h("section", { class: "kpis" }, k("Subscribers", fmt(ch.subscribers)),
        k("Views (28 d)", ch.connected ? fmt(ch.views) : "—", ch.connected ? delta(ch.views, ch.views_prev) : null),
        k("Impressions (28 d)", reach.length ? fmt(impressions) : "—",
          h("span", { class: "flat", text: reach.length ? `CTR ${ctrText(ctr)} · to ${lastReach}` : !ch.connected ? "Connect with Google to see this" : chRow?.reach_error ? "Needs setup, see below" : "First numbers about 2 days after the first refresh" })),
        k("Watch hours (28 d)", ch.connected ? fmt(ch.watch_hours) : "—", ch.connected ? delta(ch.watch_hours, ch.watch_hours_prev) : null),
        k("Uploads (28 d)", fmt(ch.uploads))),
      reachNotice(chRow),
      h("div", { class: "cols" },
        h("section", { class: "card grow2" }, h("h2", { text: "Monetization" }), yppRow("Subscribers", ch.subscribers, 1000, ""),
          ch.connected ? yppRow("Watch hours, 12 months", ch.watch_hours_12m, 8000, " h") : h("p", { class: "muted small", text: "Connect with Google to track watch hours." }),
          daily.length > 1 ? h("div", {}, h("div", { class: "muted small", text: "Daily views, 28 days" }), spark(daily.map((d) => d.views), 300, 48)) : null),
        h("section", { class: "card grow3" }, h("h2", { text: "Latest videos vs channel average" }),
          vids.length ? vids.map((v) => h("div", { class: "listrow" }, h("span", { class: `pill ${v.is_short ? "short" : "long"}`, text: v.is_short ? "Short" : "Long" }),
            h("a", { href: youtubeLink(v), target: "_blank", rel: "noopener", style: "flex:1 1 220px;min-width:0;font-weight:500;color:inherit", text: v.title }),
            h("span", { class: "mono small", text: statLine(v) }), multPill(v.vs_baseline))) : empty("No videos yet."))),
    ];
  } else if (tab === "videos") {
    const vids = await q(sb.from("v_own_video_latest").select("*").eq("channel_id", id).order("published_at", { ascending: false }).limit(100));
    body = [reachNotice(chRow), h("section", { class: "card" },
      h("p", { class: "muted small", style: "margin:0", text: "Views, likes and comments are YouTube’s live counts at the last refresh. Impressions and CTR cover the last 28 days of YouTube’s daily reports, about 2 days behind; Shorts swiped in the Shorts feed don’t count as thumbnail impressions." }),
      vids.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:860px" },
      h("thead", {}, h("tr", {}, ["Video", "Type", "Published", "Views", "Likes", "Comments", "Impressions", "CTR", "vs average"].map((t, i) => h("th", { class: i > 2 ? "num" : null, text: t })))),
      h("tbody", {}, vids.map((v) => h("tr", {},
        h("td", {}, h("a", { href: youtubeLink(v), target: "_blank", rel: "noopener", style: "font-weight:500;color:inherit", text: v.title })),
        h("td", {}, h("span", { class: `pill ${v.is_short ? "short" : "long"}`, text: v.is_short ? "Short" : "Long" })),
        h("td", { class: "muted", text: v.published_at ? new Date(v.published_at).toLocaleDateString("en-GB") : "—" }),
        h("td", { class: "num", text: fmt(v.views) }), h("td", { class: "num", text: fmt(v.likes) }), h("td", { class: "num", text: fmt(v.comments) }),
        h("td", { class: "num", text: fmt(v.impressions_28d) }), h("td", { class: "num", text: ctrText(v.ctr_28d) }),
        h("td", { class: "num" }, multPill(v.vs_baseline)))))))
      : empty("No videos yet."))];
  } else if (tab === "search") {
    const terms = await q(sb.from("channel_search_terms").select("*").eq("channel_id", id).order("period_end", { ascending: false }).order("views", { ascending: false }).limit(60));
    const latest = terms[0]?.period_end, cur = terms.filter((t) => t.period_end === latest);
    body = h("section", { class: "card" }, h("div", { class: "card-head" }, h("h2", { text: "Searches that brought viewers" }), h("span", { class: "muted small", text: latest ? `28 days to ${latest}` : "" })),
      cur.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:420px" },
        h("thead", {}, h("tr", {}, h("th", { text: "Search term" }), h("th", { class: "num", text: "Views" }))),
        h("tbody", {}, cur.map((t) => { const href = link(`keyword/${encodeURIComponent(t.term.toLowerCase())}`, { scope: chRow?.niche_id || "global", market: chRow?.markets?.[0] || "GLOBAL" });
          return h("tr", { class: "clickable", tabindex: "0", onclick: () => go(href), onkeydown: (e) => e.key === "Enter" && go(href) },
            h("td", { style: "font-weight:500", text: t.term }), h("td", { class: "num", text: fmt(t.views) })); }))))
        : empty(ch.connected ? "YouTube shows search terms once the channel gets search traffic." : "Connect with Google to see this."));
  } else {
    const rows = await q(sb.from("channel_breakdowns").select("*").eq("channel_id", id).order("period_end", { ascending: false }).limit(60));
    const latest = rows[0]?.period_end;
    const part = (kind, title) => {
      const items = rows.filter((r) => r.period_end === latest && r.kind === kind).sort((a, b) => b.views - a.views).slice(0, 8);
      const total = items.reduce((a, r) => a + Number(r.views), 0) || 1;
      return h("section", { class: "card grow1" }, h("h2", { text: title }),
        items.length ? items.map((r) => h("div", { style: "display:grid;grid-template-columns:150px minmax(0,1fr) 52px;gap:12px;align-items:center" },
          h("span", { text: prettySource(r.key) }), bar(pctOf(r.views, total), null, true), h("span", { class: "num mono", text: `${Math.round(pctOf(r.views, total))}%` })))
          : empty(ch.connected ? "Appears once the channel has enough views." : "Connect with Google to see this."));
    };
    body = h("div", { class: "cols" }, part("traffic_source", "Where views come from"), part("country", "Top countries"));
  }
  return [header, ...panels, tabs, body].flat();
};
function yppRow(label, val, target, unit) {
  const p = pctOf(val, target);
  return h("div", { style: "display:flex;flex-direction:column;gap:6px" },
    h("div", { style: "display:flex;justify-content:space-between;font-size:13.5px" }, h("span", { style: "font-weight:500", text: label }), h("span", { class: "mono", text: `${fmtc(val)} / ${fmtc(target)}${unit}` })),
    bar(p, p >= 100 ? "#34D399" : null, true));
}
function multPill(m) {
  if (m === null || m === undefined) return h("span", { class: "flat", text: "—" });
  return h("span", { class: m >= 1.5 ? "up" : m < 0.6 ? "down" : "flat", text: `${Number(m).toFixed(1)}×` });
}
function prettySource(k) {
  return { SHORTS: "Shorts feed", YT_SEARCH: "YouTube search", RELATED_VIDEO: "Suggested videos", SUBSCRIBER: "Browse / subscriptions", YT_CHANNEL: "Channel page",
    EXT_URL: "External sites", PLAYLIST: "Playlists", NO_LINK_OTHER: "Direct / unknown", NOTIFICATION: "Notifications", END_SCREEN: "End screens" }[k] || k;
}

// ==================================================================
// Trending: Google Trends' "Trending now", with the same filters, turned into ideas for a network
// ==================================================================
// Google's categories on the "Trending now" page (same numbers as the site's category filter)
const TREND_CATEGORIES = [[1, "Autos and Vehicles"], [2, "Beauty and Fashion"], [3, "Business and Finance"], [20, "Climate"], [4, "Entertainment"],
  [5, "Food and Drink"], [6, "Games"], [7, "Health"], [8, "Hobbies and Leisure"], [9, "Jobs and Education"], [10, "Law and Government"],
  [11, "Other"], [13, "Pets and Animals"], [14, "Politics"], [15, "Science"], [16, "Shopping"], [17, "Sports"], [18, "Technology"],
  [19, "Travel and Transportation"]];
const TREND_PERIODS = [[4, "Past 4 hours"], [24, "Past 24 hours"], [48, "Past 48 hours"], [168, "Past 7 days"]];
const trendUi = { cache: {}, news: {}, selected: new Map(), focus: null };

async function trendingCall(body) {
  const { data, error } = await sb.functions.invoke("trending", { body });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* keep */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}
const trendVolume = (v) => (v >= 1e6 ? `${Math.floor(v / 1e6)}M+` : v >= 1e3 ? `${Math.floor(v / 1e3)}K+` : `${v}+`);
const trendKey = (t) => `${t.geo}|${t.title}`;
function trendLasted(t) {
  const s = (t.ended || Date.now() / 1000) - t.started;
  return s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 86400 * 2 ? `${Math.round(s / 3600)} hrs` : `${Math.round(s / 86400)} days`;
}

/** The AI's ideas for the selected trends: the user keeps, edits or drops each one, then saves them to the network. */
function trendIdeasDialog(channelId, trends, onDone) {
  const net = state.channels.find((c) => c.id === channelId)?.title || "the network";
  const dialog = h("dialog", { class: "gen-dialog tr-ideas", "aria-labelledby": "tri-title" });
  const close = () => { dialog.close(); dialog.remove(); };
  const body = h("div", { class: "tr-ideas-body" },
    h("p", { class: "muted", text: `Reading the breakdown and the news of ${trends.length} trend${trends.length === 1 ? "" : "s"}… about 10 to 30 seconds.` }));
  const save = h("button", { class: "btn primary", type: "button", text: "Save ideas", disabled: true });
  const msg = h("p", { class: "muted small", style: "margin:0" });
  dialog.append(h("div", { class: "gen-form" },
    h("div", { class: "tr-panel-head" }, h("h2", { id: "tri-title", style: "margin:0", text: `Ideas for ${net}` }),
      h("button", { class: "btn ghost small", type: "button", "aria-label": "Close", text: "×", onclick: close })),
    body, msg,
    h("div", { class: "row gen-actions" }, h("button", { class: "btn ghost", type: "button", text: "Cancel", onclick: close }), save)));
  dialog.addEventListener("cancel", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();

  const kept = [];  // {pick, check, title}
  const count = () => { const n = kept.filter((k) => k.check.checked && k.title.value.trim()).length; save.disabled = !n; save.textContent = n ? `Save ${n} idea${n === 1 ? "" : "s"}` : "Save ideas"; };
  trendingCall({ action: "propose", channel_id: channelId, trends }).then(({ results }) => {
    body.replaceChildren(...results.map((r) => h("section", { class: "tr-idea-trend" },
      h("div", { class: "tr-idea-head" }, h("strong", { text: r.trend.title }), h("span", { class: "muted small", text: `${marketName(r.trend.geo)} · ${trendVolume(r.trend.volume)} searches` })),
      r.about ? h("p", { class: "muted small", style: "margin:0", text: r.about }) : null,
      r.ideas.length ? r.ideas.map((idea) => {
        const check = h("input", { type: "checkbox", checked: true, "aria-label": `Keep “${idea.title}”`, onchange: count });
        const title = h("input", { class: "field", dir: "auto", value: idea.title, "aria-label": "Idea title", oninput: count });
        kept.push({ pick: { ...idea, trend: r.trend, news: r.news }, check, title });
        return h("div", { class: "tr-idea" }, check,
          h("div", { class: "tr-idea-main" }, title,
            idea.angle ? h("p", { class: "small", style: "margin:0", dir: "auto", text: idea.angle }) : null,
            idea.covers.length ? h("div", { class: "tr-breakdown" }, h("span", { class: "muted small", text: "Answers:" }), idea.covers.map((c) => h("span", { class: "tr-q", text: c }))) : null,
            idea.facts.length ? h("details", { class: "small" }, h("summary", { class: "muted", text: `Facts from the news (${idea.facts.length})` }),
              h("ul", { style: "margin:4px 0 0;padding-left:18px" }, idea.facts.map((f) => h("li", { dir: "auto", text: f })))) : null));
      }) : h("p", { class: "muted small", style: "margin:0", text: `No idea: ${r.skipped}` }))));
    if (!kept.length) msg.textContent = "The AI found no idea that fits this network. Try other trends or another network.";
    count();
  }).catch((e) => { body.replaceChildren(h("p", { class: "muted", text: e.message })); });

  save.onclick = async () => {
    const ideas = kept.filter((k) => k.check.checked && k.title.value.trim()).map((k) => ({ ...k.pick, title: k.title.value.trim() }));
    save.disabled = true; save.textContent = "Saving…";
    try {
      const r = await trendingCall({ action: "assign", channel_id: channelId, ideas });
      toast(`${r.added} idea${r.added === 1 ? "" : "s"} added to ${net}${r.skipped ? ` · ${r.skipped} already there` : ""}`);
      close(); onDone();
    } catch (e) { msg.textContent = e.message; count(); }
  };
}

VIEWS.trending = async (route) => {
  const p = route.params;
  const ch = state.channels.find((c) => c.id === state.channel);
  const firstMarket = (ch?.markets || []).find((m) => m !== "GLOBAL");
  const f = {
    geo: (p.get("geo") || firstMarket || "US").toUpperCase(),
    hours: Number(p.get("hours")) || 24,
    cat: Number(p.get("cat")) || 0,
    status: p.get("status") || "all",
    sort: p.get("sort") || "relevance",
    q: p.get("q") || "",
    page: 0, per: 50,
  };
  const key = `${f.geo}|${f.hours}`;
  let data = trendUi.cache[key];
  if (!data || Date.now() - data.at > 5 * 60_000) {
    data = { ...(await trendingCall({ action: "list", geo: f.geo, hours: f.hours })), at: Date.now() };
    trendUi.cache[key] = data;
  }
  const rows = data.rows || [];
  const keep = (changes) => {  // filters that don't need Google again: just repaint, and keep them in the address
    Object.assign(f, changes, { page: changes.page ?? 0 });
    const qs = new URLSearchParams(Object.entries({ geo: f.geo, hours: f.hours, cat: f.cat || "", status: f.status === "all" ? "" : f.status, sort: f.sort === "relevance" ? "" : f.sort, q: f.q })
      .filter(([, v]) => v !== "" && v !== null));
    history.replaceState(null, "", `#/trending?${qs}`);
    paint();
  };
  const reload = (changes) => {  // a new country or period: a new list from Google
    trendUi.selected.clear(); trendUi.focus = null;
    const n = { ...f, ...changes };
    go(link("trending", { geo: n.geo, hours: n.hours, cat: n.cat || "", status: n.status === "all" ? "" : n.status, sort: n.sort === "relevance" ? "" : n.sort, q: n.q }));
  };

  const countries = [...new Set(["US", ...state.niches.flatMap((n) => n.markets || []), ...MARKETS.map(([k]) => k)])].filter((m) => m !== "GLOBAL");
  const sel = (label, value, options, onChange) => {
    const s = h("select", { class: "field tr-filter", "aria-label": label, onchange: (e) => onChange(e.target.value) },
      options.map(([v, t]) => h("option", { value: v, text: t, selected: String(v) === String(value) })));
    return s;
  };
  const search = h("input", { class: "field tr-filter", type: "search", placeholder: "Search trends", "aria-label": "Search trends", value: f.q,
    oninput: (e) => keep({ q: e.target.value }) });
  const filters = h("section", { class: "card tr-filters" },
    sel("Country", f.geo, countries.map((m) => [m, marketName(m)]), (v) => reload({ geo: v })),
    sel("Period", f.hours, TREND_PERIODS, (v) => reload({ hours: v })),
    sel("Category", f.cat, [[0, "All categories"], ...TREND_CATEGORIES], (v) => keep({ cat: Number(v) })),
    sel("Trend status", f.status, [["all", "All trends"], ["active", "Active trends"]], (v) => keep({ status: v })),
    sel("Sort", f.sort, [["relevance", "By relevance"], ["title", "By title"], ["volume", "By search volume"], ["recency", "By recency"]], (v) => keep({ sort: v })),
    search);

  const tableBox = h("div", { class: "card tr-list" });
  const panel = h("aside", { class: "card tr-panel", "aria-live": "polite" });
  const bulk = h("div", { class: "tr-bulk", hidden: true });

  const visible = () => {
    let out = rows.filter((t) => (!f.cat || t.categories.includes(f.cat)) && (f.status === "all" || t.active));
    if (f.q.trim()) { const s = f.q.trim().toLowerCase(); out = out.filter((t) => t.title.toLowerCase().includes(s) || t.related.some((r) => r.toLowerCase().includes(s))); }
    if (f.sort === "title") out = [...out].sort((a, b) => a.title.localeCompare(b.title));
    if (f.sort === "volume") out = [...out].sort((a, b) => b.volume - a.volume || b.growth - a.growth);
    if (f.sort === "recency") out = [...out].sort((a, b) => b.started - a.started);
    return out;
  };

  function paintBulk() {
    const n = trendUi.selected.size;
    bulk.hidden = !n;
    if (!n) return;
    const netSel = h("select", { class: "field", "aria-label": "Network for the ideas" },
      state.channels.map((c) => h("option", { value: c.id, text: c.title, selected: c.id === state.channel })));
    const turn = h("button", { class: "btn primary small", type: "button", text: "✨ Turn into ideas", disabled: n > 5,
      title: n > 5 ? "5 trends at a time" : "The AI reads each trend's breakdown and news, and proposes video ideas",
      onclick: () => trendIdeasDialog(netSel.value, [...trendUi.selected.values()], () => { trendUi.selected.clear(); paint(); }) });
    const add = h("button", { class: "btn ghost small", type: "button", text: "Add as they are", onclick: async () => {
      add.disabled = true; add.textContent = "Adding… (reading the news)";
      try {
        const r = await trendingCall({ action: "assign", channel_id: netSel.value, trends: [...trendUi.selected.values()] });
        const net = state.channels.find((c) => c.id === netSel.value)?.title || "the network";
        toast(`${r.added} idea${r.added === 1 ? "" : "s"} added to ${net}${r.skipped ? ` · ${r.skipped} already there` : ""}`);
        trendUi.selected.clear(); paint();
      } catch (e) { toast(e.message); add.disabled = false; add.textContent = "Add as they are"; }
    } });
    bulk.replaceChildren(...[h("span", { class: "tr-bulk-n", text: `${n} selected` }),
      h("label", { class: "sr", text: "Network" }), state.channels.length ? netSel : h("span", { class: "muted small", text: "Add a network first" }),
      state.channels.length ? turn : null, state.channels.length ? add : null,
      n > 5 ? h("span", { class: "muted small", text: "Turn 5 trends at a time" }) : null,
      h("button", { class: "btn ghost small", type: "button", text: "Clear", onclick: () => { trendUi.selected.clear(); paint(); } })].filter(Boolean));
  }

  async function paintPanel() {
    const t = rows.find((x) => trendKey(x) === trendUi.focus);
    if (!t) {
      panel.replaceChildren(h("h2", { text: "Trend breakdown" }), h("p", { class: "muted small", text: "Click a trend to see every search people make around it, and the news behind it." }));
      return;
    }
    const copy = h("button", { class: "btn ghost small", type: "button", text: "Copy", "aria-label": "Copy the trend breakdown", onclick: async () => {
      try { await navigator.clipboard.writeText([t.title, ...t.related].join("\n")); toast("Breakdown copied"); } catch { toast("Copy isn't allowed here"); }
    } });
    const newsBox = h("div", { class: "tr-news" }, h("p", { class: "muted small", text: "Reading the news…" }));
    const picked = trendUi.selected.has(trendKey(t));
    panel.replaceChildren(
      h("div", { class: "tr-panel-head" }, h("h2", { text: t.title }),
        h("button", { class: "btn ghost small", type: "button", "aria-label": "Close", text: "×", onclick: () => { trendUi.focus = null; paint(); } })),
      h("div", { class: "tr-stats" },
        h("div", {}, h("strong", { text: trendVolume(t.volume) }), h("span", { class: "muted small", text: "searches" })),
        h("div", {}, h("strong", { text: `↑ ${fmt(t.growth)}%` }), h("span", { class: "muted small", text: "growth" })),
        h("div", {}, h("strong", { text: ago(new Date(t.started * 1000).toISOString()) }), h("span", { class: "muted small", text: t.active ? "started · active" : `lasted ${trendLasted(t)}` }))),
      h("div", { class: "row", style: "gap:6px" }, t.categories.map((c) => h("span", { class: "pill short", text: (TREND_CATEGORIES.find(([k]) => k === c) || [c, "Other"])[1] }))),
      h("button", { class: `btn small ${picked ? "" : "primary"}`, type: "button", text: picked ? "✓ Selected" : "Select for an idea",
        onclick: () => { picked ? trendUi.selected.delete(trendKey(t)) : trendUi.selected.set(trendKey(t), t); paint(); } }),
      h("div", { class: "tr-panel-head" }, h("h3", { text: `Trend breakdown · ${t.related.length}` }), copy),
      t.related.length ? h("div", { class: "tr-breakdown" }, t.related.map((r) => h("button", { type: "button", class: "tr-q", text: r, title: "Search this in the list",
        onclick: () => { search.value = r; keep({ q: r }); } })))
        : h("p", { class: "muted small", text: "Google lists no related searches for this one." }),
      h("h3", { text: "In the news" }), newsBox,
      h("a", { class: "small", target: "_blank", rel: "noopener", href: `https://trends.google.com/trends/explore?${new URLSearchParams({ q: t.title, geo: t.geo, date: f.hours <= 24 ? "now 1-d" : "now 7-d" })}`, text: "Open on Google Trends ↗" }));
    const nk = trendKey(t);
    trendUi.news[nk] ||= trendingCall({ action: "news", title: t.title, geo: t.geo, lang: t.lang }).then((r) => r.news || [], () => { delete trendUi.news[nk]; return null; });
    const items = await trendUi.news[nk];
    if (trendUi.focus !== nk || !newsBox.isConnected) return;
    newsBox.replaceChildren(...(items === null ? [h("p", { class: "muted small", text: "The news couldn't be read right now." })]
      : items.length ? items.map((n) => h("a", { class: "tr-news-item", href: n.url, target: "_blank", rel: "noopener noreferrer" },
        h("span", { text: n.title }), h("span", { class: "muted small", text: [n.date ? ago(n.date) : "", n.source].filter(Boolean).join(" · ") })))
      : [h("p", { class: "muted small", text: "No recent news found for this search." })]));
  }

  function paint() {
    const list = visible();
    const pages = Math.max(1, Math.ceil(list.length / f.per));
    f.page = Math.min(f.page, pages - 1);
    const slice = list.slice(f.page * f.per, (f.page + 1) * f.per);
    const allOn = slice.length && slice.every((t) => trendUi.selected.has(trendKey(t)));
    const head = h("tr", {},
      h("th", { class: "tr-check" }, h("input", { type: "checkbox", "aria-label": "Select every trend on this page", checked: !!allOn,
        onchange: (e) => { slice.forEach((t) => (e.target.checked ? trendUi.selected.set(trendKey(t), t) : trendUi.selected.delete(trendKey(t)))); paint(); } })),
      h("th", { text: `Trends · ${data.fetched_at ? when(data.fetched_at) : ""}` }), h("th", { text: "Search volume" }), h("th", { text: "Started" }), h("th", { text: "Trend breakdown" }));
    const body = slice.map((t) => {
      const k = trendKey(t);
      const open = () => { trendUi.focus = k; paint(); if (matchMedia("(max-width: 1100px)").matches) panel.scrollIntoView({ behavior: "smooth", block: "start" }); };
      return h("tr", { class: `clickable${trendUi.focus === k ? " on" : ""}`, tabindex: "0", onclick: open, onkeydown: (e) => e.key === "Enter" && e.target === e.currentTarget && open() },
        h("td", { class: "tr-check", onclick: (e) => e.stopPropagation() }, h("input", { type: "checkbox", "aria-label": `Select ${t.title}`, checked: trendUi.selected.has(k),
          onchange: (e) => { e.target.checked ? trendUi.selected.set(k, t) : trendUi.selected.delete(k); paint(); } })),
        h("td", { class: "tr-title", text: t.title }),
        h("td", {}, h("div", { class: "tr-vol", text: trendVolume(t.volume) }), h("div", { class: "muted small", text: `↑ ${fmt(t.growth)}%` })),
        h("td", {}, h("div", { text: ago(new Date(t.started * 1000).toISOString()) }),
          t.active ? h("span", { class: "pill ok", text: "Active" }) : h("span", { class: "pill short", text: `Lasted ${trendLasted(t)}` })),
        h("td", { class: "tr-mini" }, t.related.slice(0, 2).map((r) => h("span", { class: "tr-q", text: r })),
          t.related.length > 2 ? h("span", { class: "muted small", text: `+ ${t.related.length - 2} more` }) : null));
    });
    tableBox.replaceChildren(...[
      list.length ? h("div", { class: "tablebox" }, h("table", { class: "tr-table" }, h("thead", {}, head), h("tbody", {}, body)))
        : empty(rows.length ? "No trend matches these filters." : "Google lists no trends for this country and period."),
      list.length > f.per ? h("div", { class: "tr-pager" },
        h("span", { class: "muted small", text: `${f.page * f.per + 1}–${Math.min(list.length, (f.page + 1) * f.per)} of ${list.length}` }),
        h("button", { class: "btn ghost small", type: "button", text: "‹ Previous", disabled: f.page === 0, onclick: () => keep({ page: f.page - 1 }) }),
        h("button", { class: "btn ghost small", type: "button", text: "Next ›", disabled: f.page >= pages - 1, onclick: () => keep({ page: f.page + 1 }) }))
        : list.length ? h("div", { class: "tr-pager" }, h("span", { class: "muted small", text: `${list.length} trend${list.length === 1 ? "" : "s"}` })) : null].filter(Boolean));
    paintBulk();
    paintPanel();
  }
  paint();
  return [pageHead("Trending", `What people search right now in ${marketName(f.geo)}, from Google Trends.${data.stale ? " Google didn't answer: showing the last list." : ""}`),
    filters, h("div", { class: "tr-layout" }, tableBox, panel), bulk];
};

// ==================================================================
// Settings
// ==================================================================
VIEWS.settings = async (route) => {
  if (route.params.get("connected")) toast("YouTube connected. Stats are loading.");
  if (route.params.get("error")) toast(`Google connection failed: ${route.params.get("error")}`);
  const [seeds, runs, quota, tracks] = await Promise.all([
    q(sb.from("seed_terms").select("*").order("created_at")),
    q(sb.from("job_runs").select("*").order("started_at", { ascending: false }).limit(150)),
    q(sb.from("api_quota_daily").select("*").eq("day", today())),
    q(sb.from("music_tracks").select("*").order("created_at", { ascending: false })),
  ]);

  const nicheCard = (n) => {
    const w = n.weights || {};
    const inp = (id, label, value, type = "text") => { const el = h("input", { id: `${id}-${n.id}`, class: "field", type, value: value ?? "" }); return [el, h("div", { class: "field-wrap", style: "flex:1 1 130px" }, h("label", { for: el.id, text: label }), el)]; };
    const [langs, langsW] = inp("langs", "Languages", (n.languages || []).join(", "));
    const [mk, mkW] = inp("markets", "Countries (e.g. GLOBAL, US, MA)", (n.markets || []).join(", "));
    const [budget, budgetW] = inp("budget", "Daily API units", n.daily_unit_budget, "number");
    const nSeeds = seeds.filter((s) => s.niche_id === n.id);
    const seedIn = h("input", { class: "field", placeholder: "Add a seed keyword", "aria-label": "Seed keyword", style: "flex:1 1 180px" });
    return h("div", { class: "card", style: "padding:16px" },
      h("div", { class: "card-head" }, h("h3", { text: n.name }), h("span", { class: "muted small", text: state.channels.filter((c) => c.niche_id === n.id).map((c) => c.title).join(", ") || "No channels" })),
      h("div", { class: "row", style: "align-items:flex-end" }, langsW, mkW, budgetW),
      h("div", { class: "muted small", text: "Seed keywords: the daily research job searches these every day." }),
      h("div", { class: "row", style: "gap:6px" }, nSeeds.map((s) => h("span", { class: "chip" }, s.term,
        h("button", { type: "button", "aria-label": `Remove ${s.term}`, text: "×", onclick: async () => { await q(sb.from("seed_terms").delete().eq("id", s.id)); render(); } })))),
      h("form", { class: "row", onsubmit: async (e) => { e.preventDefault(); const t = seedIn.value.trim().toLowerCase(); if (!t) return;
        await q(sb.from("seed_terms").insert({ niche_id: n.id, term: t, kind: "topic" })); render(); } }, seedIn, h("button", { class: "btn small", type: "submit", text: "Add" })),
      h("div", { class: "row" }, h("button", { class: "btn primary small", type: "button", text: "Save", onclick: async () => {
        const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
        await q(sb.from("niches").update({ languages: list(langs.value), markets: list(mk.value).map((x) => x.toUpperCase()), daily_unit_budget: Number(budget.value) || 2500, weights: w }).eq("id", n.id));
        await loadShared(); toast("Saved");
      } })));
  };
  const newNiche = h("input", { id: "new-niche", class: "field", placeholder: "New niche, e.g. Cars Morocco", style: "flex:1 1 220px" });
  const nichesBox = h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "Niches" }),
      h("form", { class: "row", onsubmit: async (e) => { e.preventDefault(); const name = newNiche.value.trim(); if (!name) return;
        const slug = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        await q(sb.from("niches").insert({ name, slug, languages: ["en"], markets: ["GLOBAL"] })); await loadShared(); render(); } },
        h("label", { for: "new-niche", class: "sr", text: "New niche" }), newNiche, h("button", { class: "btn", type: "submit", text: "Add niche" }))),
    realNiches().length ? h("div", { class: "grid-cards wide" }, realNiches().map(nicheCard)) : empty("No niches yet."));

  const channelsBox = h("section", { class: "card" }, h("h2", { text: "Network settings" }),
    state.channels.length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:600px" },
      h("thead", {}, h("tr", {}, ["Network", "Niche", "Language", "Countries"].map((t) => h("th", { text: t })))),
      h("tbody", {}, state.channels.map((c) => h("tr", {},
        h("td", { style: "font-weight:500", text: c.title }),
        h("td", {}, h("select", { class: "field", style: "min-height:36px", "aria-label": `Niche for ${c.title}`, onchange: async (e) => { await q(sb.from("channels").update({ niche_id: e.target.value || null }).eq("id", c.id)); await loadShared(); toast("Saved"); } },
          h("option", { value: "", text: "No niche" }), realNiches().map((n) => h("option", { value: n.id, selected: n.id === c.niche_id, text: n.name })))),
        h("td", {}, h("input", { class: "field", style: "min-height:36px;width:70px", value: c.language || "", "aria-label": `Language for ${c.title}`,
          onchange: async (e) => { await q(sb.from("channels").update({ language: e.target.value.trim() || null }).eq("id", c.id)); toast("Saved"); } })),
        h("td", {}, h("input", { class: "field", style: "min-height:36px;width:160px", value: (c.markets || []).join(", "), "aria-label": `Countries for ${c.title}`,
          onchange: async (e) => { await q(sb.from("channels").update({ markets: e.target.value.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean) }).eq("id", c.id)); toast("Saved"); } })))))))
      : empty("No networks yet."));

  const latest = {};
  for (const r of runs) if (!latest[r.job.split(":")[0]]) latest[r.job.split(":")[0]] = r;
  const pill = (s) => h("span", { class: `pill ${s === "ok" ? "ok" : s === "failed" ? "crit" : s === "running" ? "info" : "warn"}`, text: s });
  const jobs = h("section", { class: "card grow3" }, h("h2", { text: "Background jobs" }),
    Object.keys(latest).length ? h("div", { class: "tablebox" }, h("table", { style: "min-width:460px" },
      h("thead", {}, h("tr", {}, ["Job", "Last run", "API units", "Status"].map((t, i) => h("th", { class: i === 2 ? "num" : null, text: t })))),
      h("tbody", {}, Object.entries(latest).map(([name, r]) => h("tr", {}, h("td", { style: "font-weight:500", text: name.replace("_", " ") }), h("td", { class: "muted", text: ago(r.started_at) }),
        h("td", { class: "num", text: fmt(r.units_used) }), h("td", {}, pill(r.status === "running" && Date.now() - Date.parse(r.started_at) > 3 * 3600e3 ? "stopped" : r.status)))))))
      : empty("No job has run yet."),
    h("p", { class: "muted small", style: "margin:0", text: "Channel stats: on the server every 6 h. Research (06:00 UTC), Trends (07:30 and 16:30 UTC) and renders run on GitHub Actions." }));
  const used = quota.filter((r) => r.api === "youtube_data"), total = used.reduce((a, r) => a + r.units, 0);
  const quotaBox = h("section", { class: "card grow2" }, h("h2", { text: "YouTube API today" }),
    h("div", { style: "display:flex;justify-content:space-between" }, h("span", { text: `${fmt(total)} of 10,000 units` }), h("span", { class: "mono", text: `${Math.round(total / 100)}%` })),
    bar(total / 100, total > 9000 ? "#F87171" : null, true),
    h("p", { class: "muted small", style: "margin:0", text: `About ${Math.max(0, Math.floor((9500 - total) / 102))} keyword analyses left today. Resets at midnight Pacific time.` }));

  // --- Music library
  const moodSel = h("select", { id: "m-mood", class: "field" }, MOODS.map(([v, t]) => h("option", { value: v, text: t })));
  const fileIn = h("input", { id: "m-file", class: "field", type: "file", accept: "audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/aac,audio/ogg", multiple: true });
  const upBtn = h("button", { class: "btn primary", type: "button", text: "Upload", onclick: async () => {
    const files = [...fileIn.files];
    if (!files.length) return toast("Choose one or more audio files");
    upBtn.disabled = true; upBtn.textContent = "Uploading…";
    for (const file of files) {
      if (file.size > 50 * 1024 * 1024) { toast(`${file.name} is over 50 MB`); continue; }
      const path = `music/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
      const { error } = await sb.storage.from("renders").upload(path, file, { contentType: file.type || "audio/mpeg" });
      if (error) { toast(`Upload failed: ${error.message}`); continue; }
      const duration = await new Promise((res) => { const a = new Audio(); a.preload = "metadata"; a.onloadedmetadata = () => res(a.duration || null); a.onerror = () => res(null); a.src = URL.createObjectURL(file); });
      await q(sb.from("music_tracks").insert({ mood: moodSel.value, title: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 120), path, duration }));
    }
    toast("Music added"); render();
  } });
  const byMood = MOODS.map(([m, name]) => [name, tracks.filter((t) => t.mood === m)]).filter(([, list]) => list.length);
  const musicBox = h("section", { class: "card" },
    h("div", { class: "card-head" }, h("h2", { text: "Music library" }), h("span", { class: "muted small", text: `${tracks.length} track${tracks.length === 1 ? "" : "s"}` })),
    h("p", { class: "muted small", style: "margin:0", text: "Upload tracks by mood; the editor picks from them. Safest source: YouTube Studio → Audio Library (no copyright claims). Some Pixabay tracks get Content ID claims." }),
    h("div", { class: "row", style: "align-items:flex-end" },
      h("div", { class: "field-wrap", style: "flex:1 1 180px" }, h("label", { for: "m-mood", text: "Mood" }), moodSel),
      h("div", { class: "field-wrap", style: "flex:2 1 260px" }, h("label", { for: "m-file", text: "Audio files (MP3)" }), fileIn), upBtn),
    byMood.length ? byMood.map(([name, list]) => h("div", { style: "display:flex;flex-direction:column;gap:6px" }, h("h3", { text: `${name} (${list.length})` }),
      list.map((t) => {
        const slot = h("span", {});
        return h("div", { class: "listrow" },
          h("div", { style: "flex:1 1 200px;min-width:0" }, h("div", { style: "font-weight:500", text: t.title }), h("div", { class: "muted small", text: t.duration ? `${Math.floor(t.duration / 60)}:${String(Math.round(t.duration % 60)).padStart(2, "0")}` : "" })),
          slot,
          h("button", { class: "btn small", type: "button", text: "Play", onclick: async (e) => {
            const { data } = await sb.storage.from("renders").createSignedUrl(t.path, 3600);
            if (data?.signedUrl) { slot.replaceChildren(h("audio", { src: data.signedUrl, controls: true, autoplay: true, style: "max-width:240px" })); e.currentTarget.remove(); }
          } }),
          h("button", { class: "btn small ghost", type: "button", text: "Delete", onclick: async () => {
            await sb.storage.from("renders").remove([t.path]); await q(sb.from("music_tracks").delete().eq("id", t.id)); toast("Deleted"); render();
          } }));
      }))) : empty("No music yet. Upload a few tracks per mood (epic, phonk, oriental…)."));

  // the Brain's AI keys: saved encrypted on the server (Vault), never shown again; the page only sees the last 4 characters
  const keys = await q(sb.rpc("ai_key_status")).catch(() => []);
  const keyRow = (prov, label, hint, url) => {
    const k = keys.find((x) => x.provider === prov);
    const input = h("input", { class: "field", type: "password", autocomplete: "off", spellcheck: "false", "aria-label": `${label} API key`,
      placeholder: k ? `Paste a new ${label} key to replace it` : hint, style: "flex:1 1 260px" });
    const msg = h("span", { class: "small idea-error", role: "status" });
    return h("form", { class: "key-row", onsubmit: async (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) { input.focus(); return; }
      msg.textContent = "";
      try { await q(sb.rpc("set_ai_key", { p_provider: prov, p_key: v })); input.value = ""; toast(`${label} key saved`); render(); }
      catch (err) { msg.textContent = err.message; }
    } },
      h("div", { class: "key-name" }, h("strong", { text: label }), h("span", { class: `pill ${k ? "ok" : "short"}`, text: k ? `Saved ••••${k.last4}` : "Not set" }),
        k ? h("span", { class: "muted small", text: `updated ${ago(k.updated_at)}` }) : null),
      h("div", { class: "row" }, input, h("button", { class: "btn small primary", type: "submit", text: k ? "Replace" : "Save" }),
        k ? h("button", { class: "btn small ghost", type: "button", text: "Remove", onclick: async () => {
          if (!confirm(`Remove the ${label} key? The brains that use it stop answering until a new one is saved.`)) return;
          await q(sb.rpc("set_ai_key", { p_provider: prov, p_key: "" })); toast(`${label} key removed`); render();
        } }) : null,
        h("a", { class: "small", href: url, target: "_blank", rel: "noopener", text: "Get a key" })),
      msg);
  };
  const keysBox = h("section", { class: "card", id: "ai-keys" },
    h("div", { class: "card-head" }, h("h2", { text: "AI keys" }), h("span", { class: "muted small", text: "For the Brain, the illustrated videos and the voices. Kept encrypted on the server: once saved, a key can't be shown again, only replaced or removed." })),
    keyRow("deepseek", "DeepSeek", "Paste a DeepSeek key (sk-…)", "https://platform.deepseek.com/api_keys"),
    keyRow("openai", "OpenAI", "Paste an OpenAI key (sk-…)", "https://platform.openai.com/api-keys"),
    keyRow("anthropic", "Claude", "Paste a Claude key (sk-ant-…)", "https://console.anthropic.com/settings/keys"),
    keyRow("alibaba", "Image AI (RunPod or Alibaba)", "Paste a RunPod API key (Qwen-Image public endpoint) or an Alibaba Model Studio key (sk-…): it paints the illustrated scenes", "https://www.runpod.io/console/user/settings"),
    keyRow("gemini", "Gemini (voices)", "Paste a Google AI Studio key (AIza…): natural Gemini voices for the voice-overs", "https://aistudio.google.com/apikey"),
    keyRow("elevenlabs", "ElevenLabs (voices)", "Paste an ElevenLabs API key: optional, to compare voices", "https://elevenlabs.io/app/settings/api-keys"));

  // the AI safety cap (migration 0037): AI calls allowed in 24 h, all tasks together. A video that reaches it waits for room.
  const capRow = (await q(sb.rpc("ai_runs_status")).catch(() => []))?.[0];
  const capIn = h("input", { id: "ai-cap", class: "field", type: "number", inputmode: "numeric", min: "20", max: "5000", step: "10", value: capRow?.cap ?? 400, style: "width:130px" });
  const capMsg = h("span", { class: "small idea-error", role: "status" });
  const capBox = h("section", { class: "card", id: "ai-cap" },
    h("div", { class: "card-head" }, h("h2", { text: "AI safety cap" }),
      capRow ? h("span", { class: "muted small", text: `${fmt(capRow.used)} of ${fmt(capRow.cap)} AI runs in the last 24 hours` }) : null),
    h("p", { class: "muted small", style: "margin:0", text: "How many AI calls may run in 24 hours, all tasks and networks together. A video that reaches it waits for room instead of failing." }),
    capRow ? bar(Math.min(100, (capRow.used / capRow.cap) * 100), capRow.used >= capRow.cap * 0.9 ? "#F87171" : null, true)
      : h("p", { class: "small idea-error", style: "margin:0", text: "The cap isn't set up on the server yet." }),
    h("form", { class: "row", style: "align-items:flex-end", onsubmit: async (e) => {
      e.preventDefault();
      const v = Math.round(Number(capIn.value));
      if (!(v >= 20 && v <= 5000)) { capMsg.textContent = "Choose a number between 20 and 5,000."; capIn.focus(); return; }
      capMsg.textContent = "";
      try { await q(sb.from("app_settings").upsert({ key: "ai_daily_runs", value: v })); toast("AI safety cap saved"); render(); }
      catch (err) { capMsg.textContent = err.message; }
    } }, h("div", { class: "field-wrap" }, h("label", { for: "ai-cap", text: "AI runs per 24 hours" }), capIn),
      h("button", { class: "btn small primary", type: "submit", text: "Save", disabled: !capRow }), capMsg));

  return [pageHead("Settings", "AI safety cap, AI keys, AI connection, niches, channels, music and background jobs."), capBox, keysBox, await mcpBox(), nichesBox, channelsBox, musicBox, h("div", { class: "cols" }, jobs, quotaBox)];
};

// The AI connection (MCP): tokens that let Claude or another AI app use the app from outside (supabase/functions/mcp).
// A token is shown once, right after it's made; the server keeps only its hash.
const MCP_URL = `${SUPABASE_URL}/functions/v1/mcp`;
let mcpJustMade = null;
async function mcpBox() {
  const tokens = await q(sb.rpc("mcp_token_list")).catch(() => null);
  const made = mcpJustMade; mcpJustMade = null;
  const copyLine = (label, text) => h("div", { class: "mcp-copy" },
    h("div", { class: "small muted", text: label }),
    h("div", { class: "mcp-copy-row" }, h("code", { class: "mcp-code", text }),
      h("button", { class: "btn small", type: "button", text: "Copy", "aria-label": `Copy: ${label}`, onclick: async () => {
        try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copy isn't allowed here: select the text instead"); }
      } })));
  const reveal = made ? h("div", { class: "mcp-reveal", role: "status" },
    h("div", { style: "font-weight:600", text: `Your token "${made.name}": copy it now, it won't be shown again.` }),
    copyLine("Claude Code: run this once in a terminal", `claude mcp add --scope user --transport http short-viral ${MCP_URL} --header "Authorization: Bearer ${made.token}"`),
    copyLine("claude.ai or Claude Desktop: Customize → Connectors → Add custom connector, paste this URL, Authentication: No sign-in", `${MCP_URL}/${made.token}`),
    copyLine("Another AI app: this URL, and this header", MCP_URL),
    copyLine("Header", `Authorization: Bearer ${made.token}`),
    h("p", { class: "small muted", text: "Anyone with this token can read the app, add ideas and memories, and propose videos. It can't make, publish or delete anything: videos wait for a yes on the Brain page. Revoke it below if it leaks." })) : null;

  const name = h("input", { class: "field", maxlength: "60", autocomplete: "off", "aria-label": "Token name", placeholder: "Name it, e.g. Claude Code on my Mac", style: "flex:1 1 240px" });
  const msg = h("span", { class: "small idea-error", role: "status" });
  const form = h("form", { class: "row", onsubmit: async (e) => {
    e.preventDefault();
    const v = name.value.trim();
    if (!v) { name.focus(); return; }
    msg.textContent = "";
    try { mcpJustMade = { name: v, token: await q(sb.rpc("create_mcp_token", { p_name: v })) }; render(); }
    catch (err) { msg.textContent = err.message; }
  } }, name, h("button", { class: "btn small primary", type: "submit", text: "Make a token" }), msg);

  const list = tokens === null ? h("p", { class: "small idea-error", text: "The AI connection isn't set up on the server yet." })
    : tokens.length ? h("div", {}, ...tokens.map((t) => h("div", { class: "listrow" },
      h("div", { style: "flex:1 1 220px;min-width:0" },
        h("div", { class: "row", style: "gap:8px" }, h("strong", { text: t.name }), h("span", { class: "pill short mono", text: `${t.prefix}…` })),
        h("div", { class: "muted small", text: `made by ${t.email} ${ago(t.created_at)} · ${t.last_used_at ? `last used ${ago(t.last_used_at)} (${fmt(t.uses)} call${Number(t.uses) === 1 ? "" : "s"})` : "never used"}` })),
      h("button", { class: "btn small ghost", type: "button", text: "Revoke", onclick: async () => {
        if (!confirm(`Revoke "${t.name}"? Every AI app that uses it loses access at once.`)) return;
        try { await q(sb.rpc("revoke_mcp_token", { p_id: t.id })); toast("Token revoked"); render(); } catch (err) { toast(err.message); }
      } }))))
    : h("p", { class: "muted small", text: "No token yet." });

  return h("section", { class: "card", id: "ai-connection" },
    h("div", { class: "card-head" }, h("h2", { text: "AI connection (MCP)" }),
      h("span", { class: "muted small", text: "Let Claude or another AI app use Short Viral from outside: read networks, ideas, videos, stats and memory, add ideas, and propose videos that wait for your yes on the Brain page." })),
    reveal, form, list);
}

// ==================================================================
// Actions
// ==================================================================
async function refreshChannel(channelId, btn) {
  if (btn) { btn.disabled = true; btn.textContent = "Refreshing…"; }
  try {
    const { data, error } = await sb.functions.invoke("channel-sync", { body: channelId ? { channel_id: channelId } : {} });
    if (error) throw error;
    const errs = Object.values(data?.details || {}).filter((d) => d.error).map((d) => d.error);
    toast(errs.length ? `Refreshed with issues: ${errs[0]}` : "Stats refreshed");
    await loadShared(); render();
  } catch (e) { toast(`Refresh failed: ${e.message || e}`); if (btn) { btn.disabled = false; btn.textContent = channelId ? "Refresh now" : "Refresh stats"; } }
}
async function startOAuth(networkId) {
  try {
    const { data, error } = await sb.functions.invoke("google-oauth", { body: { action: "start", return_to: location.origin + location.pathname, channel_id: typeof networkId === "string" ? networkId : undefined } });
    if (error) throw error;
    location.href = data.url;
  } catch (e) { toast(`Google connection isn’t ready: ${e.message || e}`); }
}

async function startMetaOAuth(networkId) {
  try {
    const { data, error } = await sb.functions.invoke("meta-oauth", { body: { action: "start", return_to: location.origin + location.pathname, channel_id: networkId } });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    location.href = data.url;
  } catch (e) { toast(`Facebook connection isn’t ready: ${e.message || e}`); }
}

// ==================================================================
// Boot + sign-in (Google, or email + password; password created once)
// ==================================================================
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  const app = document.getElementById("app"), login = document.getElementById("login");
  if (!session) { app.hidden = true; login.hidden = false; return; }
  if (!(await q(sb.rpc("am_i_allowed")))) {
    app.hidden = true; login.hidden = false;
    document.getElementById("login-msg").textContent = `${session.user.email} is not on the allow-list.`;
    await sb.auth.signOut(); return;
  }
  login.hidden = true; app.hidden = false;
  await loadShared();
  render();
}
let creating = false;
function setLoginMode(create) {
  creating = create;
  document.getElementById("login-title").textContent = create ? "Create your password" : "Sign in";
  document.getElementById("login-intro").textContent = create ? "One-time setup. Use the allow-listed email and a password of at least 8 characters." : "Only allow-listed accounts can see data.";
  document.getElementById("confirm-wrap").hidden = !create;
  document.getElementById("login-password2").required = create;
  document.getElementById("login-password").autocomplete = create ? "new-password" : "current-password";
  document.getElementById("login-submit").textContent = create ? "Create account" : "Sign in";
  document.getElementById("login-toggle").textContent = create ? "I already have a password" : "First time? Create your password";
  document.getElementById("login-msg").textContent = "";
}
document.getElementById("login-toggle").addEventListener("click", () => setLoginMode(!creating));
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim(), password = document.getElementById("login-password").value;
  const msg = document.getElementById("login-msg"), btn = document.getElementById("login-submit");
  if (creating && password !== document.getElementById("login-password2").value) { msg.textContent = "The two passwords don’t match."; return; }
  btn.disabled = true; msg.textContent = creating ? "Creating your account…" : "Signing in…";
  const { data, error } = creating ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  if (error) { msg.textContent = /invalid login/i.test(error.message) ? "Wrong email or password." : error.message; return; }
  if (creating && !data.session) { msg.textContent = "Account created but waiting for email confirmation. Turn off “Confirm email” in Supabase, then sign in."; setLoginMode(false); return; }
  boot();
});
document.getElementById("login-google").addEventListener("click", async () => {
  const msg = document.getElementById("login-msg");
  msg.textContent = "Opening Google…";
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } } });
  if (error) msg.textContent = error.message;
});
/** The Google button shows only once Google is switched on in Supabase; a sign-in Google refused comes back in the URL. */
async function setUpGoogleSignIn() {
  const params = new URLSearchParams(location.search);
  if (params.get("error")) {
    document.getElementById("login-msg").textContent = `Google sign-in failed: ${params.get("error_description") || params.get("error")}`;
    history.replaceState(null, "", location.pathname + location.hash);
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    document.getElementById("google-wrap").hidden = !(await r.json()).external?.google;
  } catch { /* the password form still works */ }
}
setUpGoogleSignIn();
document.getElementById("sign-out").addEventListener("click", async () => { await sb.auth.signOut(); location.hash = ""; boot(); });
window.addEventListener("hashchange", () => { if (!document.getElementById("app").hidden) render(); });
sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") boot(); });
boot();

// YouTube Free: the $0 system's own dashboard. Channels it runs (voice, formats, pace), its queue, each channel's winning videos.
// The work itself runs on GitHub (free/start.mjs → render/autovideo.mjs with options.free): OpenCode free models + free voices.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const SUPABASE_URL = "https://pojvaicmeighnpxaixwa.supabase.co";
const SUPABASE_KEY = "sb_publishable_RsYGezRhPuFucJknsCH9Rg_87I3LnH5";
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, storageKey: "yt-free-auth" } });

// free voices by language: Kokoro & Piper are open source and made on the GitHub machine; Edge voices are free online voices (fallback)
const VOICES = {
  en: [["kokoro-am_michael-Male", "Michael · Kokoro (open source)"], ["kokoro-am_adam-Male", "Adam · Kokoro"], ["kokoro-bm_george-Male", "George (UK) · Kokoro"], ["kokoro-af_heart-Female", "Heart · Kokoro"], ["kokoro-bf_emma-Female", "Emma (UK) · Kokoro"], ["en-US-AndrewNeural-Male", "Andrew · Edge (free)"], ["en-US-AvaNeural-Female", "Ava · Edge (free)"]],
  fr: [["fr-FR-HenriNeural-Male", "Henri · Edge (free)"], ["kokoro-ff_siwis-Female", "Siwis · Kokoro (open source)"], ["piper-fr_FR-siwis-medium-Female", "Siwis · Piper"], ["fr-FR-DeniseNeural-Female", "Denise · Edge (free)"]],
  es: [["kokoro-em_alex-Male", "Alex · Kokoro (open source)"], ["kokoro-ef_dora-Female", "Dora · Kokoro"], ["piper-es_ES-davefx-medium-Male", "Davefx · Piper"], ["es-ES-AlvaroNeural-Male", "Álvaro · Edge (free)"]],
  de: [["piper-de_DE-thorsten-high-Male", "Thorsten · Piper (open source)"], ["de-DE-ConradNeural-Male", "Conrad · Edge (free)"], ["de-DE-KatjaNeural-Female", "Katja · Edge (free)"]],
  ar: [["ar-SA-HamedNeural-Male", "Hamed · Edge (free)"], ["ar-SA-ZariyahNeural-Female", "Zariyah · Edge (free)"], ["piper-ar_JO-kareem-medium-Male", "Kareem · Piper (open source)"]],
};
const LOOKS = ["noir", "paper", "pop", "atlas", "islamic"];
const FORMATS = [["quiz", "Quiz"], ["story", "Story"], ["long", "14-min"]];
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const toast = (t) => { const el = $("#toast"); el.textContent = t; el.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => { el.style.display = "none"; }, 2600); };
const ago = (d) => { const s = (Date.now() - Date.parse(d)) / 1000; return s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
let tab = "channels", data = null;

async function load() {
  const [fc, ch, wins, orders] = await Promise.all([
    sb.from("free_channels").select("*"),
    sb.from("channels").select("id,title,network_name"),
    sb.from("v_free_winners").select("channel_id,title,views,x_median,rank,youtube_video_id").lte("rank", 5).order("rank"),
    sb.from("free_orders").select("*").order("created_at", { ascending: false }).limit(120),
  ]);
  for (const r of [fc, ch, wins, orders]) if (r.error) throw r.error;
  const runIds = orders.data.map((o) => o.run_id).filter(Boolean);
  const runs = runIds.length ? (await sb.from("video_runs").select("id,status,error,render_job_id,steps").in("id", runIds)).data || [] : [];
  const jobIds = runs.map((r) => r.render_job_id).filter(Boolean);
  const pubs = jobIds.length ? (await sb.from("publish_queue").select("render_job_id,status,youtube_video_id,slot_at").eq("method", "youtube").in("render_job_id", jobIds)).data || [] : [];
  const ahead = (await sb.from("publish_queue").select("channel_id").eq("method", "youtube").in("status", ["queued", "scheduled", "uploading"])).data || [];
  const ideaIds = orders.data.map((o) => o.idea_id).filter(Boolean);
  const spend = ideaIds.length ? (await sb.from("ai_runs").select("model,prompt_tokens,completion_tokens").in("idea_id", ideaIds.slice(0, 100)).gt("prompt_tokens", 0).neq("model", "opencode-free")).data || [] : [];
  data = { fc: fc.data, ch: Object.fromEntries(ch.data.map((c) => [c.id, c])), wins: wins.data, orders: orders.data,
    runs: Object.fromEntries(runs.map((r) => [r.id, r])), pubs: Object.fromEntries(pubs.map((p) => [p.render_job_id, p])),
    ahead: ahead.reduce((m, r) => ((m[r.channel_id] = (m[r.channel_id] || 0) + 1), m), {}), paidCalls: spend.length };
  $("#zero").textContent = data.paidCalls ? `${data.paidCalls} paid AI calls!` : "$0.00 AI spend";
  $("#zero").style.color = data.paidCalls ? "var(--red)" : "";
  render();
}

const name = (id) => data.ch[id]?.network_name || data.ch[id]?.title || "?";
function orderState(o) {
  const run = o.run_id ? data.runs[o.run_id] : null;
  const pub = run?.render_job_id ? data.pubs[run.render_job_id] : null;
  if (pub?.youtube_video_id) return ["ok", pub.status === "scheduled" ? `scheduled ${new Date(pub.slot_at).toLocaleString()}` : "on YouTube", `https://youtu.be/${pub.youtube_video_id}`];
  if (pub) return ["wait", `queued for ${pub.slot_at ? new Date(pub.slot_at).toLocaleString() : "next slot"}`];
  if (o.status === "failed" || run?.status === "failed") return ["bad", `failed: ${(o.error || run?.error || "").slice(0, 120)}`];
  if (run && ["ready", "review"].includes(run.status)) return [run.status === "ready" ? "ok" : "wait", run.status === "ready" ? "made" : "made, waiting for review"];
  if (run) { const s = (run.steps || []).find((x) => x.status === "running"); return ["run", s ? `${s.key}…` : run.status]; }
  return ["wait", "waiting to start"];
}

function channelsView() {
  const fcs = [...data.fc].sort((a, b) => Number(b.enabled) - Number(a.enabled) || name(a.channel_id).localeCompare(name(b.channel_id)));
  const on = fcs.filter((f) => f.enabled).length;
  const made = data.orders.filter((o) => orderState(o)[0] === "ok").length;
  const making = data.orders.filter((o) => ["run", "wait"].includes(orderState(o)[0])).length;
  return `<div class="stats">
      <div class="stat"><div class="n">${on}/${fcs.length}</div><div class="l">channels running free</div></div>
      <div class="stat"><div class="n">${making}</div><div class="l">videos in the making</div></div>
      <div class="stat"><div class="n">${made}</div><div class="l">free videos made</div></div>
      <div class="stat"><div class="n">$0</div><div class="l">OpenCode free models · Kokoro / Piper / Edge voices</div></div>
    </div>
    <div class="row" style="margin-bottom:14px"><button class="btn go" data-make="">Plan & start now (all channels)</button><span class="muted">It also runs by itself every 2 hours and keeps each channel's buffer full.</span></div>
    <div class="grid">${fcs.map(card).join("")}</div>`;
}

function card(f) {
  const lang = f.language || "en";
  const voices = VOICES[lang] || VOICES.en;
  const wins = data.wins.filter((w) => w.channel_id === f.channel_id).slice(0, 3);
  const fmts = Array.isArray(f.formats) ? f.formats : [];
  return `<div class="card ${f.enabled ? "" : "off"}" data-ch="${f.channel_id}">
    <div class="row"><button class="switch ${f.enabled ? "on" : ""}" data-k="enabled" title="Run this channel on the free system"></button>
      <div class="title">${esc(name(f.channel_id))}</div><span class="pill">${esc(lang)}</span>
      <span class="pill ${data.ahead[f.channel_id] ? "ok" : "bad"}" style="margin-left:auto">${data.ahead[f.channel_id] || 0} scheduled</span></div>
    <div class="fields">
      <label>Voice<select data-k="voice">${voices.map(([v, l]) => `<option value="${v}" ${v === f.voice ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      <label>Per day<input type="number" min="0" max="6" value="${f.per_day}" data-k="per_day"></label>
      <label>Days ahead<input type="number" min="1" max="14" value="${f.buffer_days}" data-k="buffer_days"></label>
      <label>Look<select data-k="look">${LOOKS.map((l) => `<option ${l === f.look ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    </div>
    <div class="row"><span class="muted">Formats</span><div class="chips">${FORMATS.map(([k, l]) => `<span class="chip ${fmts.includes(k) ? "on" : ""}" data-fmt="${k}">${l}</span>`).join("")}</div></div>
    <label>Channel identity (what the free writer copies)<textarea data-k="notes">${esc(f.notes || "")}</textarea></label>
    <div><div class="muted">Best videos (views · × the channel's median)</div>${wins.map((w) => `<div class="win"><span>${esc(w.title)}</span><span class="x">${Number(w.views).toLocaleString()} · ×${w.x_median}</span></div>`).join("") || `<div class="muted">No stats yet</div>`}</div>
    <div class="row"><button class="btn small" data-make="${f.channel_id}" data-count="1">Make 1 now</button>
      ${FORMATS.map(([k, l]) => `<button class="btn small" data-make="${f.channel_id}" data-count="1" data-format="${k}">+1 ${l}</button>`).join("")}</div>
  </div>`;
}

function queueView() {
  return `<table><thead><tr><th>When</th><th>Channel</th><th>Format</th><th>Topic</th><th>Status</th></tr></thead><tbody>
    ${data.orders.map((o) => { const [k, t, link] = orderState(o); return `<tr><td class="muted">${ago(o.created_at)}</td><td>${esc(name(o.channel_id))}</td><td><span class="pill">${o.format}</span></td>
      <td>${esc(o.topic)}<div class="muted">${esc(o.why || "")}</div></td><td><span class="pill ${k}">${esc(t)}</span>${link ? ` <a href="${link}" target="_blank" rel="noopener">watch</a>` : ""}</td></tr>`; }).join("")
      || `<tr><td colspan="5" class="muted">Nothing yet: switch a channel on, then "Plan & start now".</td></tr>`}</tbody></table>`;
}

function winnersView() {
  const by = {};
  for (const w of data.wins) (by[w.channel_id] ||= []).push(w);
  return `<p class="muted">Each channel's 5 best videos. The free planner reads these (and everything already made) and writes new topics in the same family, never repeats.</p>
    <table><thead><tr><th>Channel</th><th>Video</th><th>Views</th><th>× median</th></tr></thead><tbody>
    ${Object.entries(by).sort((a, b) => b[1][0].views - a[1][0].views).map(([id, ws]) => ws.map((w, i) => `<tr><td>${i ? "" : esc(name(id))}</td>
      <td><a href="https://youtu.be/${w.youtube_video_id}" target="_blank" rel="noopener">${esc(w.title)}</a></td><td>${Number(w.views).toLocaleString()}</td><td class="x">×${w.x_median}</td></tr>`).join("")).join("")}</tbody></table>`;
}

function stackView() {
  const rows = [
    ["Writing (topics, scripts, quizzes, checks)", "OpenCode + its free models (DeepSeek V4.1 Flash free, Iceman, HY4 Flash… tried in order)", "open source · $0"],
    ["Animated films (coded scenes)", "OpenCode agent writes the film code, our film check + film eye grade it", "open source · $0"],
    ["Voices en / fr / es", "Kokoro-82M (kokoro-onnx), on the GitHub machine", "open source · $0"],
    ["Voices de / ar", "Piper (rhasspy) or free Edge voices", "open source / free · $0"],
    ["Word timing (captions)", "faster-whisper", "open source · $0"],
    ["Render", "Remotion + ffmpeg on GitHub Actions", "free · $0"],
    ["Topics from winners", "v_free_winners: your own YouTube stats (views vs median)", "$0"],
    ["Upload & schedule", "YouTube Data API (your channels' own access)", "free · $0"],
  ];
  return `<table><thead><tr><th>Step</th><th>Tool</th><th>Cost</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="x">${r[2]}</td></tr>`).join("")}</tbody></table>
    <p class="muted">OpenCode's free models are launch promotions: when one disappears, the next on the list takes over. No paid API is ever called; the badge at the top turns red if one ever is.</p>`;
}

function render() {
  document.querySelectorAll("nav [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  $("#app").innerHTML = tab === "queue" ? queueView() : tab === "winners" ? winnersView() : tab === "stack" ? stackView() : channelsView();
}

async function save(chId, patch) {
  const { error } = await sb.from("free_channels").update({ ...patch, updated_at: new Date().toISOString() }).eq("channel_id", chId);
  if (error) return toast(`Not saved: ${error.message}`);
  Object.assign(data.fc.find((f) => f.channel_id === chId), patch);
  toast("Saved");
}

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tab],[data-k='enabled'],[data-fmt],[data-make],#out");
  if (!t) return;
  if (t.id === "out") { await sb.auth.signOut(); return boot(); }
  if (t.dataset.tab) { tab = t.dataset.tab; return render(); }
  const card = t.closest("[data-ch]"), chId = card?.dataset.ch;
  if (t.dataset.k === "enabled") { const f = data.fc.find((x) => x.channel_id === chId); await save(chId, { enabled: !f.enabled }); return render(); }
  if (t.dataset.fmt) {
    const f = data.fc.find((x) => x.channel_id === chId);
    const set = new Set(f.formats || []); set.has(t.dataset.fmt) ? set.delete(t.dataset.fmt) : set.add(t.dataset.fmt);
    if (!set.size) return toast("Keep at least one format");
    await save(chId, { formats: [...set] }); return render();
  }
  if (t.dataset.make !== undefined) {
    t.disabled = true;
    const { data: out, error } = await sb.functions.invoke("free", { body: { action: "make", channel_id: t.dataset.make || "", count: Number(t.dataset.count || 0), format: t.dataset.format || "" } });
    t.disabled = false;
    toast(error || out?.error ? `Couldn't start: ${error?.message || out.error}` : "Started: topics are being written (a few minutes)");
    setTimeout(load, 4000);
  }
});
document.addEventListener("change", (e) => {
  const t = e.target.closest("[data-k]"); if (!t || t.dataset.k === "enabled") return;
  const chId = t.closest("[data-ch]").dataset.ch;
  const v = t.type === "number" ? Number(t.value) : t.value;
  save(chId, { [t.dataset.k]: v });
});

function authView() {
  $("#app").innerHTML = `<form class="auth" id="auth"><div class="title">Sign in</div><div class="muted">Same account as your other studio.</div>
    <input type="email" name="email" placeholder="Email" required autocomplete="email"><input type="password" name="password" placeholder="Password" required autocomplete="current-password">
    <button class="btn go" type="submit">Sign in</button><button class="btn" type="button" id="google">Continue with Google</button><div class="muted" id="autherr"></div></form>`;
  $("#auth").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = new FormData(e.target);
    const { error } = await sb.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
    if (error) $("#autherr").textContent = error.message; else boot();
  });
  // Google comes back to the site's main address (the one Supabase allows); a one-line hop there sends the sign-in on to /free/
  $("#google").addEventListener("click", () => {
    try { localStorage.setItem("yt-free-return", String(Date.now())); } catch { /* private mode */ }
    sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname.replace(/free\/?(index\.html)?$/, ""), queryParams: { prompt: "select_account" } } });
  });
}

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  $("#nav").hidden = !session;
  if (!session) return authView();
  const { data: ok } = await sb.rpc("am_i_allowed");
  if (!ok) { $("#app").innerHTML = `<div class="auth">This account isn't allowed here.</div>`; return; }
  $("#app").innerHTML = `<p class="muted">Loading…</p>`;
  try { await load(); } catch (e) { $("#app").innerHTML = `<div class="auth">Couldn't load: ${esc(e.message)}</div>`; }
}
setInterval(() => { if (data && document.visibilityState === "visible") load().catch(() => {}); }, 60000);
boot();

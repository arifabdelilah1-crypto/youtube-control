// The free system's planner and starter (GitHub workflow "Free system", every 2 hours). $0: OpenCode free models, free voices.
//  1. sync: free orders whose video finished (or failed)
//  2. plan: each enabled channel keeps `per_day × buffer_days` videos ahead; new topics are written by a free model from the
//     channel's best videos (v_free_winners: views vs its median) and what it already made (no repeats)
//  3. start: up to MAX_ACTIVE videos at a time (render batches of ≤ 8), each a video_run with options.free = true, run by autovideo.yml
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GITHUB_TOKEN (actions: write) and GITHUB_REPOSITORY.
import { freeJson } from "../render/freellm.mjs";

const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
const MAX_ACTIVE = Number(process.env.FREE_MAX_ACTIVE || 10), MAX_NEW = Number(process.env.FREE_MAX_NEW || 8);
const ONLY = process.env.FREE_ONLY_CHANNEL || "";      // a manual run for one channel
const COUNT = Number(process.env.FREE_COUNT || 0);     // ... and how many videos (0 = what its buffer needs)
const FORMAT = process.env.FREE_FORMAT || "";          // ... in one format
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function rest(method, path, body, prefer = "return=representation") {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { ...H, Prefer: prefer }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split("?")[0]} ${r.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}

const LANG = { en: "English", fr: "French", es: "Spanish", de: "German", ar: "Modern Standard Arabic (فصحى, never a dialect)" };
const FORMAT_RULES = {
  quiz: "a 5-question quiz Short (easy to hard, only settled facts that never change). The topic is the quiz's theme, e.g. \"World Cup finals quiz\"; if the title names a number of questions it is 5.",
  story: "a 40-50 second animated story Short: a 'what if', a POV ('You take the last penalty...') or a surprising true story, told as events you can SEE. NEVER a quiz or 'N questions' title.",
  long: "a 14-minute animated documentary episode (16:9), a question with stakes, told as a story in chapters.",
};

/** Topics from a free model, built on what already worked on this channel. */
async function planTopics(fc, ch, format, n) {
  const winners = await rest("GET", `v_free_winners?channel_id=eq.${fc.channel_id}&order=views.desc&limit=12&select=title,views,x_median,duration_s`);
  const recent = await rest("GET", `ideas?channel_id=eq.${fc.channel_id}&order=created_at.desc&limit=60&select=title`);
  const system = `You plan videos for the YouTube channel "${ch.network_name || ch.title}". Language of every title: ${LANG[fc.language] || fc.language}.
Channel identity: ${fc.notes || "(none given)"}
Format: ${FORMAT_RULES[format]}
Your job: ${n} new video topics IN THIS FORMAT that copy what made the channel's best videos win (their subject family, their angle, their
promise in the title), never a repeat or a near-repeat of an earlier title. Prefer evergreen subjects (they keep getting views),
nothing that depends on news after your knowledge. Each topic is the YouTube title itself: at most 70 characters, curiosity, concrete.
"why": which winning video (or pattern) it builds on, in a few words.
Return only JSON: {"topics":[{"topic":"","why":""}]}`;
  const user = JSON.stringify({ best_videos: winners, already_made: recent.map((r) => r.title).slice(0, 60), how_many: n });
  const out = await freeJson({ system, user, log });
  const seen = new Set(recent.map((r) => String(r.title).toLowerCase().trim()));
  return (out.data.topics || []).map((t) => ({ topic: String(t.topic || "").replace(/[<>]/g, "").trim().slice(0, 100), why: String(t.why || "").slice(0, 200) }))
    .filter((t) => t.topic && !seen.has(t.topic.toLowerCase()))
    // a story topic that is really a quiz ("3 preguntas...", "Quiz:") is left out
    .filter((t) => format === "quiz" || !/\b(quiz|questions?|preguntas?|fragen)\b|أسئلة|سؤال/i.test(t.topic)).slice(0, n);
}

function optionsFor(fc, ch, format) {
  const base = { free: true, language: fc.language, voice: fc.voice, voice_style: "natural", music: false, sounds: false, keep_script: false, ai_model: "free" };
  if (format === "quiz") return { ...base, video_style: "quiz", aspect: "9:16", length: null, look: "glow", questions: 5, countdown: 3, publish: "next" };
  const mascot = ch.video_style?.mascot || null;
  if (format === "long") return { ...base, video_style: "story", aspect: "16:9", length: "long14", look: fc.look === "glow" ? "paper" : fc.look, mascot, writer: "opencode", publish: "ask" };
  return { ...base, video_style: "story", aspect: "9:16", length: "short45", look: fc.look === "glow" ? "noir" : fc.look, mascot, writer: "opencode", publish: "next" };
}

async function dispatch(runId) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/autovideo.yml/dispatches`, {
    method: "POST", headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    body: JSON.stringify({ ref: "main", inputs: { run_id: runId } }) });
  if (!r.ok) throw new Error(`GitHub dispatch ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function main() {
  // 1. sync
  const started = await rest("GET", "free_orders?status=eq.started&select=id,run_id,started_at");
  for (const o of started) {
    const run = o.run_id ? (await rest("GET", `video_runs?id=eq.${o.run_id}&select=status,error`))[0] : null;
    if (!run) continue;
    if (["ready", "review"].includes(run.status)) await rest("PATCH", `free_orders?id=eq.${o.id}`, { status: "done" });
    else if (["failed", "cancelled"].includes(run.status)) await rest("PATCH", `free_orders?id=eq.${o.id}`, { status: "failed", error: String(run.error || run.status).slice(0, 500) });
    else if (Date.now() - Date.parse(o.started_at) > 4 * 3600e3) await rest("PATCH", `free_orders?id=eq.${o.id}`, { status: "failed", error: "took more than 4 hours" });
  }

  // 2. plan
  // ONLY = one channel id, or "all" = every enabled channel gets COUNT new videos now
  const fcs = await rest("GET", `free_channels?${ONLY && ONLY !== "all" ? `channel_id=eq.${ONLY}` : "enabled=eq.true"}&select=*`);
  let budget = COUNT > 0 ? Math.max(MAX_NEW, fcs.length * COUNT) : MAX_NEW;
  for (const fc of fcs) {
    if (budget <= 0) break;
    const ch = (await rest("GET", `channels?id=eq.${fc.channel_id}&select=id,title,network_name,video_style`))[0];
    if (!ch) continue;
    const ahead = (await rest("GET", `publish_queue?channel_id=eq.${fc.channel_id}&method=eq.youtube&status=in.(queued,scheduled,uploading)&select=id`)).length;
    const open = (await rest("GET", `free_orders?channel_id=eq.${fc.channel_id}&status=in.(pending,started)&select=id`)).length;
    let need = COUNT > 0 ? COUNT : Math.max(0, fc.per_day * fc.buffer_days - ahead - open);
    need = Math.min(need, budget, COUNT > 0 ? COUNT : 4);
    log(`${ch.network_name || ch.title}: ${ahead} scheduled, ${open} in the making, ${need} to plan`);
    if (!need) continue;
    const formats = FORMAT ? [FORMAT] : (Array.isArray(fc.formats) && fc.formats.length ? fc.formats : ["story"]);
    const done = (await rest("GET", `free_orders?channel_id=eq.${fc.channel_id}&select=id`)).length;
    // the formats take turns; topics are asked per format in one call each
    const byFormat = {};
    for (let k = 0; k < need; k++) { const f = formats[(done + k) % formats.length]; byFormat[f] = (byFormat[f] || 0) + 1; }
    for (const [format, n] of Object.entries(byFormat)) {
      let topics = [];
      try { topics = await planTopics(fc, ch, format, n); } catch (e) { log(`  topics failed (${format}): ${e.message}`); continue; }
      for (const t of topics) {
        const idea = (await rest("POST", "ideas", { channel_id: fc.channel_id, title: t.topic, video_title: t.topic, notes: `Free system · ${format} · builds on: ${t.why}` }))[0];
        await rest("POST", "free_orders", { channel_id: fc.channel_id, idea_id: idea.id, format, topic: t.topic, why: t.why });
        log(`  + ${format}: ${t.topic}`);
        budget--;
      }
    }
  }

  // 3. start
  const active = (await rest("GET", "free_orders?status=eq.started&select=id")).length;
  const room = Math.max(0, MAX_ACTIVE - active);
  const pending = room ? await rest("GET", `free_orders?status=eq.pending&order=created_at&limit=${room}&select=*`) : [];
  for (const o of pending) {
    try {
      const fc = (await rest("GET", `free_channels?channel_id=eq.${o.channel_id}&select=*`))[0];
      const ch = (await rest("GET", `channels?id=eq.${o.channel_id}&select=id,title,network_name,video_style`))[0];
      if (!fc || !ch || !o.idea_id) throw new Error("channel or idea gone");
      const run = (await rest("POST", "video_runs", { idea_id: o.idea_id, channel_id: o.channel_id, options: optionsFor(fc, ch, o.format) }))[0];
      await dispatch(run.id);
      await rest("PATCH", `free_orders?id=eq.${o.id}`, { status: "started", run_id: run.id, started_at: new Date().toISOString() });
      log(`started ${o.format}: ${o.topic}`);
    } catch (e) {
      log(`start failed: ${e.message}`);
      await rest("PATCH", `free_orders?id=eq.${o.id}`, { status: "failed", error: String(e.message).slice(0, 500) });
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

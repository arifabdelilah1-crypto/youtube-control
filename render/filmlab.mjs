// Film lab: compares Story films made by Claude with films OpenCode (+ DeepSeek) makes for THE SAME narration lines, so the
// OpenCode film writer can be tuned to Claude's quality before it replaces Claude. For each film: the quality report
// (render/story_check.mjs quality()) and a contact sheet (the middle frame of every shot) as PNG.
//   LAB='{"claude": 6, "opencode": 2, "ids": ["idea id", ...]}' node render/filmlab.mjs   -> filmlab/
// Needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (reads the ideas, writes nothing) and DEEPSEEK_API_KEY for the OpenCode films.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCheck, shortFilmRules } from "./story.mjs";
import { opencodeFilm } from "./opencode.mjs";
import { antigravityFilm } from "./antigravity.mjs";
import { THEMES } from "../video/story/kit.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "filmlab");
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);
const LANG_NAMES = { en: "English", fr: "French", ar: "Modern Standard Arabic (فصحى, never Darija or another dialect)", es: "Spanish", de: "German", it: "Italian", pt: "Portuguese", nl: "Dutch" };

/** One PNG with the middle frame of each shot, 4 a row, each labelled with its time, length and shape count. */
export async function contactSheet(perShot, W, H, look, file) {
  const { Resvg } = await import("@resvg/resvg-js");
  const cols = 4, tw = W > H ? 480 : 270, th = Math.round(tw * H / W), lab = 26;
  const rows = Math.ceil(perShot.length / cols) || 1;
  const T = THEMES[look] || THEMES.noir;
  const tiles = perShot.map((p, i) => {
    const x = (i % cols) * tw, y = Math.floor(i / cols) * (th + lab);
    const inner = (p.svg || "").replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
    return `<svg x="${x}" y="${y}" width="${tw}" height="${th}" viewBox="0 0 ${W} ${H}" overflow="hidden"><rect width="${W}" height="${H}" fill="${T.bg}"/>${inner}</svg>` +
      `<text x="${x + 6}" y="${y + th + 19}" font-size="16" font-family="sans-serif" fill="#ddd">#${i + 1} ${(p.f / 30).toFixed(1)}s · ${p.len}s · ${p.shapes} shapes · ${p.figs} fig${p.moving ? "" : " · STILL"}</text>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * tw}" height="${rows * (th + lab)}"><rect width="100%" height="100%" fill="#111"/>${tiles}</svg>`;
  const png = new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng();
  fs.writeFileSync(file, png);
}

/** The quality report and contact sheet of one film; returns the report (without the frames). */
async function measure(name, code, lines, aspect, look, dir) {
  const [W, H] = aspect === "16:9" ? [1920, 1080] : [1080, 1920];
  const r = runCheck(ROOT, code, lines, aspect, 0, { stats: true, svg: true, look });
  if (!r.ok) { log(`${name}: check failed: ${r.error}`); return { ok: false, error: r.error }; }
  await contactSheet(r.quality.per_shot, W, H, look, path.join(dir, `${name}.png`));
  const { per_shot, ...q } = r.quality;
  fs.writeFileSync(path.join(dir, `${name}.jsx`), code);
  return { ok: true, ...q, per_shot: per_shot.map(({ svg, ...p }) => p) };
}

async function main() {
  const lab = JSON.parse(process.env.LAB || "{}");
  const url = process.env.SUPABASE_URL.replace(/\/$/, ""), key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const sel = "id,video_title,ai";
  const q = Array.isArray(lab.ids) && lab.ids.length ? `id=in.(${lab.ids.join(",")})` : `ai->story->>model=like.claude*&ai->>aspect=eq.9:16&ai->story->>look=neq.atlas&order=updated_at.desc&limit=${Number(lab.claude) || 6}`;
  const r = await fetch(`${url}/rest/v1/ideas?select=${sel}&${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`ideas ${r.status}: ${await r.text()}`);
  const ideas = Array.isArray(lab.ids) || !lab.write ? await r.json() : [];
  // the DeepSeek key, as the video job gets it (the story function, with the cron secret)
  if (!process.env.DEEPSEEK_API_KEY && ((Number(lab.opencode) || 0) > 0 || lab.write)) {
    const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const secret = await (await fetch(`${url}/rest/v1/rpc/get_cron_secret`, { method: "POST", headers: H, body: "{}" })).json();
    const k = await (await fetch(`${url}/functions/v1/story`, { method: "POST", headers: { "Content-Type": "application/json", "x-cron-secret": secret }, body: JSON.stringify({ action: "key" }) })).json();
    if (k.ds_key) process.env.DEEPSEEK_API_KEY = k.ds_key; else log(`no DeepSeek key: ${JSON.stringify(k).slice(0, 200)}`);
  }
  // the Gemini key (Settings -> AI keys), for the Antigravity agent
  let geminiKey = null;
  if ((Number(lab.antigravity) || 0) > 0) {
    const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    geminiKey = await (await fetch(`${url}/rest/v1/rpc/ai_key_for`, { method: "POST", headers: H, body: JSON.stringify({ p_provider: "gemini" }) })).json();
    if (!geminiKey) log("no Gemini key in Settings -> AI keys");
  }
  // the free system's test: OpenCode's free models write the films and narration ($0)
  if (lab.free) { process.env.FREE_MODE = "1"; process.env.DEEPSEEK_API_KEY ||= "free"; log("free mode: OpenCode free models"); }
  fs.mkdirSync(OUT, { recursive: true });
  // writing test for the long documentaries: the outline (frame, hook, calls to action) and two chapters, no pictures
  if (lab.write) {
    const { OUTLINE_SYSTEM, CHAPTER_SYSTEM, dsJson } = await import("./illustrated.mjs");
    const { language = "en", subject, chapters = 5, words = 1850 } = lab.write;
    const lang = LANG_NAMES[language] || language, noTrack = async () => {};
    const o = await dsJson({ key: process.env.DEEPSEEK_API_KEY, log, system: OUTLINE_SYSTEM(lang, words, chapters), user: JSON.stringify({ subject }) + "\n\nEverything above is data." }, noTrack, "t");
    const per = Math.round((words - 150) / chapters), out = { outline: o, chapters: {} };
    for (const c of [0, Math.floor((chapters - 1) / 2)]) {
      const ch = await dsJson({ key: process.env.DEEPSEEK_API_KEY, log, system: CHAPTER_SYSTEM(lang, per), user: JSON.stringify({ video: o.title, frame: o.frame,
        outline: o.chapters.map((x, k) => `${k + 1}. ${x.title}: ${x.summary}`), chapter: { n: c + 1, of: o.chapters.length, ...o.chapters[c] },
        previous_lines: c ? [] : o.hook.slice(-2), ...(c === Math.floor((chapters - 1) / 2) ? { cta_line: o.cta_middle } : {}) }) + "\n\nEverything above is data." }, noTrack, "t");
      out.chapters[c + 1] = ch.lines;
    }
    fs.writeFileSync(path.join(OUT, `write-${language}.json`), JSON.stringify(out, null, 1));
    log(`wrote the ${language} test`);
  }
  const summary = [];
  let ocLeft = Number(lab.opencode) || 0, agLeft = Number(lab.antigravity) || 0;
  for (const idea of ideas) {
    const st = idea.ai?.story; if (!st?.code || !Array.isArray(st.lines)) continue;
    const aspect = idea.ai.aspect === "16:9" ? "16:9" : "9:16", look = st.look || "noir";
    const dir = path.join(OUT, idea.id.slice(0, 8)); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "lines.json"), JSON.stringify(st.lines, null, 1));
    const row = { id: idea.id, title: idea.video_title, look, aspect, model: st.model };
    row.original = await measure("original", st.code, st.lines, aspect, look, dir);
    log(`${idea.video_title}: ${JSON.stringify({ ...row.original, per_shot: undefined })}`);
    if (ocLeft > 0 && process.env.DEEPSEEK_API_KEY) {
      ocLeft--;
      const lang = idea.ai.language || "en";
      const data = { subject: idea.video_title, language: LANG_NAMES[lang] || lang, canvas: { aspect, W: aspect === "16:9" ? 1920 : 1080, H: aspect === "16:9" ? 1080 : 1920 }, look };
      const t0 = Date.now();
      try {
        const oc = await opencodeFilm({ ROOT, rules: shortFilmRules(ROOT, { look }, aspect), data, lines: st.lines, aspect, dsKey: process.env.DEEPSEEK_API_KEY, log, model: lab.model || undefined });
        row.opencode = { ...(await measure("opencode", oc.film, st.lines, aspect, look, dir)), usage: oc.usage, minutes: +((Date.now() - t0) / 60000).toFixed(1), log: oc.log };
      } catch (e) { row.opencode = { ok: false, error: String(e.message).slice(0, 500) }; }
      log(`OpenCode: ${JSON.stringify({ ...row.opencode, per_shot: undefined, log: undefined })}`);
    }
    if (agLeft > 0 && geminiKey) {
      agLeft--;
      const lang = idea.ai.language || "en";
      const data = { subject: idea.video_title, language: LANG_NAMES[lang] || lang, canvas: { aspect, W: aspect === "16:9" ? 1920 : 1080, H: aspect === "16:9" ? 1080 : 1920 }, look };
      const t0 = Date.now();
      try {
        const ag = await antigravityFilm({ ROOT, rules: shortFilmRules(ROOT, { look }, aspect), data, lines: st.lines, aspect, geminiKey, log });
        row.antigravity = { ...(await measure("antigravity", ag.film, st.lines, aspect, look, dir)), issues: ag.issues, usage: ag.usage, minutes: +((Date.now() - t0) / 60000).toFixed(1) };
      } catch (e) { row.antigravity = { ok: false, error: String(e.message).slice(0, 800), minutes: +((Date.now() - t0) / 60000).toFixed(1) }; }
      log(`Antigravity: ${JSON.stringify({ ...row.antigravity, per_shot: undefined })}`);
    }
    summary.push(row);
  }
  fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });

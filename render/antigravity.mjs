// Google's Antigravity agent (Gemini API, Interactions API, agent "antigravity-preview-05-2026") as a Story film writer, for a test
// against OpenCode + DeepSeek in the film lab. It works like OpenCode: in its own cloud sandbox with the same folder (DIRECTING.md,
// AGENTS.md, examples/, task.json) and the same check (node check.mjs, bundled with esbuild so it runs without our repo), until OK.
// Then it answers with film.jsx; we check it here with the full check (+ the film eye) and send what is weak back to the same
// interaction (previous_interaction_id + the same environment), up to `tries` rounds. Uses the Gemini key from Settings -> AI keys.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import zlib from "node:zlib";
import os from "node:os";
import path from "node:path";
import { filmEye } from "./filmeye.mjs";
import { qualityIssues, referenceFilms } from "./opencode.mjs";

const API = "https://generativelanguage.googleapis.com/v1beta/interactions";
export const ANTIGRAVITY_AGENT = process.env.ANTIGRAVITY_AGENT || "antigravity-preview-05-2026";

const TASK = `You are a film director and animator making one short film in code. It must look as good as the films in examples/:
successive visual events, full sets, big expressive characters, motivated light, every action landing on its word.
Everything is in /workspace/film:
- DIRECTING.md: HOW TO DIRECT (visual events, the 2-second hook, timing, causal readability, composition). Read it first.
- AGENTS.md: the rules of the film, the kit (components and helpers already in scope) and a small example.
- examples/: complete films by our best writer, each with its narration in the comments. READ BOTH before you start.
- task.json: the subject, canvas, language, look and THE NARRATION LINES (already written: never change them).
Do this, in order, in /workspace/film:
1. Write plan.md with the template at the end of DIRECTING.md: one block per visual event, each with its cue word and shot.
   The first event lands in the first 2 seconds; never more than 3-4 s without a new event.
2. Write the film into film.jsx: exactly one top-level function Film({ f }) { ... } plus helpers, plain JavaScript with JSX,
   no imports or exports. Build each shot like the examples do: a set filling the frame, props, big characters, light, and air.
3. Run: node check.mjs   (it needs nothing else; do not install packages)
4. It prints FAILED (fix the code) or QUALITY (what is weak): fix film.jsx and run it again. Repeat until it prints OK.
Never edit check.mjs, task.json, lines.json, DIRECTING.md or examples/.
When the check prints OK, your final answer is ONLY the complete content of film.jsx between the lines <<<FILM and FILM>>>.`;

/** check.mjs for the sandbox: our check and quality bar bundled into files that need only Node (no React install, no repo). */
export function sandboxCheck(ROOT, aspect, look, step = 0, gateOpts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ag-bundle-"));
  const entry = path.join(ROOT, "render", `.ag-entry-${process.pid}.mjs`);
  fs.writeFileSync(entry, `export { qualityIssues } from "./opencode.mjs";\n`);
  const esb = path.join(ROOT, "node_modules/.bin/esbuild");
  const b = (src, out) => {
    const r = spawnSync(esb, [src, "--bundle", "--platform=node", "--format=esm", "--external:@resvg/resvg-js", "--log-level=error", "--minify", "--banner:js=import { createRequire as __cr } from \"node:module\"; const require = __cr(import.meta.url);", `--outfile=${out}`], { cwd: ROOT, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`esbuild ${src}: ${r.stderr}`);
    return fs.readFileSync(out, "utf8");
  };
  try {
    const check = b(path.join(ROOT, "render/story_check.mjs"), path.join(tmp, "a.mjs"));
    const issues = b(entry, path.join(tmp, "b.mjs"));
    const main = `import fs from "node:fs";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
if (!fs.existsSync("check.bundle.mjs")) fs.writeFileSync("check.bundle.mjs", zlib.gunzipSync(fs.readFileSync("check.bundle.mjs.gz")));
import { qualityIssues } from "./quality.bundle.mjs";
const code = fs.existsSync("film.jsx") ? fs.readFileSync("film.jsx", "utf8") : "";
if (!code.trim()) { console.log("FAILED: film.jsx is empty: write the film first."); process.exit(1); }
fs.writeFileSync("/tmp/in.json", JSON.stringify({ code, lines: JSON.parse(fs.readFileSync("lines.json", "utf8")), aspect: ${JSON.stringify(aspect)}, step: ${Number(step) || 0}, stats: true, look: ${JSON.stringify(look)} }));
const res = spawnSync(process.execPath, ["check.bundle.mjs", "/tmp/in.json"], { encoding: "utf8", maxBuffer: 256 << 20 });
let r; try { r = JSON.parse(res.stdout); } catch { console.log("FAILED: the check didn't finish: " + (res.stderr || "").slice(-500)); process.exit(1); }
if (!r.ok) { console.log("FAILED: " + r.error); process.exit(1); }
const issues = qualityIssues(r.quality, ${JSON.stringify({ portrait: aspect !== "16:9", ...gateOpts })});
if (issues.length) { console.log("QUALITY: the film works but is not good enough yet. Fix all of these, then run node check.mjs again:\\n- " + issues.join("\\n- ")); process.exit(1); }
console.log("OK: the film passed the check on " + r.frames + " frames (" + r.quality.shots + " shots).");
`;
    // inline files may be 1 MB each, 2 MB in all: the big check (React + our kit) goes gzipped (base64)
    return { "check.mjs": main, "check.bundle.mjs.gz": { content: zlib.gzipSync(check, { level: 9 }).toString("base64"), encoding: "base64" }, "quality.bundle.mjs": issues };
  } finally { fs.rmSync(entry, { force: true }); fs.rmSync(tmp, { recursive: true, force: true }); }
}

// Tier 1 allows 200k input tokens a minute for the agent: a 429 "Rate limit ... retry in Ns" waits and tries again (a spending-cap
// 429 doesn't: it fails at once so the film goes to OpenCode)
async function api(key, method, url, body) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { method, headers: { "x-goog-api-key": key, "Api-Revision": "2026-05-20", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    if (r.ok) return JSON.parse(t);
    const wait = r.status === 429 && /rate limit/i.test(t) && !/spend|cap/i.test(t) ? Number(t.match(/retry in (\d+(?:\.\d+)?)s/i)?.[1] || 30) : 0;
    if (!wait || attempt >= 12) throw new Error(`Antigravity ${r.status}: ${t.slice(0, 600)}`);
    await new Promise((res) => setTimeout(res, (wait + 3 + Math.random() * 10) * 1000));
  }
}

// one Antigravity film at a time per runner (the per-minute token limit is shared by the whole Gemini project)
let lane = Promise.resolve();
const oneAtATime = (fn) => { const run = lane.then(fn, fn); lane = run.catch(() => {}); return run; };

/** Starts an interaction in the background and waits for it (up to `ms`). */
async function interact(key, body, log, ms = 30 * 60e3) {
  let it = await api(key, "POST", API, { ...body, background: true });
  const t0 = Date.now();
  while (it.status === "in_progress" || it.status === "queued") {
    if (Date.now() - t0 > ms) { try { await api(key, "POST", `${API}/${it.id}:cancel`); } catch { /* best effort */ } throw new Error("Antigravity took more than 30 minutes"); }
    await new Promise((r) => setTimeout(r, 15000));
    it = await api(key, "GET", `${API}/${it.id}`);
  }
  log(`antigravity ${it.id}: ${it.status}, ${JSON.stringify(it.usage || {})}`);
  return it;
}

/** The text of the agent's final answer, whatever shape the outputs come in. */
function textOf(it) {
  if (typeof it.output_text === "string" && it.output_text) return it.output_text;
  const parts = [];
  const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk); if (o.type === "text" && typeof o.text === "string") parts.push(o.text); for (const [k, v] of Object.entries(o)) if (k !== "text") walk(v); };
  walk(it.outputs || it.output || it.steps);
  return parts.join("\n");
}

function filmOf(text) {
  const m = text.match(/<<<FILM\s*\n([\s\S]*?)\n?FILM>>>/) || text.match(/```(?:jsx|javascript|js)?\s*\n([\s\S]*?function Film[\s\S]*?)```/);
  return m ? m[1].trim() : (/function Film\s*\(/.test(text) ? text.trim() : "");
}

/** Usage in tokens (input / output incl. thinking / cached), summed over the rounds. */
function addUsage(acc, u = {}) {
  acc.input_tokens += Number(u.total_input_tokens ?? u.input_tokens ?? u.prompt_tokens ?? 0) || 0;
  acc.output_tokens += (Number(u.total_output_tokens ?? u.output_tokens ?? 0) || 0) + (Number(u.total_thought_tokens ?? u.thought_tokens ?? u.thoughts_tokens ?? 0) || 0);
  acc.cached_tokens += Number(u.total_cached_tokens ?? u.cached_tokens ?? 0) || 0;
  acc.total_tokens += Number(u.total_tokens ?? 0) || 0;
  acc.raw.push(u);
}

/** Usage as billed, for our cost tracking: cached input costs about a tenth of fresh input. */
export function billed(u) {
  return { input_tokens: Math.max(0, u.input_tokens - u.cached_tokens) + Math.round(u.cached_tokens * 0.1), output_tokens: u.output_tokens };
}

/** One film by the Antigravity agent. Same inputs as opencodeFilm (rules, data, lines, aspect) plus the Gemini key. */
export function antigravityFilm(args) { return oneAtATime(() => antigravityFilmNow(args)); }

async function antigravityFilmNow({ ROOT, rules, data, lines, aspect = "9:16", step = 0, geminiKey, log = () => {}, tries = 3, maxTokens = 3000000, gateOpts = {} }) {
  if (!geminiKey) throw new Error("Antigravity needs the Gemini key (Settings -> AI keys -> Gemini).");
  const { runCheck } = await import("./story.mjs");
  const look = data.look || "noir";
  const files = {
    "AGENTS.md": rules,
    "DIRECTING.md": fs.readFileSync(path.join(ROOT, "video/story/DIRECTING.md"), "utf8"),
    "task.json": JSON.stringify({ ...data, narration_lines: lines }, null, 2),
    "lines.json": JSON.stringify(lines),
    ...Object.fromEntries(referenceFilms(ROOT, aspect).map((e) => [`examples/${e.name}`, e.code])),
    ...sandboxCheck(ROOT, aspect, look, step, gateOpts),
  };
  const environment = { type: "remote", sources: Object.entries(files).map(([n, c]) => ({ type: "inline", target: `/workspace/film/${n}`, ...(typeof c === "string" ? { content: c } : c) })) };
  log(`antigravity: ${Object.keys(files).length} files, ${Math.round(environment.sources.reduce((a, x) => a + x.content.length, 0) / 1024)} KB`);
  const usage = { input_tokens: 0, output_tokens: 0, cached_tokens: 0, total_tokens: 0, raw: [] };
  let prev = null, envId = null, last = "", best = null;
  for (let t = 0; t < tries; t++) {
    const body = { agent: ANTIGRAVITY_AGENT, agent_config: { type: "antigravity", max_total_tokens: maxTokens },
      input: t === 0 ? TASK : `Your film.jsx is not good enough yet:\n${last}\nFix /workspace/film/film.jsx, run node check.mjs until OK, then answer with the whole film.jsx between <<<FILM and FILM>>>.`,
      environment: envId || environment, ...(prev ? { previous_interaction_id: prev } : {}) };
    const it = await interact(geminiKey, body, log);
    addUsage(usage, it.usage);
    prev = it.id; envId = it.environment_id || it.environment?.id || envId;
    const text = textOf(it), film = filmOf(text);
    if (!film) { last = `Your answer had no film between <<<FILM and FILM>>> (status ${it.status}).`; log(`antigravity: no film in the answer (${t + 1}): ${text.slice(0, 300)}`); continue; }
    const check = runCheck(ROOT, film, lines, aspect, step, { stats: true, samples: true, look });
    if (!check.ok) { last = `FAILED: ${check.error}`; log(`antigravity film failed the check (${t + 1}): ${String(check.error).slice(0, 200)}`); continue; }
    check.quality.eye = await filmEye(check.quality, aspect, look); delete check.quality.samples;
    const issues = qualityIssues(check.quality, { portrait: aspect !== "16:9", ...gateOpts });
    const { quality, ...basic } = check;
    const done = { film, check: basic, quality: { ...quality, per_shot: undefined }, issues, usage, billed: billed(usage), interaction: it.id };
    if (!issues.length) return done;
    if (!best || issues.length < best.issues.length) best = done;
    last = `QUALITY:\n- ${issues.join("\n- ")}`;
    log(`antigravity film below the bar (${t + 1}): ${issues.length} issues`);
  }
  if (best) return best;
  throw new Error(`Antigravity's film didn't pass: ${last.slice(0, 300)}`);
}

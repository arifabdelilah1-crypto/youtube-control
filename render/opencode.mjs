// OpenCode (https://opencode.ai, open source, MIT) as the Story film coder, with DeepSeek as its model.
// Instead of one answer that may not compile, OpenCode works like a developer in a small folder: it writes film.jsx, runs our check
// (node check.mjs: the same locked-down render/story_check.mjs), reads the error and fixes its code until the check passes.
// Needs the `opencode` command (npm i -g opencode-ai, done in the "Generate video" workflow) and DEEPSEEK_API_KEY.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const OPENCODE_MODEL = process.env.OPENCODE_MODEL || "deepseek-v4-pro";
// DeepSeek, declared here so OpenCode needs nothing else (an OpenAI-compatible API)
const CONFIG = (model) => ({
  $schema: "https://opencode.ai/config.json",
  model: `deepseek/${model}`,
  // it works alone in its folder: it may edit files and run commands there, never fetch the web
  permission: { edit: "allow", bash: "allow", webfetch: "deny", external_directory: "allow" },
  provider: {
    deepseek: {
      npm: "@ai-sdk/openai-compatible", name: "DeepSeek",
      options: { baseURL: "https://api.deepseek.com/v1", apiKey: "{env:DEEPSEEK_API_KEY}" },
      models: {
        "deepseek-chat": { name: "DeepSeek Chat", limit: { context: 128000, output: 8192 } },
        "deepseek-v4-pro": { name: "DeepSeek V4 Pro", limit: { context: 128000, output: 32000 } },
      },
    },
  },
});

const TASK = `You are a film director and animator making one short film in code. It must look as good as the films in examples/:
full sets, big expressive characters, motivated light, something moving in every shot, every action landing on its word.
Everything is in this folder:
- AGENTS.md: the rules of the film, the kit (components and helpers already in scope) and a small example.
- examples/: complete films by our best writer, each with its narration in the comments. READ AT LEAST TWO before you start:
  copy their craft (how a set is built, how many props and characters, light, air, camera, timing with cue()).
- task.json: the subject, canvas, language, look and THE NARRATION LINES (already written: never change them).
Do this, in order:
1. Write plan.md: for EVERY narration line, one shot (or two for a long line): shot size (wide / medium / close-up / insert), the set,
   the characters (pose, mood), THE ACTION and the exact cue word it lands on, the light, and what moves. Make it visual: a viewer with the
   sound off must follow the story. Vary shot sizes and camera angles; never two similar shots in a row. When a line states a fact or a
   mechanism (how something works, a number, a danger), give it an INSERT that explains it visually: a top-down view, a cut-away, a map,
   a diagram drawn with shapes (like a rip current seen from above, coins draining from a jar), not a symbol or a text card.
2. Write the film into film.jsx from the plan: exactly one top-level function Film({ f }) { ... } plus helpers, plain JavaScript with JSX,
   no imports or exports. Build each shot like the examples do: a set (Room / Outside / Stage or your own SVG scenery) filling the frame,
   props, characters big on the ground line, one light (Spot / Glow / Lamp...), and air (dust, rain...) or another moving thing.
   Keep it physically right: a character in water or behind a counter is cut at the waterline / counter, not standing on top of it.
3. Run: node check.mjs
4. It prints FAILED with the error (fix the code) or QUALITY with what is weak (a shot too empty, too long, without a character, not
   moving...): fix film.jsx and run it again. Repeat until it prints OK.
Edit only plan.md and film.jsx. Never edit check.mjs, task.json, lines.json or examples/. When the check prints OK, stop.`;

/**
 * What the film still lacks, from the check's quality report (story_check.mjs quality()), as short instructions; [] = good enough.
 * The bar comes from Claude's films (render/filmlab.mjs): a shot every 2.5-4 s, full frames, characters on screen, always something moving.
 */
export function qualityIssues(q, { atlas = false, long = false, portrait = true } = {}) {
  if (!q) return [];
  const out = [];
  const maxShot = long ? 7.5 : 6.5;
  const wantShots = Math.max(long ? 8 : 6, Math.round(q.seconds / (long ? 4.5 : 4)));
  const per = q.per_shot || [];
  if (q.shots < wantShots) out.push(`Only ${q.shots} shots for ${q.seconds} s of narration: make at least ${wantShots} (a new shot every 2.5-4 s, on its key word).`);
  let empty = 0;
  for (const [i, p] of per.entries()) {
    const at = `Shot ${i + 1} (at ${(p.f / 30).toFixed(1)} s)`;
    if (p.len > maxShot && i < per.length - 1) out.push(`${at} lasts ${p.len} s: split it into two shots (change the framing on a key word).`);
    if (p.shapes < 30 && ++empty > 1) out.push(`${at} is nearly empty (${p.shapes} shapes): build a full set (Room / Outside or your own scenery), props, light and air like the examples.`);
    if (!p.moving) out.push(`${at} doesn't move: add motion (a walk with keys(), a gesture, a push of the camera, dust or rain, a flickering light).`);
    if (!atlas && i > 0 && !p.figs && !per[i - 1].figs) out.push(`${at}: two shots in a row without a character: bring the characters back, they carry the story.`);
  }
  if (q.cues < Math.min(q.lines, 8)) out.push(`Only ${q.cues} actions are timed with cue(): time each shot and each key action to its word with cue("exact words").`);
  if (atlas) return out;
  if (q.shots_without_character > Math.max(2, Math.round(q.shots * 0.25))) out.push(`${q.shots_without_character} shots have no character: keep the hero on screen in most shots.`);
  if (q.closeups < (q.seconds > 25 ? 2 : 1)) out.push(`No real close-up (${q.closeups}): on the 2-3 strongest emotional beats, cut to a close-up of the face: zoom: [1.2, 1.32], focus on the character's head, the mood clearly visible.`);
  if (q.avg_props < 1.8 && q.avg_shapes < 90) out.push(`The sets are bare (${q.avg_props} props a shot on average; our films have 2-3): furnish every place (a lamp, a window, a table, a door, a car, shelves...) and DRAW the story's own objects yourself in SVG (a cage, a machine, a letter, a trophy, a ball...), as the examples do.`);
  if (q.symbols > 5) out.push(`${q.symbols} <Symbol> icons: symbols (stars, ticks, crosses, !) are a shortcut. Keep at most 3 and SHOW the thing itself (an object, an action, a face).`);
  if (q.bare_stage > 2) out.push(`${q.bare_stage} shots are an empty stage with a spotlight: use real places (Room, Outside, your own scenery) for most shots; a bare stage at most twice.`);
  if (q.fig_size && q.fig_size < (portrait ? 1.35 : 1.0)) out.push(`The characters are small (size s=${q.fig_size}): use s ${portrait ? "1.5-1.8" : "1.1-1.4"} for medium shots, bigger for close-ups.`);
  if (q.sets?.length === 1 && q.shots >= 8) out.push(`Every shot is in the same set: vary the places as the story moves (inside, outside, a close-up insert on an object).`);
  return out;
}

/** Claude's best films (video/story/examples/*.jsx, narration in their comments), for the OpenCode folder: the 9:16 ones first for a Short. */
export function referenceFilms(ROOT, aspect = "9:16") {
  const d = path.join(ROOT, "video/story/examples");
  if (!fs.existsSync(d)) return [];
  const all = fs.readdirSync(d).filter((n) => n.endsWith(".jsx")).sort();
  const mine = all.filter((n) => (aspect === "16:9") === n.includes("16x9"));
  return [...mine, ...all.filter((n) => !mine.includes(n))].slice(0, 4).map((name) => ({ name, code: fs.readFileSync(path.join(d, name), "utf8") }));
}

/** Runs a command with a time limit; resolves {code, out, err}. */
function run(cmd, args, opts, ms) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (d) => { out += d; if (out.length > 4e6) out = out.slice(-2e6); });
    p.stderr.on("data", (d) => { err += d; if (err.length > 1e6) err = err.slice(-5e5); });
    const timer = setTimeout(() => p.kill("SIGKILL"), ms);
    p.on("close", (code) => { clearTimeout(timer); resolve({ code, out, err }); });
    p.on("error", (e) => { clearTimeout(timer); resolve({ code: -1, out, err: String(e.message) }); });
  });
}

/** Token counts from OpenCode's JSON events (whatever shape they come in: any "tokens" object with input/output). */
function tokensOf(jsonl) {
  let input = 0, output = 0;
  for (const line of jsonl.split("\n")) {
    if (!line.includes("tokens")) continue;
    try {
      const walk = (o) => {
        if (!o || typeof o !== "object") return;
        if (o.tokens && typeof o.tokens === "object" && (o.tokens.input != null || o.tokens.output != null)) {
          input += Number(o.tokens.input) || 0; output += (Number(o.tokens.output) || 0) + (Number(o.tokens.reasoning) || 0);
          return;
        }
        for (const v of Object.values(o)) walk(v);
      };
      walk(JSON.parse(line));
    } catch { /* not a JSON line */ }
  }
  return { input_tokens: input, output_tokens: output };
}

/**
 * One film by OpenCode + DeepSeek. rules: the film rules + kit doc + example (what Claude got as its system prompt, without the answer format);
 * data: the task (object); lines: the narration; aspect; step: the check's frame step. Returns {film, check, usage}. Throws when no film passes.
 */
export async function opencodeFilm({ ROOT, rules, data, lines, aspect = "9:16", step = 0, dsKey, log = () => {}, model = OPENCODE_MODEL, tries = 3, examples = null, gate = true, gateOpts = {} }) {
  examples = examples || referenceFilms(ROOT, aspect);
  if (!dsKey) throw new Error("OpenCode needs DeepSeek: add DEEPSEEK_API_KEY in Supabase Edge Function secrets.");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opencode-film-"));
  const { runCheck } = await import("./story.mjs");
  fs.writeFileSync(path.join(dir, "opencode.json"), JSON.stringify(CONFIG(model), null, 2));
  // its own little project (OpenCode treats a folder outside a project as "external" and refuses to write there)
  spawnSync("git", ["init", "-q"], { cwd: dir });
  fs.writeFileSync(path.join(dir, "AGENTS.md"), rules);
  fs.writeFileSync(path.join(dir, "task.json"), JSON.stringify({ ...data, narration_lines: lines }, null, 2));
  fs.writeFileSync(path.join(dir, "lines.json"), JSON.stringify(lines));
  // our best films, for it to read and copy the craft from
  fs.mkdirSync(path.join(dir, "examples"));
  for (const e of examples) fs.writeFileSync(path.join(dir, "examples", e.name), e.code);
  fs.writeFileSync(path.join(dir, "check.mjs"), `// the film check (the same one the video job runs before rendering) and the quality bar
import fs from "node:fs";
import { runCheck } from ${JSON.stringify(path.join(ROOT, "render/story.mjs"))};
import { qualityIssues } from ${JSON.stringify(path.join(ROOT, "render/opencode.mjs"))};
const code = fs.existsSync("film.jsx") ? fs.readFileSync("film.jsx", "utf8") : "";
if (!code.trim()) { console.log("FAILED: film.jsx is empty: write the film first."); process.exit(1); }
const r = runCheck(${JSON.stringify(ROOT)}, code, JSON.parse(fs.readFileSync("lines.json", "utf8")), ${JSON.stringify(aspect)}, ${Number(step) || 0}, { stats: ${gate ? "true" : "false"} });
if (!r.ok) { console.log("FAILED: " + r.error); process.exit(1); }
const issues = qualityIssues(r.quality, ${JSON.stringify({ portrait: aspect !== "16:9", ...gateOpts })});
if (issues.length) { console.log("QUALITY: the film works but is not good enough yet. Fix all of these, then run node check.mjs again:\\n- " + issues.join("\\n- ")); process.exit(1); }
console.log("OK: the film passed the check on " + r.frames + " frames" + (r.quality ? " (" + r.quality.shots + " shots, " + r.quality.avg_shapes + " shapes a shot)" : "") + ".");
process.exit(0);
`);
  const usage = { input_tokens: 0, output_tokens: 0 };
  let last = "no film written";
  try {
    let best = null;  // a film that works but missed the quality bar: kept in case no try reaches it
    for (let t = 0; t < tries; t++) {
      const message = t === 0 ? TASK : `${TASK}\n\nnode check.mjs still doesn't print OK:\n${last}\nFix film.jsx and run node check.mjs until it prints OK.`;
      const res = await run("opencode", ["run", "--format", "json", "--dir", dir, "--model", `deepseek/${model}`, ...(t ? ["--continue"] : []), message],
        { cwd: dir, env: { ...process.env, DEEPSEEK_API_KEY: dsKey, OPENCODE_DISABLE_AUTOUPDATE: "1" } }, 20 * 60e3);
      const u = tokensOf(res.out);
      usage.input_tokens += u.input_tokens; usage.output_tokens += u.output_tokens;
      if (res.code !== 0) log(`opencode exited ${res.code}: ${res.err.slice(-400)}`);
      const film = fs.existsSync(path.join(dir, "film.jsx")) ? fs.readFileSync(path.join(dir, "film.jsx"), "utf8").trim() : "";
      if (!film) { last = `film.jsx was not written (${res.err.slice(-200) || "no output"})`; continue; }
      const check = runCheck(ROOT, film, lines, aspect, step, gate ? { stats: true } : {});
      if (!check.ok) { last = `FAILED: ${check.error}`; log(`opencode film failed the check (${t + 1}): ${String(check.error).slice(0, 200)}`); continue; }
      const issues = gate ? qualityIssues(check.quality, { portrait: aspect !== "16:9", ...gateOpts }) : [];
      const plan = fs.existsSync(path.join(dir, "plan.md")) ? fs.readFileSync(path.join(dir, "plan.md"), "utf8") : "";
      const { quality, ...basic } = check;
      const done = { film, check: basic, quality: quality ? { ...quality, per_shot: undefined } : null, issues, plan, usage };
      if (!issues.length) return done;
      if (!best || issues.length < best.issues.length) best = done;
      last = `QUALITY:\n- ${issues.join("\n- ")}`;
      log(`opencode film below the quality bar (${t + 1}): ${issues.length} issues: ${issues.slice(0, 3).join(" | ").slice(0, 300)}`);
    }
    if (best) { log(`kept the best film (${best.issues.length} quality issues left)`); return best; }
    throw new Error(`OpenCode's film didn't pass its check: ${String(last).slice(0, 300)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

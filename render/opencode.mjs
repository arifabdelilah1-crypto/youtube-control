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

const TASK = `You are a developer animating one short film in code. Everything you need is in this folder:
- AGENTS.md: the rules of the film, the kit (components and helpers already in scope) and an example film.
- task.json: the subject, canvas, language and THE NARRATION LINES (already written: never change them).
Do this:
1. Write the film into film.jsx: exactly one top-level function Film({ f }) { ... } plus helpers, plain JavaScript with JSX, no imports or exports.
2. Run: node check.mjs
3. If it prints FAILED, read the error, fix film.jsx and run it again. Repeat until it prints OK.
Edit only film.jsx. Never edit check.mjs, task.json or lines.json. When the check prints OK, stop.`;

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
export async function opencodeFilm({ ROOT, rules, data, lines, aspect = "9:16", step = 0, dsKey, log = () => {}, model = OPENCODE_MODEL, tries = 2 }) {
  if (!dsKey) throw new Error("OpenCode needs DeepSeek: add DEEPSEEK_API_KEY in Supabase Edge Function secrets.");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opencode-film-"));
  const { runCheck } = await import("./story.mjs");
  fs.writeFileSync(path.join(dir, "opencode.json"), JSON.stringify(CONFIG(model), null, 2));
  // its own little project (OpenCode treats a folder outside a project as "external" and refuses to write there)
  spawnSync("git", ["init", "-q"], { cwd: dir });
  fs.writeFileSync(path.join(dir, "AGENTS.md"), rules);
  fs.writeFileSync(path.join(dir, "task.json"), JSON.stringify({ ...data, narration_lines: lines }, null, 2));
  fs.writeFileSync(path.join(dir, "lines.json"), JSON.stringify(lines));
  fs.writeFileSync(path.join(dir, "check.mjs"), `// the film check: the same one the video job runs before rendering
import fs from "node:fs";
import { runCheck } from ${JSON.stringify(path.join(ROOT, "render/story.mjs"))};
const code = fs.existsSync("film.jsx") ? fs.readFileSync("film.jsx", "utf8") : "";
if (!code.trim()) { console.log("FAILED: film.jsx is empty: write the film first."); process.exit(1); }
const r = runCheck(${JSON.stringify(ROOT)}, code, JSON.parse(fs.readFileSync("lines.json", "utf8")), ${JSON.stringify(aspect)}, ${Number(step) || 0});
console.log(r.ok ? "OK: the film passed the check on " + r.frames + " frames." : "FAILED: " + r.error);
process.exit(r.ok ? 0 : 1);
`);
  const usage = { input_tokens: 0, output_tokens: 0 };
  let last = "no film written";
  try {
    for (let t = 0; t < tries; t++) {
      const message = t === 0 ? TASK : `${TASK}\n\nfilm.jsx still fails the check:\n${last}\nFix it (rewrite it shorter and simpler if needed) and run node check.mjs until it prints OK.`;
      const res = await run("opencode", ["run", "--format", "json", "--dir", dir, "--model", `deepseek/${model}`, ...(t ? ["--continue"] : []), message],
        { cwd: dir, env: { ...process.env, DEEPSEEK_API_KEY: dsKey, OPENCODE_DISABLE_AUTOUPDATE: "1" } }, 15 * 60e3);
      const u = tokensOf(res.out);
      usage.input_tokens += u.input_tokens; usage.output_tokens += u.output_tokens;
      if (res.code !== 0) log(`opencode exited ${res.code}: ${res.err.slice(-400)}`);
      const film = fs.existsSync(path.join(dir, "film.jsx")) ? fs.readFileSync(path.join(dir, "film.jsx"), "utf8").trim() : "";
      if (!film) { last = `film.jsx was not written (${res.err.slice(-200) || "no output"})`; continue; }
      const check = runCheck(ROOT, film, lines, aspect, step);
      if (check.ok) return { film, check, usage };
      last = check.error;
      log(`opencode film failed the check (${t + 1}): ${String(last).slice(0, 200)}`);
    }
    throw new Error(`OpenCode's film didn't pass its check: ${String(last).slice(0, 300)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

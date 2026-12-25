// $0 text AI for the free system: OpenCode's free models (opencode run, no key), tried in order until one answers.
// The free list changes often (they are launch promotions): FREE_MODELS can override it; models that fail are skipped for the rest
// of the run. Used by illustrated.mjs (dsJson / claude) and story.mjs when process.env.FREE_MODE === "1".
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// the ones that answered on the GitHub runner (free lab, Dec 2026), best first
export const FREE_MODELS = (process.env.FREE_MODELS || "opencode/deepseek-v4.1-flash-free,opencode/hy4-flash-free,opencode/mimo-v2.6-flash-free,opencode/iceman-free,opencode/nemotron-3.5-super-vl-free,opencode/nemotron-3.5-lightning-free,opencode/glm-5.3-flash-free,opencode/longcat-2.5-free")
  .split(",").map((s) => s.trim()).filter(Boolean);
export const isFree = () => process.env.FREE_MODE === "1";
const dead = new Set();

function run(args, cwd, ms) {
  return new Promise((resolve) => {
    const p = spawn("opencode", args, { cwd, env: { ...process.env, OPENCODE_DISABLE_AUTOUPDATE: "1" }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (d) => { out += d; });
    p.stderr.on("data", (d) => { err += d; });
    const t = setTimeout(() => p.kill("SIGKILL"), ms);
    p.on("close", (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

/** The text of the answer from `opencode run --format json` events (or plain output). */
function answerOf(out) {
  const parts = [];
  for (const line of out.split("\n")) {
    try { const e = JSON.parse(line); const t = e?.part?.text ?? e?.text; if ((e.type === "text" || e?.part?.type === "text") && typeof t === "string") parts.push(t); } catch { /* not an event */ }
  }
  return parts.length ? parts.join("") : out;
}

/** {text, model, usage}: one answer from the first free model that gives one. No tools: it only writes. */
export async function freeText({ system = "", user, log = () => {}, ms = 6 * 60e3, models = FREE_MODELS }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "freellm-"));
  try {
    spawnSync("git", ["init", "-q"], { cwd: dir });
    fs.writeFileSync(path.join(dir, "opencode.json"), JSON.stringify({ $schema: "https://opencode.ai/config.json",
      permission: { edit: "deny", bash: "deny", webfetch: "deny" } }));
    const message = `${system}\n\n---\n\n${user}\n\nAnswer directly with the result only. Do not use any tool, do not write files.`;
    let last = "no free model";
    for (const model of models) {
      if (dead.has(model)) continue;
      const res = await run(["run", "--format", "json", "--model", model, message], dir, ms);
      const text = answerOf(res.out).trim();
      if (res.code === 0 && text) return { text, model, usage: { input_tokens: 0, output_tokens: 0 } };
      last = `${model}: ${(res.err || res.out).slice(-300)}`;
      log(`free model failed, next one: ${last}`);
      dead.add(model);
    }
    throw new Error(`No free model answered (${last})`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** JSON from a free model: the first {...} in its answer; one retry (next model) when it isn't valid JSON. */
export async function freeJson({ system, user, log = () => {}, models = FREE_MODELS }) {
  let tried = 0, lastErr = null;
  for (const m of models) {
    if (dead.has(m)) continue;
    if (tried++ >= 3) break;
    try {
      const out = await freeText({ system, user, log, models: [m] });
      const s = out.text, a = s.indexOf("{"), b = s.lastIndexOf("}");
      if (a < 0 || b <= a) throw new Error("no JSON in the answer");
      return { data: JSON.parse(s.slice(a, b + 1)), model: out.model, usage: out.usage, text: out.text };
    } catch (e) { lastErr = e; log(`free JSON failed (${m}): ${String(e.message).slice(0, 200)}`); }
  }
  throw lastErr || new Error("No free model gave JSON");
}

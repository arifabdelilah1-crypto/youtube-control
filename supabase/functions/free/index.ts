// The free system's one server action (its dashboard is /free/): "make" starts the Free system workflow now
// (free/start.mjs plans topics with OpenCode's free models and starts the videos). Team members only.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GH_TOKEN = Deno.env.get("GITHUB_TOKEN") ?? "";
const GH_REPO = Deno.env.get("GITHUB_REPO") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f-]{36}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const userDb = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const [{ data: allowed }, { data: u }] = await Promise.all([userDb.rpc("am_i_allowed"), userDb.auth.getUser()]);
    if (!allowed || !u?.user) return json({ error: "not allowed" }, 403);
    if (body.action !== "make") return json({ error: "unknown action" }, 400);
    if (!GH_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(GH_REPO)) return json({ error: "GITHUB_TOKEN / GITHUB_REPO missing in Edge Function secrets" }, 503);
    const inputs = {
      channel_id: UUID.test(body.channel_id || "") ? body.channel_id : "",
      count: String(Math.max(0, Math.min(8, Math.round(Number(body.count) || 0)))),
      format: ["quiz", "story", "long"].includes(body.format) ? body.format : "",
    };
    const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/free.yml/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "youtube-free" },
      body: JSON.stringify({ ref: "main", inputs }),
    });
    if (!r.ok) return json({ error: `GitHub ${r.status}: ${(await r.text()).slice(0, 200)}` }, 502);
    return json({ ok: true, inputs });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});

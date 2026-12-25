// Video editor backend.
// POST {action:"build", project_id?, idea_id?, channel_id?, title, script, language, voice, voice_rate, aspect, settings, default_terms?}
//      -> splits the script into scenes (see script.ts: one line per scene, or TITLE/VO/FOOTAGE/CARD blocks),
//         finds footage per scene, starts the voice job. Returns {project_id}.
// POST {action:"voice", project_id, scene_ids?}   -> regenerate voice for some/all scenes
// POST {action:"search", q, kind?: "video"|"image"|"both", aspect?, page?} -> footage candidates (kind "video" or "image" wins over a prefix in q; with "both" or no kind, "image: …" in q decides)
//      kind "youtube": Creative Commons YouTube videos (search only, 101 quota units; only on a button press)
// POST {action:"music_search", mood? | q?, page?}  -> background music with a licence for monetized videos. Returns {results}
// POST {action:"render", project_id}               -> final render job. Returns {job_id}
// POST {action:"video_link", job_id, download?}    -> a link (1 hour) to a final video on the VDS (vds/media.php)
// POST {action:"thumbnail", project_id}            -> creates the thumbnail in the "Create thumbnail" workflow
// POST {action:"thumbnail_link", project_id}       -> a link (1 hour) to the thumbnail, to save it
// Secrets: GITHUB_TOKEN, GITHUB_REPO, PIXABAY_API_KEY, PEXELS_API_KEY, UNSPLASH_ACCESS_KEY, YOUTUBE_API_KEY, MEDIA_URL, MEDIA_SECRET
import { createClient } from "npm:@supabase/supabase-js@2";
import { type Footage, parseScript, parseTerm, searchTerm } from "./script.ts";
import { type Candidate, MUSIC_MOODS, searchMusic, searchStock, trackUnsplashDownloads, youtubeCC } from "./stock.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const GH_TOKEN = Deno.env.get("GITHUB_TOKEN") ?? "";
const GH_REPO = Deno.env.get("GITHUB_REPO") ?? "";
const KEYS = { pixabay: Deno.env.get("PIXABAY_API_KEY") ?? "", pexels: Deno.env.get("PEXELS_API_KEY") ?? "", unsplash: Deno.env.get("UNSPLASH_ACCESS_KEY") ?? "" };
const STOCK_READY = !!(KEYS.pixabay || KEYS.pexels || KEYS.unsplash);
const YT_KEY = Deno.env.get("YOUTUBE_API_KEY") ?? "";
const MEDIA_URL = Deno.env.get("MEDIA_URL") ?? "";
const MEDIA_SECRET = Deno.env.get("MEDIA_SECRET") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f-]{36}$/;
const VOICE = /^([a-z]{2,3}-[A-Z]{2}-[A-Za-z]+Neural(-(Male|Female))?|supertonic-[MF][1-5]|gemini-[A-Z][a-z]+-(Male|Female)|(kokoro|piper)-[A-Za-z0-9_-]+-(Male|Female))$/;

async function dispatch(workflow: string, inputs: Record<string, string>): Promise<string | null> {
  if (!GH_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(GH_REPO)) return "Rendering isn't set up yet: add GITHUB_TOKEN and GITHUB_REPO in Supabase Edge Function secrets.";
  const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "youtube-control" },
    body: JSON.stringify({ ref: "main", inputs }),
  });
  return r.ok ? null : `GitHub dispatch failed (${r.status}): ${(await r.text()).slice(0, 300)}`;
}

const STOP = new Set(("the a an and or but if then of to in on at for with from by is are was were be been it its this that these those he she they we you i his her their our your " +
  "what when where who why how not no yes so very just can will would could should do does did has have had one two now than more most into out up down over after before " +
  "every each all any some him them me my mine about like").split(" "));
function autoTerm(text: string, language: string): string | null {
  if (language !== "en") return null;  // stock sites search best in English; other languages rely on [terms] or defaults
  const words = text.toLowerCase().replace(/[^a-z\s'-]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
  return words.length ? words.slice(0, 3).join(" ") : null;
}

// ---------- stock footage ----------
const FOOTAGE = new Set(["video", "image", "both"]);
const searchCache = new Map<string, Promise<Candidate[]>>();
let budget = 80;  // max stock calls per request, stays under Pixabay's per-minute limit
function cachedSearch(term: string, footage: Footage, aspect: string): Promise<Candidate[]> {
  const { kind, q } = parseTerm(term, footage);
  const key = `${aspect}|${kind}|${q.toLowerCase()}`;
  if (!searchCache.has(key)) {
    const calls = kind === "both" ? 2 : 1;
    if (budget < calls) return Promise.resolve([]);
    budget -= calls;
    searchCache.set(key, searchStock(KEYS, q, kind, aspect));
  }
  return searchCache.get(key)!;
}

async function candidatesFor(terms: string[], footage: Footage, aspect: string, need: number): Promise<Candidate[]> {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const t of terms) {
    if (out.length >= 8) break;
    for (const c of await cachedSearch(t, footage, aspect)) {
      if (seen.has(`${c.source}-${c.id}`)) continue;
      seen.add(`${c.source}-${c.id}`); out.push(c);
      if (out.length >= 8) break;
    }
  }
  // videos too short for the line go last; photos stretch to any length; otherwise keep the script's term order
  const short = (c: Candidate) => Number(c.type === "video" && (c.duration ?? 0) < need);
  return out.sort((a, b) => short(a) - short(b));
}

// ---------- final videos on the VDS ----------
async function mediaLink(base: string, secret: string, objectPath: string, seconds: number, name = ""): Promise<string> {
  const e = Math.floor(Date.now() / 1000) + seconds;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`GET\n${objectPath}\n${e}`));
  const s = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const params = new URLSearchParams({ p: objectPath, e: String(e), s });
  if (name) params.set("dl", name);
  return `${base}?${params}`;
}

// ---------- handlers ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  searchCache.clear(); budget = 80;
  try {
    const db = createClient(URL_, SERVICE);
    const userDb = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    // the "Generate video" job signs in with the cron secret, a person with their account
    const cron = req.headers.get("x-cron-secret");
    const isService = !!cron && cron === (await db.rpc("get_cron_secret")).data;
    if (!isService && !(await userDb.rpc("am_i_allowed")).data) return json({ error: "not allowed" }, 403);
    const user = isService ? null : (await userDb.auth.getUser()).data.user;
    const body = await req.json();

    if (body.action === "video_link") {
      if (!UUID.test(body.job_id || "")) return json({ error: "job_id required" }, 400);
      const { data: job } = await db.from("render_jobs").select("output_path,params").eq("id", body.job_id).maybeSingle();
      if (!String(job?.output_path || "").startsWith("vds:")) return json({ error: "video not found" }, 404);
      if (!MEDIA_URL || !MEDIA_SECRET) return json({ error: "The video store isn't set up: add MEDIA_URL and MEDIA_SECRET in Supabase Edge Function secrets." }, 503);
      const name = body.download ? String(job.params?.title || "video").replace(/[^\w-]+/g, "_").slice(0, 60) : "";
      return json({ url: await mediaLink(MEDIA_URL, MEDIA_SECRET, job.output_path.slice(4), 3600, name) });
    }

    if (body.action === "music_search") {
      const terms = Object.hasOwn(MUSIC_MOODS, String(body.mood)) ? MUSIC_MOODS[body.mood] : [String(body.q || "").trim()].filter(Boolean);
      if (!terms.length) return json({ error: "Pick a mood or type a word." }, 400);
      return json({ results: await searchMusic(terms, Math.min(Math.max(Number(body.page) || 1, 1), 10)) });
    }

    if (body.action === "search" && body.kind === "youtube") {
      const q = parseTerm(String(body.q || ""), "video").q;
      const results = await youtubeCC(YT_KEY, q);
      await db.rpc("add_quota", { p_api: "youtube_data", p_bucket: "studio_cc", p_niche_key: "all", p_units: 101 });
      return json({ results, configured: !!YT_KEY });
    }

    if (body.action === "search") {
      const { kind, q } = FOOTAGE.has(body.kind) ? searchTerm(String(body.q || ""), body.kind) : parseTerm(String(body.q || ""), "video");
      const results = await searchStock(KEYS, q, kind, String(body.aspect || "9:16"), Math.min(Math.max(Number(body.page) || 1, 1), 10));
      return json({ results, configured: STOCK_READY });
    }

    if (body.action === "build") {
      const script = String(body.script || "");
      const parsed = parseScript(script);
      if (!parsed.length) return json({ error: "Write the voice-over first: one line per scene." }, 400);
      const aspect = ["9:16", "16:9", "1:1"].includes(body.aspect) ? body.aspect : "9:16";
      const language = /^[a-z]{2}$/.test(body.language) ? body.language : "en";
      const voice = VOICE.test(body.voice) ? body.voice : "en-US-AndrewNeural-Male";
      const rate = Math.min(Math.max(Number(body.voice_rate) || 1.1, 0.5), 2);
      const fields = {
        title: String(body.title || "Untitled video").slice(0, 200), language, voice, voice_rate: rate, aspect,
        settings: body.settings && typeof body.settings === "object" ? body.settings : {},
        idea_id: UUID.test(body.idea_id || "") ? body.idea_id : null,
        channel_id: UUID.test(body.channel_id || "") ? body.channel_id : null,
        status: "preparing", error: null,
      };
      let projectId = UUID.test(body.project_id || "") ? body.project_id : null;
      let old: any[] = [];
      let oldProject: any = null;
      if (projectId) {
        const { data } = await db.from("video_projects").select("*").eq("id", projectId).single();
        oldProject = data;
        if (!data) projectId = null;
      }
      if (projectId) {
        old = (await db.from("project_scenes").select("*").eq("project_id", projectId)).data || [];
        const { error } = await db.from("video_projects").update(fields).eq("id", projectId);
        if (error) throw error;
      } else {
        const { data, error } = await db.from("video_projects").insert({ ...fields, owner_id: user?.id ?? null }).select().single();
        if (error) throw error;
        projectId = data.id;
      }

      // keep voice + clip of lines that did not change (same voice settings)
      const fxOf = (settings: any) => ["pitch", "bass", "bright", "echo"].map((k) => Number(settings?.voice_fx?.[k]) || 0).join();
      const sameVoice = oldProject && oldProject.voice === voice && Number(oldProject.voice_rate) === rate && fxOf(oldProject.settings) === fxOf(fields.settings);
      const byText = new Map(old.map((s) => [s.text, s]));
      const defaults: string[] = (Array.isArray(body.default_terms) ? body.default_terms : []).map(String).filter(Boolean).slice(0, 8);
      // 5 scenes at a time so long scripts don't fire 100+ searches at once
      const limit = <T,>(items: T[], n: number, fn: (x: T, i: number) => Promise<any>) => {
        const out: Promise<any>[] = [];
        const queue = items.map((x, i) => () => fn(x, i));
        const workers = Array.from({ length: n }, async () => { while (queue.length) { const job = queue.shift()!; out.push(job()); await out[out.length - 1]; } });
        return Promise.all(workers).then(() => Promise.all(out));
      };
      const rows = await limit(parsed, 5, async (p, idx) => {
        const prev = byText.get(p.text);
        const terms = p.terms.length ? p.terms : (prev?.terms?.length ? prev.terms : [autoTerm(p.text, language)].filter(Boolean) as string[]);
        const searchTerms = [...terms, ...defaults.slice(idx % Math.max(defaults.length, 1)), ...defaults].filter(Boolean);
        const need = p.text.split(/\s+/).length / 2.6;
        // fields the script doesn't mention keep what was set in the editor
        const footage: Footage = p.footage ?? (FOOTAGE.has(prev?.footage) ? prev.footage : "video");
        const title = p.title !== undefined ? p.title : prev?.title ?? null;
        const card = p.card !== undefined ? p.card : prev?.card ?? null;
        const emoji = p.emoji !== undefined ? p.emoji : prev?.emoji ?? null;
        const keepClip = prev?.clip && (!p.terms.length || JSON.stringify(p.terms) === JSON.stringify(prev.terms)) && footage === prev.footage;
        const candidates = keepClip ? (prev.candidates || []) : await candidatesFor([...new Set(searchTerms)], footage, aspect, need);
        const clip = keepClip ? prev.clip : null;  // picked below so scenes don't repeat the same clip
        const keepVoice = sameVoice && prev?.voice_path && prev.voice_text === p.text;
        return {
          project_id: projectId, idx, text: p.text, terms, title, footage, card, emoji, clip, candidates, sounds: prev?.sounds || [],
          voice_path: keepVoice ? prev.voice_path : null, voice_text: keepVoice ? prev.voice_text : null,
          voice_duration: keepVoice ? prev.voice_duration : null, words: keepVoice ? prev.words : null,
        };
      });
      rows.sort((a: any, b: any) => a.idx - b.idx);
      const used = new Set(rows.filter((r: any) => r.clip?.id).map((r: any) => `${r.clip.source}-${r.clip.id}`));
      for (const r of rows as any[]) {
        if (r.clip) continue;
        const pick = r.candidates.find((c: Candidate) => !used.has(`${c.source}-${c.id}`)) || r.candidates[0];
        r.clip = pick ? { ...pick, trim: 0 } : { type: "card" };
        if (pick) used.add(`${pick.source}-${pick.id}`);
      }
      await db.from("project_scenes").delete().eq("project_id", projectId);
      const { data: inserted, error: insErr } = await db.from("project_scenes").insert(rows).select("id,voice_path");
      if (insErr) throw insErr;
      const needVoice = (inserted || []).filter((s) => !s.voice_path).map((s) => s.id);
      if (!needVoice.length) {
        await db.from("video_projects").update({ status: "ready" }).eq("id", projectId);
        return json({ project_id: projectId, status: "ready", footage: STOCK_READY });
      }
      const err = await dispatch("prepare.yml", { project_id: projectId!, scene_ids: needVoice.length === rows.length ? "" : needVoice.join(",") });
      if (err) await db.from("video_projects").update({ status: "failed", error: err }).eq("id", projectId);
      return json({ project_id: projectId, status: err ? "failed" : "preparing", error: err, footage: STOCK_READY });
    }

    if (body.action === "voice") {
      if (!UUID.test(body.project_id || "")) return json({ error: "project_id required" }, 400);
      const ids: string[] = (Array.isArray(body.scene_ids) ? body.scene_ids : []).filter((s: string) => UUID.test(s)).slice(0, 120);
      await db.from("video_projects").update({ status: "preparing", error: null }).eq("id", body.project_id);
      const err = await dispatch("prepare.yml", { project_id: body.project_id, scene_ids: ids.join(",") });
      if (err) await db.from("video_projects").update({ status: "failed", error: err }).eq("id", body.project_id);
      return json({ status: err ? "failed" : "preparing", error: err }, err ? 503 : 200);
    }

    if (body.action === "thumbnail") {
      if (!UUID.test(body.project_id || "")) return json({ error: "project_id required" }, 400);
      const { data: project } = await db.from("video_projects").select("settings").eq("id", body.project_id).maybeSingle();
      if (!project) return json({ error: "project not found" }, 404);
      await trackUnsplashDownloads(KEYS.unsplash, [project.settings?.thumbnail?.image]);
      const err = await dispatch("thumbnail.yml", { project_id: body.project_id });
      return json({ error: err }, err ? 503 : 200);
    }

    if (body.action === "thumbnail_link") {
      if (!UUID.test(body.project_id || "")) return json({ error: "project_id required" }, 400);
      const { data: project } = await db.from("video_projects").select("settings").eq("id", body.project_id).maybeSingle();
      const file = String(project?.settings?.thumbnail?.file?.path || "");
      if (!file.startsWith("vds:")) return json({ error: "No thumbnail yet." }, 404);
      if (!MEDIA_URL || !MEDIA_SECRET) return json({ error: "The video store isn't set up: add MEDIA_URL and MEDIA_SECRET in Supabase Edge Function secrets." }, 503);
      return json({ url: await mediaLink(MEDIA_URL, MEDIA_SECRET, file.slice(4), 3600, "thumbnail") });
    }

    if (body.action === "render") {
      if (!UUID.test(body.project_id || "")) return json({ error: "project_id required" }, 400);
      const { data: project } = await db.from("video_projects").select("*").eq("id", body.project_id).single();
      if (!project) return json({ error: "project not found" }, 404);
      const { data: scenes } = await db.from("project_scenes").select("id,text,voice_path,voice_text,clip").eq("project_id", body.project_id);
      const stale = (scenes || []).filter((s) => !s.voice_path || s.voice_text !== s.text).length;
      if (!scenes?.length || stale) return json({ error: stale ? `${stale} scene(s) need their voice updated first.` : "No scenes." }, 400);
      await trackUnsplashDownloads(KEYS.unsplash, [...scenes.map((s) => s.clip), project.settings?.thumbnail?.image]);
      const { data: job, error } = await db.from("render_jobs").insert({
        project_id: project.id, idea_id: project.idea_id, channel_id: project.channel_id,
        params: { engine: "editor", project_id: project.id, title: project.title, aspect: project.aspect },
      }).select().single();
      if (error) throw error;
      const err = await dispatch("video.yml", { job_id: job.id });
      await db.from("render_jobs").update(err ? { status: "failed", error: err } : { status: "dispatched" }).eq("id", job.id);
      return json({ job_id: job.id, status: err ? "failed" : "dispatched", error: err }, err ? 503 : 200);
    }

    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});

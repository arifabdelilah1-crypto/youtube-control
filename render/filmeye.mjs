// The film eye: looks at a Story film the way a viewer does, a frame every half second, drawn small (resvg), and measures how often
// the main picture really changes. Directing rule (after the open-source "stickman-video-director" skill by kaomei, MIT): the picture
// must change within the first 3 seconds (the hook) and never stay the same for long, or viewers scroll away.
// A cut, a big move, a prop or character appearing, a transformation = an event; a subtitle, grain or a tiny wobble is not.
import { THEMES } from "../video/story/kit.js";

let Resvg = null;
async function resvg() {
  if (Resvg === null) { try { ({ Resvg } = await import("@resvg/resvg-js")); } catch { Resvg = false; } }
  return Resvg;
}

/** Grey pixels of one frame, 72 px wide. */
function pixels(R, svg, W, H, bg) {
  const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${bg}"/>${inner}</svg>`;
  const img = new R(doc, { fitTo: { mode: "width", value: 72 }, font: { loadSystemFonts: false } }).render();
  const { pixels: px, width, height } = img;
  const g = new Float32Array(width * height);
  for (let i = 0; i < g.length; i++) g[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) * (px[i * 4 + 3] / 255);
  return g;
}

/**
 * quality: the check's report with samples (runCheck(..., {stats: true, samples: true})). Returns {events, max_dwell, max_dwell_at,
 * first_change, seconds} in seconds, or null without resvg.
 */
export async function filmEye(quality, aspect = "9:16", look = "noir") {
  const R = await resvg();
  if (!R || !quality?.samples?.length) return null;
  const [W, H] = aspect === "16:9" ? [1920, 1080] : [1080, 1920];
  const bg = (THEMES[look] || THEMES.noir).bg || "#000";
  const frames = quality.samples.map((s) => ({ f: s.f, g: pixels(R, s.svg, W, H, bg) }));
  const cut = new Set((quality.starts || []).map((a) => Math.round(a)));
  const events = [0];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1].g, b = frames[i].g;
    let changed = 0;
    for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - b[k]) > 28) changed++;
    const share = changed / a.length;
    const cutHere = [...cut].some((c) => c > frames[i - 1].f && c <= frames[i].f);
    if (share > 0.06 || cutHere) events.push(frames[i].f);
  }
  const total = Math.round((quality.seconds || 0) * 30) || frames[frames.length - 1].f + 15;
  events.push(total);
  let dwell = 0, at = 0;
  for (let i = 1; i < events.length; i++) if (events[i] - events[i - 1] > dwell) { dwell = events[i] - events[i - 1]; at = events[i - 1]; }
  const first = events.find((f) => f > 0 && f < total) ?? total;
  return { events: events.length - 2, max_dwell: +(dwell / 30).toFixed(1), max_dwell_at: +(at / 30).toFixed(1), first_change: +(first / 30).toFixed(1), seconds: +(total / 30).toFixed(1) };
}

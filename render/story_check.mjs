// Checks a Story stick film before it is rendered: it compiles, defines Film, and draws every 6th frame in each look
// without throwing and without NaN in the drawing. The film is AI-written code, so this runs in its own Node process with
// no environment (no keys) and the permission model on: it can only read the kit and React (see runCheck in render/story.mjs).
// usage: node story_check.mjs <input.json>   input: {code, lines: [text], aspect: "9:16" | "16:9"}
// prints: {"ok": true, "frames": n} or {"ok": false, "error": "..."}
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as KIT from "../video/story/kit.js";
import { Shots, THEMES, ThemeContext } from "../video/story/kit.js";
import { compileFilm } from "../video/story/compile.js";

const FPS = 30;
/**
 * The quality report (input.stats): what a viewer would see, measured on the drawing. Shots and their length, how full each shot is
 * (shapes drawn), characters on screen, whether something moves, how many actions are timed to words. With input.svg, also the
 * middle frame of each shot as SVG (the film lab turns them into a contact sheet).
 */
function quality(input, W, H, TOTAL, words, scenes) {
  const T = THEMES[input.look] || THEMES.noir;
  // the kit's components, wrapped to note what each frame draws (sets, props, characters and their size)
  let seen = [];
  const SETS = ["Room", "Outside", "Stage", "MapView"];
  const kit = Object.fromEntries(Object.entries(KIT).map(([n, v]) => [n, typeof v === "function" && /^[A-Z]/.test(n) && n !== "Shots" && n !== "ThemeContext"
    ? Object.assign((props) => { seen.push([n, Number(props?.s) || 1]); return v(props); }, v) : v]));
  const Film = compileFilm(input.code, { T, W, H, FPS, TOTAL, words, scenes, kit });
  const look = (f) => { seen = []; const html = draw(f); return { html, used: seen }; };
  const draw = (f) => renderToStaticMarkup(React.createElement(ThemeContext.Provider, { value: T }, React.createElement("svg", null, React.createElement(Film, { f }))));
  draw(0);
  const shots = (Shots.last || []).map((s) => Math.max(0, Math.min(TOTAL, s.at)));
  const zoomAt = new Map((Shots.last || []).map((s) => [Math.round(Math.max(0, Math.min(TOTAL, s.at))), Number(s.zoom?.[0]) || 1]));
  const starts = [...new Set(shots.map((a) => Math.round(a)))].sort((a, b) => a - b);
  const spans = starts.map((a, i) => [a, i + 1 < starts.length ? starts[i + 1] : TOTAL]).filter(([a, b]) => b - a > 3);
  const per = spans.map(([a, b]) => {
    const f = Math.round((a + b) / 2), { html, used } = look(f);
    const names = used.map(([n]) => n);
    const set = SETS.find((n) => names.includes(n)) || "own";
    const props = new Set(names.filter((n) => !SETS.includes(n) && !["Figure", "Country", "Spot", "Glow", "Air", "Speed", "Impact"].includes(n))).size;
    const figS = Math.max(0, ...used.filter(([n]) => n === "Figure").map(([, s]) => s));
    const shapes = (html.match(/<(path|rect|circle|ellipse|polygon|polyline|line|text)\b/g) || []).length;
    const figs = (html.match(/data-fig="1"/g) || []).length;
    const moving = draw(Math.min(TOTAL - 1, f + 4)) !== html;
    return { f, zoom: zoomAt.get(a) || 1, len: +((b - a) / FPS).toFixed(1), shapes, figs, moving, set, props, figS: +figS.toFixed(2), light: names.some((n) => ["Spot", "Glow", "Lamp", "Lantern"].includes(n)), air: names.includes("Air"), ...(input.svg ? { svg: html } : {}) };
  });
  const cues = (input.code.match(/\bcue(End)?\s*\(/g) || []).length;
  // input.samples: a frame every half second (SVG), for the film eye (render/filmeye.mjs) to measure how often the picture really changes
  const samples = input.samples ? Array.from({ length: Math.ceil(TOTAL / 15) }, (_, k) => ({ f: k * 15, svg: draw(k * 15) })) : null;
  const lens = per.map((p) => p.len);
  return { quality: {
    ...(samples ? { samples, starts } : {}),
    shots: per.length, lines: (input.lines || []).length, seconds: +(TOTAL / FPS).toFixed(1),
    longest_shot: lens.length ? Math.max(...lens) : 0, avg_shot: lens.length ? +(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1) : 0,
    min_shapes: per.length ? Math.min(...per.map((p) => p.shapes)) : 0, avg_shapes: per.length ? Math.round(per.reduce((a, p) => a + p.shapes, 0) / per.length) : 0,
    shots_without_character: per.filter((p) => !p.figs).length, bare_stage: per.filter((p) => p.set === "Stage" && p.props < 2).length,
    sets: [...new Set(per.map((p) => p.set))], closeups: per.filter((p) => p.zoom >= 1.15).length, symbols: (input.code.match(/<Symbol\b/g) || []).length, avg_props: per.length ? +(per.reduce((a, p) => a + p.props, 0) / per.length).toFixed(1) : 0,
    fig_size: (() => { const v = per.map((p) => p.figS).filter(Boolean).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : 0; })(), still_shots: per.filter((p) => !p.moving).length, cues,
    code_chars: input.code.length, per_shot: per } };
}

const out = (o) => { fs.writeSync(1, JSON.stringify(o)); process.exit(0); };  // writeSync: a big report must not be cut by exit

try {
  const input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const [W, H] = input.aspect === "16:9" ? [1920, 1080] : [1080, 1920];
  // the voice isn't made yet: words timed at ~2.6 words a second, scenes one after the other
  const scenes = [], words = [];
  let from = 0;
  for (const line of input.lines || []) {
    const ws = String(line).split(/\s+/).filter(Boolean);
    const dur = Math.max(30, Math.round((ws.length / 2.6 + 0.3) * FPS));
    ws.forEach((w, i) => words.push({ w, f: from + Math.round((i / ws.length) * dur), e: from + Math.round(((i + 1) / ws.length) * dur) }));
    scenes.push({ from, dur });
    from += dur;
  }
  const TOTAL = from + 20;
  let frames = 0;
  for (const look of Object.keys(THEMES)) {
    const T = THEMES[look];
    const Film = compileFilm(input.code, { T, W, H, FPS, TOTAL, words, scenes });
    const step = Number(input.step) > 0 ? (look === "noir" ? Number(input.step) : Number(input.step) * 5) : look === "noir" ? 6 : 30;
    for (let f = 0; f < TOTAL; f += step) {
      let html;
      try {
        html = renderToStaticMarkup(React.createElement(ThemeContext.Provider, { value: T }, React.createElement("svg", null, React.createElement(Film, { f }))));
      } catch (e) {
        out({ ok: false, error: `Frame ${f} (${look} look) throws: ${String(e?.message || e).slice(0, 500)}` });
      }
      const bad = html.match(/="[^"]*(NaN|undefined|Infinity)[^"]*"/);
      if (bad) out({ ok: false, error: `Frame ${f} (${look} look) draws an invalid value: ${bad[0].slice(0, 200)}. Some number is NaN or undefined.` });
      if (html.length < 200) out({ ok: false, error: `Frame ${f} (${look} look) draws almost nothing.` });
      frames++;
    }
  }
  out({ ok: true, frames, seconds: Math.round(TOTAL / FPS), ...(input.stats ? quality(input, W, H, TOTAL, words, scenes) : {}) });
} catch (e) {
  out({ ok: false, error: String(e?.message || e).slice(0, 800) });
}

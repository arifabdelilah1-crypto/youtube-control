// Animated emoji (Noto Animated Emoji by Google, CC BY 4.0), played with @remotion/lottie from web/lottie/<name>.json.
// The videos that show one get a credit line in their description (layout.js creditsText).
import React from "react";
import { Lottie } from "@remotion/lottie";
import { continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { EMOJI_NAMES } from "./emoji-names.js";

const KNOWN = new Set(EMOJI_NAMES);
const cache = new Map();
let defaultBase = null;
/** Where web/ is served (the editor preview); the renderer uses its own static files. */
export const setEmojiBase = (base) => { defaultBase = base || null; };
export const hasEmoji = (name) => KNOWN.has(String(name || ""));
const urlOf = (name, base) => { const b = base || defaultBase; return b ? new URL(`lottie/${name}.json`, b).href : staticFile(`lottie/${name}.json`); };

/** The animation's JSON, loaded once (the render waits for it). */
function useAnimation(name, base) {
  const key = `${base || ""}|${name}`;
  const [data, setData] = React.useState(() => cache.get(key) || null);
  const [handle] = React.useState(() => (hasEmoji(name) && !cache.has(key) ? delayRender(`emoji ${name}`) : null));
  React.useEffect(() => {
    if (handle === null) return;
    fetch(urlOf(name, base)).then((r) => r.json()).then((j) => { cache.set(key, j); setData(j); })
      .catch((e) => console.warn("emoji failed", name, e)).finally(() => continueRender(handle));
  }, [handle, key, name, base]);
  return data;
}

/** One animated emoji, looping, size × size px. Unknown names draw nothing. */
export function AnimatedEmoji({ name, size = 240, assetBase = null, style = null }) {
  const data = useAnimation(name, assetBase);
  if (!hasEmoji(name) || !data) return null;
  return <div style={{ width: size, height: size, ...style }}><Lottie animationData={data} loop style={{ width: size, height: size }} /></div>;
}

/** An emoji that pops in (spring-like overshoot) and fades out near the end of its time. */
export function PopEmoji({ name, size = 240, dur = 90, assetBase = null, style = null }) {
  const f = useCurrentFrame();
  const t = Math.min(1, f / 9);
  const s = t < 1 ? 1.15 * (1 - Math.pow(1 - t, 3)) - 0.15 * t * t : 1;
  const o = interpolate(f, [dur - 8, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AnimatedEmoji name={name} size={size} assetBase={assetBase} style={{ transform: `scale(${Math.max(0, s)})`, opacity: o, ...style }} />;
}

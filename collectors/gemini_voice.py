"""Voice-over with Google Gemini TTS (voices like "gemini-Orus-Male"): far more natural than Edge TTS, above all in Arabic.

The key is the one saved in the dashboard (Settings -> AI keys -> Gemini), read with the service role (ai_key_for).
Gemini 3.1 Flash TTS first; when its quota is used up (429) or it fails, Gemini 2.5 Flash TTS. Gemini gives no word timings,
so faster-whisper listens to the result and the script's own words are timed from it (supertonic_voice.word_timings).
"""
from __future__ import annotations

import base64
import json
import re
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from common import SUPABASE_KEY, SUPABASE_URL, log
from supertonic_voice import TRIM, word_timings

VOICE_RE = re.compile(r"^gemini-([A-Z][a-z]+)(-(Male|Female))?$")
MODELS = ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"]
LANGS = {"ar": "Modern Standard Arabic (فصحى), with correct, clear pronunciation", "en": "English", "fr": "French", "es": "Spanish",
         "de": "German", "it": "Italian", "pt": "Portuguese", "nl": "Dutch"}
# how it reads (the network's voice style): the instruction before the text, never read aloud
STYLES = {
    "natural": "like a warm, gripping storyteller on a YouTube channel: natural rhythm, real emotion, short dramatic pauses at the commas and full stops, never robotic",
    "dark": "like a calm, low, suspenseful narrator of a mystery story: slow, tense, short pauses before the reveals",
    "deep": "like a deep, confident documentary narrator: steady, clear and serious",
    "horror": "like a slow, chilling horror narrator: whispered tension, long pauses, dread in every line",
    "energetic": "like an energetic, excited YouTube Shorts narrator: fast, punchy, smiling",
}
_key: str | None = None
_dead: set[str] = set()  # models whose quota ran out in this job: skipped for the next lines


def is_gemini(voice: str | None) -> bool:
    return bool(VOICE_RE.match(voice or ""))


def _api_key() -> str:
    global _key
    if _key is None:
        req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/rpc/ai_key_for", data=json.dumps({"p_provider": "gemini"}).encode(),
                                     headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}", "Content-Type": "application/json"})
        _key = json.loads(urllib.request.urlopen(req, timeout=30).read()) or ""
    if not _key:
        raise RuntimeError("Gemini voices need the Gemini key: add it in Settings -> AI keys.")
    return _key


def _pcm(text: str, voice: str, lang: str, style: str) -> tuple[bytes, str]:
    """Raw 24 kHz mono 16-bit audio and the model that made it."""
    prompt = f"Read the following text aloud in {LANGS.get(lang, lang)}, {STYLES.get(style, STYLES['natural'])}. Read only the text, exactly as written:\n\n{text}"
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    last = None
    if all(m in _dead for m in MODELS):
        raise RuntimeError("Gemini voice failed: the Gemini key's quota is used up (turn on billing for it in Google AI Studio)")
    for model in [m for m in MODELS if m not in _dead]:
        for attempt in range(7):
            req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                                         data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": _api_key()})
            try:
                data = json.loads(urllib.request.urlopen(req, timeout=180).read())
                part = data["candidates"][0]["content"]["parts"][0]["inlineData"]
                return base64.b64decode(part["data"]), model
            except urllib.error.HTTPError as e:
                msg = e.read().decode(errors="replace")[:2000]
                last = f"{model} {e.code}: {msg[:300]}"
                # the day's quota is gone: this model is done for the job; a per-minute limit only means waiting a little
                if e.code == 429 and re.search(r"PerDay|per day", msg):
                    q = re.search(r'"quotaId":\s*"([^"]+)"[\s\S]{0,200}?"quotaValue":\s*"(\d+)"', msg)
                    _dead.add(model); log(f"{model}: daily quota used up ({q.group(1)} = {q.group(2)} a day)" if q else f"{model}: daily quota used up"); break
                if e.code in (429, 500, 503) and attempt < 6:
                    wait = re.search(r'"retryDelay":\s*"(\d+)', msg)
                    time.sleep(min(70, int(wait.group(1)) + 2) if wait else 10 * (attempt + 1)); continue
                break
            except Exception as e:  # noqa: BLE001 — a dropped connection or an answer without audio: try again
                last = f"{model}: {e}"
                if attempt < 3:
                    time.sleep(4 * (attempt + 1)); continue
                break
    raise RuntimeError(f"Gemini voice failed: {last}")


def speak(text: str, voice: str, rate, lang: str, style: str = "natural") -> tuple[bytes, list[dict], float]:
    """Returns (mp3 bytes, [{w, s, e}] in seconds, duration in seconds)."""
    name = VOICE_RE.match(voice).group(1)
    pcm, model = _pcm(text, name, lang, style)
    speed = max(0.7, min(1.6, float(rate or 1)))
    with tempfile.TemporaryDirectory() as folder:
        raw, mp3 = Path(folder) / "voice.pcm", Path(folder) / "voice.mp3"
        raw.write_bytes(pcm)
        af = TRIM + (f",atempo={speed:.3f}" if abs(speed - 1) > 0.01 else "")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(raw), "-af", af, "-b:a", "128k", str(mp3)], check=True)
        duration = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)]))
        log(f"    {name} ({model}) {duration:.1f}s")
        return mp3.read_bytes(), word_timings(text, mp3, lang, duration), round(duration, 3)


def speak_many(texts: list[str], voice: str, rate, lang: str, style: str = "natural") -> list[tuple[bytes, list[dict], float]]:
    """All the scenes of a video in as few requests as possible (Gemini's preview voices allow few requests a day):
    consecutive scenes are read together (up to ~180 words, one request for a Short), then faster-whisper times the words and
    the audio is cut back into one MP3 per scene, between the scenes' words. Returns [(mp3, words, duration)] in the scenes' order."""
    from supertonic_voice import _load_whisper, align_words, script_words
    name = VOICE_RE.match(voice).group(1)
    speed = max(0.7, min(1.6, float(rate or 1)))
    chunks, cur, n = [], [], 0
    for i, t in enumerate(texts):
        w = len(t.split())
        if cur and n + w > 180:
            chunks.append(cur); cur, n = [], 0
        cur.append(i); n += w
    if cur:
        chunks.append(cur)
    out: list = [None] * len(texts)
    for ch in chunks:
        joined = "\n\n".join(texts[i] for i in ch)
        pcm, model = _pcm(joined, name, lang, style)
        with tempfile.TemporaryDirectory() as folder:
            raw, wav = Path(folder) / "all.pcm", Path(folder) / "all.wav"
            raw.write_bytes(pcm)
            af = f"atempo={speed:.3f}" if abs(speed - 1) > 0.01 else "anull"
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(raw), "-af", af, str(wav)], check=True)
            total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(wav)]))
            try:
                segments, _ = _load_whisper().transcribe(str(wav), language=lang, word_timestamps=True)
                heard = [(w.word, w.start, w.end) for seg in segments for w in seg.words]
            except Exception as e:  # noqa: BLE001
                log(f"Word timing failed: {e}"); heard = []
            timed = align_words(joined, heard, total) if heard else []
            counts = [len(script_words(texts[i])) for i in ch]
            if len(timed) != sum(counts):
                # no usable timing: the scenes share the audio by length (words spaced evenly inside)
                chars = [max(1, len(texts[i])) for i in ch]
                pos, timed = 0.0, []
                for i, c in zip(ch, chars):
                    span = total * c / sum(chars)
                    ws = script_words(texts[i])
                    timed += [{"w": w, "s": pos + span * k / len(ws), "e": pos + span * (k + 1) / len(ws)} for k, w in enumerate(ws)]
                    pos += span
            groups, k = [], 0
            for c in counts:
                groups.append(timed[k:k + c]); k += c
            for j, (i, g) in enumerate(zip(ch, groups)):
                first, last = g[0]["s"], g[-1]["e"]
                prev_end = groups[j - 1][-1]["e"] if j else None
                next_start = groups[j + 1][0]["s"] if j + 1 < len(groups) else None
                a = max(0.0, (prev_end + first) / 2 if prev_end is not None else first - 0.1)
                b = min(total, (last + next_start) / 2 if next_start is not None else last + 0.35)
                mp3 = Path(folder) / f"s{i}.mp3"
                subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(wav), "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-b:a", "128k", str(mp3)], check=True)
                dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)]))
                words = [{"w": w["w"], "s": round(max(0.0, w["s"] - a), 3), "e": round(min(dur, max(0.0, w["e"] - a)), 3)} for w in g]
                out[i] = (mp3.read_bytes(), words, round(dur, 3))
        log(f"    {name} ({model}): {len(ch)} scenes in one request, {total:.1f}s")
    return out

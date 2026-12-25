"""Free, open-source voices made on the GitHub machine itself (no API, no key, $0).

  kokoro-<voice>-<Male|Female>   Kokoro-82M (Apache-2.0) via kokoro-onnx: en (US/UK), fr, es, it, pt, hi, ja, zh. ~2x faster than real time on CPU.
  piper-<voice>-<Male|Female>    Piper (rhasspy, MIT): de, ar and many more. Very fast on CPU.

The 'Prepare voice' workflow installs them (and caches the models) only when a project uses one of these voices.
Word timings: faster-whisper listens to the result, the words shown stay the script's own (same as Supertonic).
"""
from __future__ import annotations

import os
import re
import subprocess
import tempfile
import urllib.request
from pathlib import Path

from supertonic_voice import TRIM, word_timings

VOICE_RE = re.compile(r"^(kokoro|piper)-(.+)-(Male|Female)$")
MODELS = Path(os.environ.get("FREE_VOICE_MODELS", str(Path.home() / ".cache" / "free-voices")))
KOKORO_BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
# Kokoro's language code for each of its voices' first letter (a = US English, b = UK English, f = French, e = Spanish, ...)
KOKORO_LANG = {"a": "en-us", "b": "en-gb", "f": "fr-fr", "e": "es", "i": "it", "p": "pt-br", "h": "hi", "j": "ja", "z": "cmn"}

_kokoro = None


def is_free(voice: str | None) -> bool:
    return bool(VOICE_RE.match(voice or ""))


def _get(url: str, dest: Path) -> Path:
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_suffix(dest.suffix + ".part")
        urllib.request.urlretrieve(url, tmp)
        tmp.rename(dest)
    return dest


def _kokoro_tts():
    global _kokoro
    if _kokoro is None:
        from kokoro_onnx import Kokoro
        _kokoro = Kokoro(str(_get(KOKORO_BASE + "kokoro-v1.0.onnx", MODELS / "kokoro-v1.0.onnx")),
                         str(_get(KOKORO_BASE + "voices-v1.0.bin", MODELS / "voices-v1.0.bin")))
    return _kokoro


def _piper_model(name: str) -> Path:
    """de_DE-thorsten-high -> the .onnx (+ .json) from the rhasspy/piper-voices repository on Hugging Face."""
    lang, speaker, quality = name.split("-", 2)
    base = f"https://huggingface.co/rhasspy/piper-voices/resolve/main/{lang.split('_')[0]}/{lang}/{speaker}/{quality}/{name}"
    _get(base + ".onnx.json", MODELS / f"{name}.onnx.json")
    return _get(base + ".onnx", MODELS / f"{name}.onnx")


def speak(text: str, voice: str, rate, lang: str) -> tuple[bytes, list[dict], float]:
    """Returns (mp3 bytes, [{w, s, e}] in seconds, duration in seconds)."""
    engine, name, _gender = VOICE_RE.match(voice).groups()
    speed = max(0.7, min(1.6, float(rate or 1)))
    with tempfile.TemporaryDirectory() as folder:
        wav, mp3 = Path(folder) / "voice.wav", Path(folder) / "voice.mp3"
        if engine == "kokoro":
            import soundfile as sf
            samples, sr = _kokoro_tts().create(text, voice=name, speed=speed, lang=KOKORO_LANG.get(name[0], "en-us"))
            sf.write(str(wav), samples, sr)
        else:
            model = _piper_model(name)
            subprocess.run(["python3", "-m", "piper", "-m", str(model), "-f", str(wav), "--length-scale", f"{1 / speed:.3f}", "--", text],
                           check=True, capture_output=True)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(wav), "-af", TRIM, "-b:a", "128k", str(mp3)], check=True)
        duration = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)]))
        return mp3.read_bytes(), word_timings(text, mp3, lang, duration), round(duration, 3)

"""Free-tools lab (GitHub runner): which OpenCode models are free right now, how they write, and how the free voices sound / how fast."""
import json, os, re, subprocess, time, urllib.request, wave

OUT = "free-lab-out"; os.makedirs(OUT, exist_ok=True)
WHAT = os.environ.get("WHAT", "all")
report = {"started": time.strftime("%FT%TZ", time.gmtime())}

def sh(cmd, timeout=600, **kw):
    t = time.time()
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, **kw)
    return r, round(time.time() - t, 1)

TEXT = {
    "en": "You take the last penalty in a World Cup final. Ninety thousand people go silent. Your heart is louder than the stadium.",
    "fr": "Paris, juillet 1789. Le pain coûte une journée de salaire, et ce matin, la foule marche vers la Bastille.",
    "es": "En 1347, doce barcos llegaron a Mesina. Los marineros estaban muertos o moribundos. Nadie sabía lo que traían.",
    "de": "Sie setzt Grenzen, ohne laut zu werden. Genau das macht sie so stark, und so kannst du es auch.",
    "ar": "في عام ألف وأربعمئة واثنين وتسعين، سلّم أبو عبد الله مفاتيح غرناطة، وانتهى حكم دام ثمانية قرون.",
}

# ---------- 1. LLM: OpenCode's free models ----------
if WHAT in ("all", "llm"):
    r, _ = sh(["opencode", "models"], timeout=120)
    models = [m.strip() for m in r.stdout.splitlines() if m.strip()]
    free = [m for m in models if re.search(r"free", m, re.I)]
    report["models_total"] = len(models); report["free_models"] = free
    prompt = ('Return only JSON {"title":"","hook":"","lines":[]} for a 40-second YouTube Short in English: '
              '"What if Morocco won the 2030 World Cup?". 8 narration lines, the first line is a hook under 12 words.')
    tests = []
    for m in free[:6]:
        r, secs = sh(["opencode", "run", "--model", m, prompt], timeout=300)
        txt = (r.stdout or "")[-3000:]
        ok = bool(re.search(r'"lines"\s*:\s*\[', txt))
        tests.append({"model": m, "seconds": secs, "json_ok": ok, "rc": r.returncode, "out": txt[-1200:], "err": (r.stderr or "")[-400:]})
    report["llm_tests"] = tests

# ---------- 2. Voices ----------
def dur(path):
    r, _ = sh(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], timeout=30)
    try: return round(float(r.stdout.strip()), 2)
    except Exception: return None

def mp3(src, name):
    dst = f"{OUT}/{name}.mp3"; sh(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-b:a", "96k", dst]); return dst

if WHAT in ("all", "voice"):
    voices = []
    # Kokoro (open source, Apache-2.0): en, fr, es (+ it, pt, hi, ja, zh)
    try:
        base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
        for f in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
            if not os.path.exists(f): urllib.request.urlretrieve(base + f, f)
        from kokoro_onnx import Kokoro
        import soundfile as sf
        k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
        for lang, voice, code in (("en", "am_michael", "en-us"), ("en", "bm_george", "en-gb"), ("fr", "ff_siwis", "fr-fr"), ("es", "em_alex", "es")):
            t = time.time(); samples, sr = k.create(TEXT[lang], voice=voice, speed=1.0, lang=code); secs = time.time() - t
            sf.write("/tmp/k.wav", samples, sr); p = mp3("/tmp/k.wav", f"kokoro-{lang}-{voice}")
            voices.append({"engine": "kokoro", "lang": lang, "voice": voice, "audio_s": dur(p), "gen_s": round(secs, 1)})
    except Exception as e:
        voices.append({"engine": "kokoro", "error": str(e)[:300]})
    # Piper (open source, MIT/GPL): German and Arabic
    for lang, voice in (("de", "de_DE-thorsten-high"), ("ar", "ar_JO-kareem-medium"), ("fr", "fr_FR-siwis-medium"), ("es", "es_ES-davefx-medium")):
        try:
            sh(["python3", "-m", "piper.download_voices", voice], timeout=300)
            t = time.time(); r, _ = sh(["python3", "-m", "piper", "-m", voice, "-f", "/tmp/p.wav", "--", TEXT[lang]], timeout=300); secs = time.time() - t
            if r.returncode: raise RuntimeError(r.stderr[-300:])
            p = mp3("/tmp/p.wav", f"piper-{voice}")
            voices.append({"engine": "piper", "lang": lang, "voice": voice, "audio_s": dur(p), "gen_s": round(secs, 1)})
        except Exception as e:
            voices.append({"engine": "piper", "lang": lang, "voice": voice, "error": str(e)[:300]})
    # Edge (free online voices, not open source): the fallback for every language
    for lang, voice in (("ar", "ar-SA-HamedNeural"), ("de", "de-DE-ConradNeural"), ("fr", "fr-FR-HenriNeural"), ("es", "es-ES-AlvaroNeural"), ("en", "en-US-AndrewMultilingualNeural")):
        t = time.time(); r, _ = sh(["edge-tts", "--voice", voice, "--text", TEXT[lang], "--write-media", f"{OUT}/edge-{voice}.mp3"], timeout=120)
        voices.append({"engine": "edge", "lang": lang, "voice": voice, "ok": r.returncode == 0, "audio_s": dur(f"{OUT}/edge-{voice}.mp3"), "gen_s": round(time.time() - t, 1)})
    report["voices"] = voices

report["finished"] = time.strftime("%FT%TZ", time.gmtime())
json.dump(report, open(f"{OUT}/report.json", "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: v for k, v in report.items() if k != "llm_tests"}, indent=1, ensure_ascii=False))
for t in report.get("llm_tests", []): print(t["model"], t["seconds"], t["json_ok"], t["rc"], t["err"][-200:])

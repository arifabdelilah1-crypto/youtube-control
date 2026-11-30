"""Voice listening test: the same text read by the current Edge voice and by Gemini TTS voices (and ElevenLabs when its key is saved).
Writes MP3s to ./voice_lab (uploaded as the workflow's artifact). Keys come from Settings -> AI keys (ai_key_for, service role)."""
import asyncio, base64, json, os, subprocess, sys, urllib.request
from pathlib import Path

URL, KEY = os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"]
OUT = Path("voice_lab"); OUT.mkdir(exist_ok=True)
cfg = json.loads(os.environ.get("LAB", "{}") or "{}")
TEXT = cfg.get("text") or "في يدك كيس من الذهب. ليس لك. رجل غريب سلّمك إياه، وقال: أعده بعد سنة. مرّ شهر، ثم شهر، والرجل لم يعد. جاء الفقر، والكيس أمامك. همست نفسك: لا أحد يعلم... خذه. لكنك تذكرت: الأمانة تُسأل عنها، ولو لم يرك أحد. الصدق أمانة، والأمانة تنجي صاحبها."
STYLE = cfg.get("style") or "Read this in Modern Standard Arabic like a warm, gripping storyteller on a YouTube story channel: natural rhythm, real emotion, short dramatic pauses at the commas and full stops, never robotic."
VOICES = cfg.get("voices") or ["Charon", "Orus", "Algenib", "Iapetus", "Kore", "Sulafat"]
MODEL = cfg.get("model") or "gemini-3.1-flash-tts-preview"

def key(provider):
    req = urllib.request.Request(f"{URL}/rest/v1/rpc/ai_key_for", data=json.dumps({"p_provider": provider}).encode(),
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    try:
        return json.loads(urllib.request.urlopen(req, timeout=30).read()) or None
    except Exception as e:
        print("key", provider, e); return None

def mp3(src: Path, dst: Path, raw=False):
    args = ["ffmpeg", "-y", "-loglevel", "error"] + (["-f", "s16le", "-ar", "24000", "-ac", "1"] if raw else []) + ["-i", str(src), "-b:a", "128k", str(dst)]
    subprocess.run(args, check=True); src.unlink(missing_ok=True)

def gemini(k, voice, model):
    body = {"contents": [{"parts": [{"text": f"{STYLE}\n\n{TEXT}"}]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={k}",
        data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    data = json.loads(urllib.request.urlopen(req, timeout=180).read())
    part = data["candidates"][0]["content"]["parts"][0]["inlineData"]
    raw = OUT / f"g-{voice}.pcm"; raw.write_bytes(base64.b64decode(part["data"]))
    mp3(raw, OUT / f"gemini-{voice}.mp3", raw=True)
    print("gemini", voice, "ok", data.get("usageMetadata"))

async def edge(voice):
    import edge_tts
    await edge_tts.Communicate(TEXT, voice, rate="+10%").save(str(OUT / f"current-edge-{voice}.mp3"))
    print("edge", voice, "ok")

def eleven(k):
    # two well-known premade multilingual narrator voices
    for name, vid in [("Brian", "nPczCjzI2devNBz1zQrb"), ("George", "JBFqnCBsd6RMkjVDRZzb")]:
        req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128",
            data=json.dumps({"text": TEXT, "model_id": "eleven_v3"}).encode(), headers={"xi-api-key": k, "Content-Type": "application/json"})
        try:
            (OUT / f"elevenlabs-{name}.mp3").write_bytes(urllib.request.urlopen(req, timeout=180).read()); print("elevenlabs", name, "ok")
        except Exception as e:
            print("elevenlabs", name, "failed", getattr(e, "read", lambda: b"")()[:300])

for v in cfg.get("edge") or ["ar-MA-JamalNeural", "ar-SA-HamedNeural"]:
    try: asyncio.run(edge(v))
    except Exception as e: print("edge", v, "failed", e)
gk = key("gemini")
if not gk: sys.exit("No Gemini key saved in Settings -> AI keys")
for v in VOICES:
    for m in [MODEL, "gemini-2.5-flash-preview-tts"]:
        try: gemini(gk, v, m); break
        except urllib.error.HTTPError as e: print("gemini", v, m, e.code, e.read()[:300])
        except Exception as e: print("gemini", v, m, "failed", e)
ek = key("elevenlabs")
if ek: eleven(ek)
print(sorted(p.name for p in OUT.iterdir()))
# a quick listen: what the first seconds of each clip say (an instruction read aloud would show here)
try:
    from faster_whisper import WhisperModel
    m = WhisperModel("small", device="cpu", compute_type="int8")
    for p in sorted(OUT.glob("*.mp3")):
        segs, info = m.transcribe(str(p), language=None, vad_filter=True)
        text = " ".join(s.text for s in segs)
        print("HEARD", p.name, info.language, text[:160])
except Exception as e:
    print("listen failed", e)

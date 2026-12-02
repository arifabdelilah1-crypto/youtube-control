// The voices of each language. Plain ES module with no dependencies: used by the dashboard and the "Generate video" job.
export const VOICES = {
  en: [["en-US-AndrewNeural-Male", "Andrew (US, male) · warm, confident"], ["en-US-BrianNeural-Male", "Brian (US, male) · casual, sincere"], ["en-US-ChristopherNeural-Male", "Christopher (US, male) · reliable, authority"],
       ["en-US-GuyNeural-Male", "Guy (US, male) · passion"], ["en-US-AvaNeural-Female", "Ava (US, female) · expressive, caring"], ["en-US-JennyNeural-Female", "Jenny (US, female) · friendly, comforting"],
       ["en-GB-RyanNeural-Male", "Ryan (UK, male)"], ["en-GB-SoniaNeural-Female", "Sonia (UK, female)"]],
  fr: [["fr-FR-HenriNeural-Male", "Henri (male)"], ["fr-FR-RemyMultilingualNeural-Male", "Rémy (male)"], ["fr-FR-DeniseNeural-Female", "Denise (female)"],
       ["fr-FR-VivienneMultilingualNeural-Female", "Vivienne (female)"]],
  ar: [["ar-MA-JamalNeural-Male", "Jamal (Morocco, male)"], ["ar-MA-MounaNeural-Female", "Mouna (Morocco, female)"], ["ar-SA-HamedNeural-Male", "Hamed (Saudi, male)"],
       ["ar-SA-ZariyahNeural-Female", "Zariyah (Saudi, female)"], ["ar-EG-ShakirNeural-Male", "Shakir (Egypt, male)"], ["ar-EG-SalmaNeural-Female", "Salma (Egypt, female)"]],
  es: [["es-ES-AlvaroNeural-Male", "Álvaro (male)"], ["es-ES-ElviraNeural-Female", "Elvira (female)"]],
  de: [["de-DE-ConradNeural-Male", "Conrad (male)"], ["de-DE-FlorianMultilingualNeural-Male", "Florian (male)"], ["de-DE-KatjaNeural-Female", "Katja (female)"], ["de-DE-AmalaNeural-Female", "Amala (female, warm)"]],
};
// Supertonic-3: the same ten voices in every language, made on the GitHub machine (collectors/supertonic_voice.py).
const SUPERTONIC_VOICES = [["M", "male"], ["F", "female"]].flatMap(([k, g]) => [1, 2, 3, 4, 5].map((n) => [`supertonic-${k}${n}`, `Supertonic ${k}${n} (${g})`]));
for (const lang of ["en", "fr", "es", "de"]) VOICES[lang].push(...SUPERTONIC_VOICES);
// Gemini TTS (collectors/gemini_voice.py, the Gemini key in Settings -> AI keys): the most natural voices, in every language.
// First in each list; in Arabic they are the default (render/autolib.mjs chooseVoice), the Edge voices stay pickable.
export const GEMINI_VOICES = [["gemini-Orus-Male", "Orus (Gemini, male) · firm storyteller"], ["gemini-Charon-Male", "Charon (Gemini, male) · calm, informative"],
  ["gemini-Algenib-Male", "Algenib (Gemini, male) · deep, gravelly"], ["gemini-Iapetus-Male", "Iapetus (Gemini, male) · clear"],
  ["gemini-Puck-Male", "Puck (Gemini, male) · upbeat"], ["gemini-Kore-Female", "Kore (Gemini, female) · firm"],
  ["gemini-Sulafat-Female", "Sulafat (Gemini, female) · warm"], ["gemini-Zephyr-Female", "Zephyr (Gemini, female) · bright"],
  ["gemini-Fenrir-Male", "Fenrir (Gemini, male) · excitable"], ["gemini-Rasalgethi-Male", "Rasalgethi (Gemini, male) · informative"],
  ["gemini-Alnilam-Male", "Alnilam (Gemini, male) · firm, serious"], ["gemini-Enceladus-Male", "Enceladus (Gemini, male) · breathy, mysterious"],
  ["gemini-Umbriel-Male", "Umbriel (Gemini, male) · easy-going"], ["gemini-Aoede-Female", "Aoede (Gemini, female) · breezy"],
  ["gemini-Leda-Female", "Leda (Gemini, female) · youthful"]];
for (const lang of Object.keys(VOICES)) VOICES[lang].unshift(...GEMINI_VOICES);
export const isGeminiVoice = (v) => /^gemini-/.test(v || "");

/**
 * Free Browser Speech Synthesis Engine (Web Speech API)
 * Supports US / UK English voice selection and normal / slow study rate.
 */

let cachedVoices = [];

function loadVoices() {
  if (!('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices && voices.length) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function pickBestVoice(accent = 'us') {
  const voices = loadVoices();
  if (!voices.length) return null;

  const targetLang = accent === 'uk' ? 'en-gb' : 'en-us';
  const exact = voices.filter((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(targetLang));

  // Prefer natural / neural / Google / Samantha / Daniel voices
  const preferredKeywords = accent === 'uk'
    ? ['natural', 'google uk', 'daniel', 'serena', 'libby', 'sonia', 'martha']
    : ['natural', 'google us', 'samantha', 'aria', 'jenny', 'ava', 'alex', 'zira'];

  for (const kw of preferredKeywords) {
    const found = exact.find((v) => v.name.toLowerCase().includes(kw));
    if (found) return found;
  }
  if (exact.length) return exact[0];

  const anyEn = voices.find((v) => (v.lang || '').toLowerCase().startsWith('en'));
  return anyEn || null;
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakWord(text, accent = 'us', slow = false) {
  return new Promise((resolve) => {
    if (!text || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
      utter.rate = slow ? 0.72 : 0.94;
      utter.pitch = 1.0;

      const voice = pickBestVoice(accent);
      if (voice) utter.voice = voice;

      utter.onend = () => resolve(true);
      utter.onerror = () => resolve(false);

      window.speechSynthesis.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

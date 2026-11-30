export class SpeechSynthesisWrapper {
  constructor() {
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.voices = [];
    if (this.supported) {
      window.speechSynthesis.onvoiceschanged = () => {
        this.voices = window.speechSynthesis.getVoices();
      };
      this.voices = window.speechSynthesis.getVoices();
    }
  }

  findVoice(language) {
    const langMap = { te: 'te', hi: 'hi', en: 'en' };
    const prefix = langMap[language] ?? 'en';
    return this.voices.find(v => v.lang.startsWith(prefix)) ?? null;
  }

  speak(text, language, onEnd) {
    if (!this.supported) { onEnd?.(); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = this.findVoice(language);
    if (voice) utterance.voice = voice;
    utterance.lang = { te: 'te-IN', hi: 'hi-IN', en: 'en-IN' }[language] ?? 'en-IN';
    utterance.rate = 0.9;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return utterance;
  }

  cancel() {
    if (this.supported) window.speechSynthesis.cancel();
  }

  hasVoice(language) {
    return this.findVoice(language) !== null;
  }
}

export class SpeechRecognitionWrapper {
  constructor({ language = 'te-IN', onResult, onEnd, onError, onNoSpeech }) {
    this.language = language;
    this.onResult = onResult;
    this.onEnd = onEnd;
    this.onError = onError;
    this.onNoSpeech = onNoSpeech;
    this.recognition = null;
    this.supported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  }

  static langCode(language) {
    return { te: 'te-IN', hi: 'hi-IN', en: 'en-IN' }[language] ?? 'te-IN';
  }

  start(language) {
    if (!this.supported) {
      this.onError?.('not-supported');
      return;
    }
    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    this.recognition = new SR();
    this.recognition.lang = SpeechRecognitionWrapper.langCode(language ?? this.language);
    this.recognition.continuous = false;
    this.recognition.interimResults = false;
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? '';
      this.onResult?.(transcript);
    };
    this.recognition.onend = () => this.onEnd?.();
    this.recognition.onerror = (e) => {
      if (e.error === 'no-speech') this.onNoSpeech?.();
      else if (e.error === 'not-allowed') this.onError?.('mic-denied');
      else this.onError?.(e.error);
    };
    try { this.recognition.start(); } catch {}
  }

  stop() {
    try { this.recognition?.stop(); } catch {}
  }

  abort() {
    try { this.recognition?.abort(); } catch {}
  }
}

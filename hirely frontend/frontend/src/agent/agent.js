import { createStore, transition } from './stateMachine.js';
import { SpeechRecognitionWrapper } from './recognition.js';
import { SpeechSynthesisWrapper } from './synthesis.js';
import { detectIntent } from './intents.js';
import { extractCategory, extractYears, extractArea } from './extract.js';
import { extractField, createProfile, matchJobs, applyToJob, getDeviceId, NetworkError, ApiError, LLM_MIN_CONFIDENCE } from '../api.js';
import { SAMPLE_JOBS } from './sampleJobs.js';

export class HirelyAgent {
  constructor({ onStateChange, onSpeak, onShowTapButtons, onError, language = 'te', demoMode = false }) {
    this.onStateChange = onStateChange;
    this.onSpeak = onSpeak;
    this.onShowTapButtons = onShowTapButtons;
    this.onError = onError;
    this.store = createStore(language, demoMode);
    this.recognition = new SpeechRecognitionWrapper({
      language,
      onResult: (t) => this._onSpeechResult(t),
      onEnd: () => this._onSpeechEnd(),
      onError: (e) => this._onSpeechError(e),
      onNoSpeech: () => this._onNoSpeech(),
    });
    this.synthesis = new SpeechSynthesisWrapper();
    this.i18n = null;
    this.silenceTimer = null;
    this._speaking = false;
  }

  async loadI18n(language) {
    const mod = await import(`../i18n/${language}.json`, { assert: { type: 'json' } });
    this.i18n = mod.default;
  }

  t(key, vars = {}) {
    if (!this.i18n) return key;
    let str = this.i18n[key] ?? key;
    for (const [k, v] of Object.entries(vars)) str = str.replace(`{${k}}`, v);
    return str;
  }

  async start() {
    await this.loadI18n(this.store.language);
    this._dispatch('START');
  }

  _dispatch(event, payload) {
    const next = transition(this.store, event, payload);
    this.store = next;
    this.onStateChange?.(next);
    this._handleSignals(next);
    this._handleState(next);
  }

  _handleSignals(store) {
    for (const signal of store.signals ?? []) {
      if (signal === 'show_tap_buttons') {
        this.onShowTapButtons?.(store.state);
      } else if (signal === 'save_profile') {
        // Triggered when PROFILE_REVIEW is confirmed
        this.saveProfileAndLoadJobs();
      } else if (signal === 'apply_job') {
        this.applyToCurrentJob();
      }
    }
  }

  async _handleState(store) {
    const { state } = store;

    if (state === 'GREETING') {
      await this._speak(this.t('greeting'));
      this._dispatch('SPEECH_RESULT', { transcript: '' }); // auto-advance to ASK_WORK
    } else if (state === 'ASK_WORK') {
      await this._speak(this.t('ask_work'));
    } else if (state === 'CONFIRM_WORK') {
      const catLabel = this.t(`category_${store.profile.category}`);
      await this._speak(this.t('confirm_work', { value: catLabel }));
    } else if (state === 'ASK_YEARS') {
      await this._speak(this.t('ask_years'));
    } else if (state === 'CONFIRM_YEARS') {
      await this._speak(this.t('confirm_years', { value: store.profile.years }));
    } else if (state === 'ASK_AREA') {
      await this._speak(this.t('ask_area'));
    } else if (state === 'CONFIRM_AREA') {
      await this._speak(this.t('confirm_area', { value: store.profile.area }));
    } else if (state === 'PROFILE_REVIEW') {
      const catLabel = this.t(`category_${store.profile.category}`);
      await this._speak(this.t('profile_review', { category: catLabel, years: store.profile.years, area: store.profile.area }));
    } else if (state === 'JOB_OFFER') {
      const job = store.matches[store.jobIndex];
      if (!job) { this._dispatch('NEXT_JOB'); return; }
      await this._speak(this.t('job_offer', { title: job.title, area: job.area, salary: job.salary_monthly }));
    } else if (state === 'APPLIED') {
      await this._speak(this.t('applied'));
    } else if (state === 'ENDED') {
      await this._speak(this.t('ended'));
    }
  }

  _speak(text) {
    this.onSpeak?.(text);
    this._speaking = true;
    return new Promise(resolve => {
      this.synthesis.speak(text, this.store.language, () => {
        this._speaking = false;
        resolve();
      });
    });
  }

  startListening() {
    if (this._speaking) {
      // Don't start while agent is speaking
      return;
    }
    this._startSilenceTimer();
    this.recognition.start(this.store.language);
  }

  stopListening() {
    clearTimeout(this.silenceTimer);
    this.recognition.stop();
  }

  replayCurrentLine() {
    if (this._lastSpokenText) {
      this._speak(this._lastSpokenText);
    }
  }

  _startSilenceTimer() {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => {
      this.recognition.stop();
      this._onNoSpeech();
    }, 8000);
  }

  _onSpeechResult(transcript) {
    clearTimeout(this.silenceTimer);
    this._dispatch('SPEECH_RESULT', { transcript });
  }

  _onSpeechEnd() {
    clearTimeout(this.silenceTimer);
  }

  _onNoSpeech() {
    // Re-ask after 8s silence (re-handle current state)
    this._handleState(this.store);
  }

  _onSpeechError(error) {
    clearTimeout(this.silenceTimer);
    if (error === 'not-supported') {
      this.onError?.('no_speech_support');
    } else if (error === 'mic-denied') {
      this.onError?.('mic_denied');
    }
  }

  async handleTapButton(value) {
    this._dispatch('TAP_BUTTON', { value });
  }

  setLanguage(language) {
    this.store = { ...this.store, language };
    this.loadI18n(language);
    // Re-ask the current question in the new language
    this._handleState(this.store);
  }

  setDemoMode(enabled) {
    this.store = { ...this.store, demoMode: enabled };
  }

  async saveProfileAndLoadJobs() {
    const { profile, language } = this.store;
    const deviceId = getDeviceId();
    try {
      const profileData = await createProfile({
        device_id: deviceId,
        language,
        job_category: profile.category,
        years: profile.years,
        area: profile.area,
      });
      this._dispatch('PROFILE_SAVED', { profileId: profileData.id });
    } catch (err) {
      // Continue in demo mode if profile save fails
      console.warn('profile save failed, continuing:', err?.message);
    }
    try {
      const jobs = await matchJobs({ category: profile.category, area: profile.area, limit: 10 });
      this._dispatch('JOBS_LOADED', {
        matches: jobs.length > 0 ? jobs : SAMPLE_JOBS.filter(j => j.category === profile.category),
      });
    } catch {
      this._dispatch('JOBS_LOADED', { matches: SAMPLE_JOBS.filter(j => j.category === profile.category) });
    }
  }

  async applyToCurrentJob() {
    const { matches, jobIndex, profileId } = this.store;
    const job = matches[jobIndex];
    if (!job || !profileId) {
      // No profile saved — still show success (demo mode)
      return;
    }
    try {
      await applyToJob({ profile_id: profileId, job_id: job.id });
    } catch (err) {
      console.warn('application failed:', err?.message);
    }
  }

  async deleteData() {
    const { profileId } = this.store;
    if (!profileId) return;
    try {
      const { deleteProfile } = await import('../api.js');
      await deleteProfile(profileId);
      this.store = { ...this.store, profileId: null };
    } catch (err) {
      console.warn('delete failed:', err?.message);
    }
  }
}

/**
 * Hirely conversation state machine (pure JS, no DOM).
 *
 * States:
 *   IDLE -> GREETING -> ASK_WORK -> CONFIRM_WORK -> ASK_YEARS -> CONFIRM_YEARS
 *        -> ASK_AREA -> CONFIRM_AREA -> PROFILE_REVIEW -> JOB_OFFER -> APPLIED -> ENDED
 */

import { extractCategory, extractYears, extractArea } from './extract.js';
import { detectIntent, detectYesNo } from './intents.js';

const MAX_RETRIES = 2;

/** Returns the initial store. */
export function createStore(language = 'te', demoMode = false) {
  return {
    state: 'IDLE',
    language,
    retries: 0,
    profile: { category: null, years: null, area: null },
    jobIndex: 0,
    matches: [],
    profileId: null,
    demoMode,
    // Side-effect signals emitted alongside state transitions.
    // The UI should read these after each transition and clear them.
    signals: [],
  };
}

/**
 * Returns a new store (immutable). The caller should replace its reference.
 * @param {object} store  - current store
 * @param {string} event  - event name
 * @param {object} payload - optional payload
 * @returns {object} next store
 */
export function transition(store, event, payload = {}) {
  const s = { ...store, signals: [] }; // clear signals each transition

  switch (event) {
    case 'START': {
      if (s.state === 'IDLE') {
        return { ...s, state: 'GREETING' };
      }
      return s;
    }

    case 'SPEECH_RESULT': {
      const { transcript = '' } = payload;
      return handleSpeechResult(s, transcript);
    }

    case 'CONFIRM_YES': {
      return handleConfirmYes(s);
    }

    case 'CONFIRM_NO': {
      return handleConfirmNo(s);
    }

    case 'NEXT_JOB': {
      if (s.state === 'JOB_OFFER' || s.state === 'APPLIED') {
        const nextIndex = s.jobIndex + 1;
        if (nextIndex >= s.matches.length) {
          return { ...s, state: 'ENDED' };
        }
        return { ...s, state: 'JOB_OFFER', jobIndex: nextIndex };
      }
      return s;
    }

    case 'APPLY_JOB': {
      if (s.state === 'JOB_OFFER') {
        return { ...s, state: 'APPLIED' };
      }
      return s;
    }

    case 'PROFILE_SAVED': {
      return { ...s, profileId: payload.profileId ?? null };
    }

    case 'JOBS_LOADED': {
      const matches = payload.matches ?? [];
      if (matches.length === 0) {
        return { ...s, matches: [], state: 'ENDED' };
      }
      return { ...s, matches, jobIndex: 0, state: 'JOB_OFFER' };
    }

    case 'RESTART': {
      return createStore(s.language, s.demoMode);
    }

    case 'TAP_BUTTON': {
      return handleTapButton(s, payload.value);
    }

    default:
      return s;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function emitSignal(store, signal) {
  return { ...store, signals: [...store.signals, signal] };
}

function handleSpeechResult(s, transcript) {
  switch (s.state) {
    case 'GREETING':
      // Auto-advance to ASK_WORK after greeting completes
      return { ...s, state: 'ASK_WORK', retries: 0 };

    case 'ASK_WORK': {
      if (!transcript) return handleRetry(s, 'ASK_WORK');
      const { value, confidence } = extractCategory(transcript);
      if (value && confidence >= 0.7) {
        return { ...s, state: 'CONFIRM_WORK', profile: { ...s.profile, category: value }, retries: 0 };
      }
      return handleRetry(s, 'ASK_WORK');
    }

    case 'CONFIRM_WORK': {
      const intent = detectYesNo(transcript) ?? detectIntent(transcript);
      if (intent === 'yes') return handleConfirmYes(s);
      if (intent === 'no') return handleConfirmNo(s);
      return handleRetry(s, 'CONFIRM_WORK');
    }

    case 'ASK_YEARS': {
      if (!transcript) return handleRetry(s, 'ASK_YEARS');
      const { value, confidence } = extractYears(transcript);
      if (value !== null && confidence >= 0.7) {
        return { ...s, state: 'CONFIRM_YEARS', profile: { ...s.profile, years: value }, retries: 0 };
      }
      return handleRetry(s, 'ASK_YEARS');
    }

    case 'CONFIRM_YEARS': {
      const intent = detectYesNo(transcript) ?? detectIntent(transcript);
      if (intent === 'yes') return handleConfirmYes(s);
      if (intent === 'no') return handleConfirmNo(s);
      return handleRetry(s, 'CONFIRM_YEARS');
    }

    case 'ASK_AREA': {
      if (!transcript) return handleRetry(s, 'ASK_AREA');
      const { value, confidence } = extractArea(transcript);
      if (value && confidence >= 0.7) {
        return { ...s, state: 'CONFIRM_AREA', profile: { ...s.profile, area: value }, retries: 0 };
      }
      return handleRetry(s, 'ASK_AREA');
    }

    case 'CONFIRM_AREA': {
      const intent = detectYesNo(transcript) ?? detectIntent(transcript);
      if (intent === 'yes') return handleConfirmYes(s);
      if (intent === 'no') return handleConfirmNo(s);
      return handleRetry(s, 'CONFIRM_AREA');
    }

    case 'PROFILE_REVIEW': {
      const intent = detectYesNo(transcript) ?? detectIntent(transcript);
      if (intent === 'yes') return handleConfirmYes(s);
      if (intent === 'no') {
        // Go back to ASK_WORK to re-collect everything
        return { ...s, state: 'ASK_WORK', retries: 0, profile: { category: null, years: null, area: null } };
      }
      return handleRetry(s, 'PROFILE_REVIEW');
    }

    case 'JOB_OFFER': {
      const intent = detectIntent(transcript);
      if (intent === 'yes') return { ...s, state: 'APPLIED', signals: ['apply_job'] };
      if (intent === 'next') {
        const nextIndex = s.jobIndex + 1;
        if (nextIndex >= s.matches.length) return { ...s, state: 'ENDED' };
        return { ...s, jobIndex: nextIndex };
      }
      if (intent === 'stop') return { ...s, state: 'ENDED' };
      if (intent === 'no') {
        const nextIndex = s.jobIndex + 1;
        if (nextIndex >= s.matches.length) return { ...s, state: 'ENDED' };
        return { ...s, jobIndex: nextIndex };
      }
      return handleRetry(s, 'JOB_OFFER');
    }

    default:
      return s;
  }
}

function handleConfirmYes(s) {
  switch (s.state) {
    case 'CONFIRM_WORK':
      return { ...s, state: 'ASK_YEARS', retries: 0 };
    case 'CONFIRM_YEARS':
      return { ...s, state: 'ASK_AREA', retries: 0 };
    case 'CONFIRM_AREA':
      return { ...s, state: 'PROFILE_REVIEW', retries: 0 };
    case 'PROFILE_REVIEW':
      return { ...s, state: 'JOB_OFFER', retries: 0, signals: ['save_profile'] };
    case 'JOB_OFFER':
      return { ...s, state: 'APPLIED', signals: ['apply_job'] };
    default:
      return s;
  }
}

function handleConfirmNo(s) {
  switch (s.state) {
    case 'CONFIRM_WORK':
      return { ...s, state: 'ASK_WORK', retries: 0, profile: { ...s.profile, category: null } };
    case 'CONFIRM_YEARS':
      return { ...s, state: 'ASK_YEARS', retries: 0, profile: { ...s.profile, years: null } };
    case 'CONFIRM_AREA':
      return { ...s, state: 'ASK_AREA', retries: 0, profile: { ...s.profile, area: null } };
    case 'PROFILE_REVIEW':
      return { ...s, state: 'ASK_WORK', retries: 0, profile: { category: null, years: null, area: null } };
    default:
      return s;
  }
}

function handleRetry(s, stayState) {
  const newRetries = s.retries + 1;
  if (newRetries > MAX_RETRIES) {
    return emitSignal({ ...s, state: stayState, retries: 0 }, 'show_tap_buttons');
  }
  return { ...s, state: stayState, retries: newRetries };
}

function handleTapButton(s, value) {
  switch (s.state) {
    case 'ASK_WORK':
    case 'CONFIRM_WORK': {
      return { ...s, state: 'CONFIRM_WORK', profile: { ...s.profile, category: value }, retries: 0 };
    }
    case 'ASK_YEARS':
    case 'CONFIRM_YEARS': {
      const years = typeof value === 'number' ? value : parseInt(value, 10);
      return { ...s, state: 'CONFIRM_YEARS', profile: { ...s.profile, years: isNaN(years) ? 0 : years }, retries: 0 };
    }
    case 'ASK_AREA':
    case 'CONFIRM_AREA': {
      return { ...s, state: 'CONFIRM_AREA', profile: { ...s.profile, area: value }, retries: 0 };
    }
    case 'JOB_OFFER': {
      if (value === 'apply') return { ...s, state: 'APPLIED', signals: ['apply_job'] };
      if (value === 'next') {
        const nextIndex = s.jobIndex + 1;
        if (nextIndex >= s.matches.length) return { ...s, state: 'ENDED' };
        return { ...s, jobIndex: nextIndex };
      }
      if (value === 'stop') return { ...s, state: 'ENDED' };
      return s;
    }
    default:
      return s;
  }
}

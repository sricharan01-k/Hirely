/**
 * Tests for stateMachine.js — state transitions.
 * Uses Node built-in test runner (no npm required).
 * Run: node --test src/agent/stateMachine.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, transition } from './stateMachine.js';

function make(language = 'en', demoMode = false) {
  return createStore(language, demoMode);
}

function fire(store, event, payload) {
  return transition(store, event, payload);
}

// ── createStore ───────────────────────────────────────────────────────────────
test('initial state is IDLE', () => assert.equal(make().state, 'IDLE'));
test('initial retries is 0', () => assert.equal(make().retries, 0));
test('initial profile is empty', () => {
  const s = make();
  assert.equal(s.profile.category, null);
  assert.equal(s.profile.years, null);
  assert.equal(s.profile.area, null);
});

// ── Happy path ────────────────────────────────────────────────────────────────
test('IDLE + START → GREETING', () => {
  const s = fire(make(), 'START');
  assert.equal(s.state, 'GREETING');
});

test('GREETING + SPEECH_RESULT → ASK_WORK', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  assert.equal(s.state, 'ASK_WORK');
});

test('ASK_WORK + "security guard" → CONFIRM_WORK', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' }); // GREETING → ASK_WORK
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  assert.equal(s.state, 'CONFIRM_WORK');
  assert.equal(s.profile.category, 'security');
});

test('CONFIRM_WORK + "yes" → ASK_YEARS', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  assert.equal(s.state, 'ASK_YEARS');
});

test('ASK_YEARS + "8" → CONFIRM_YEARS', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: '8' });
  assert.equal(s.state, 'CONFIRM_YEARS');
  assert.equal(s.profile.years, 8);
});

test('CONFIRM_YEARS + "yes" → ASK_AREA', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: '8' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  assert.equal(s.state, 'ASK_AREA');
});

test('ASK_AREA + "Gachibowli" → CONFIRM_AREA', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: '8' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'Gachibowli' });
  assert.equal(s.state, 'CONFIRM_AREA');
  assert.equal(s.profile.area, 'Gachibowli');
});

test('CONFIRM_AREA + "yes" → PROFILE_REVIEW', () => {
  let s = advanceToConfirmArea();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  assert.equal(s.state, 'PROFILE_REVIEW');
});

// helper: advance to CONFIRM_AREA in one go
function advanceToConfirmArea() {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: '8' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'Gachibowli' });
  return s;
}

function advanceToProfileReview() {
  let s = advanceToConfirmArea();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  return s;
}

test('PROFILE_REVIEW + "yes" → emits save_profile signal', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  assert.ok(s.signals.includes('save_profile'));
});

test('JOBS_LOADED with matches → JOB_OFFER', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [
    { id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 },
    { id: 'j2', title: 'Security Guard', area: 'Madhapur', salary_monthly: 15000 },
  ]});
  assert.equal(s.state, 'JOB_OFFER');
  assert.equal(s.jobIndex, 0);
});

test('JOBS_LOADED empty → ENDED', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [] });
  assert.equal(s.state, 'ENDED');
});

test('JOB_OFFER + "yes" → APPLIED + apply_job signal', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  assert.equal(s.state, 'APPLIED');
  assert.ok(s.signals.includes('apply_job'));
});

test('JOB_OFFER + "next" → next job (jobIndex + 1)', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [
    { id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 },
    { id: 'j2', title: 'Security Guard', area: 'Madhapur', salary_monthly: 15000 },
  ]});
  s = fire(s, 'SPEECH_RESULT', { transcript: 'next' });
  assert.equal(s.jobIndex, 1);
  assert.equal(s.state, 'JOB_OFFER');
});

test('JOB_OFFER + "next" on last job → ENDED', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'next' });
  assert.equal(s.state, 'ENDED');
});

test('JOB_OFFER + "stop" → ENDED', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'stop' });
  assert.equal(s.state, 'ENDED');
});

// ── "No" re-ask flows ─────────────────────────────────────────────────────────
test('"no" at CONFIRM_WORK → back to ASK_WORK, category cleared', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  assert.equal(s.state, 'CONFIRM_WORK');
  s = fire(s, 'SPEECH_RESULT', { transcript: 'no' });
  assert.equal(s.state, 'ASK_WORK');
  assert.equal(s.profile.category, null);
});

test('"no" at CONFIRM_YEARS → back to ASK_YEARS, years cleared', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: '8' });
  assert.equal(s.state, 'CONFIRM_YEARS');
  s = fire(s, 'SPEECH_RESULT', { transcript: 'no' });
  assert.equal(s.state, 'ASK_YEARS');
  assert.equal(s.profile.years, null);
});

test('"no" at CONFIRM_AREA → back to ASK_AREA, area cleared', () => {
  let s = advanceToConfirmArea();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'no' });
  assert.equal(s.state, 'ASK_AREA');
  assert.equal(s.profile.area, null);
});

test('"no" at PROFILE_REVIEW → back to ASK_WORK, all cleared', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'no' });
  assert.equal(s.state, 'ASK_WORK');
  assert.equal(s.profile.category, null);
  assert.equal(s.profile.years, null);
  assert.equal(s.profile.area, null);
});

// ── Retry / tap-button fallback ───────────────────────────────────────────────
test('1st unclear at ASK_WORK → retries=1, stays ASK_WORK', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'xyzabc' }); // unclear
  assert.equal(s.state, 'ASK_WORK');
  assert.equal(s.retries, 1);
});

test('2nd unclear at ASK_WORK → retries=2, stays ASK_WORK', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'xyzabc' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'xyzabc' });
  assert.equal(s.retries, 2);
  assert.equal(s.state, 'ASK_WORK');
});

test('3rd unclear at ASK_WORK → show_tap_buttons signal, retries reset', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'xyzabc' }); // retry 1
  s = fire(s, 'SPEECH_RESULT', { transcript: 'xyzabc' }); // retry 2
  s = fire(s, 'SPEECH_RESULT', { transcript: 'xyzabc' }); // retry 3 → show_tap_buttons
  assert.ok(s.signals.includes('show_tap_buttons'));
  assert.equal(s.retries, 0);
  assert.equal(s.state, 'ASK_WORK');
});

test('TAP_BUTTON at ASK_WORK sets category', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'TAP_BUTTON', { value: 'driver' });
  assert.equal(s.state, 'CONFIRM_WORK');
  assert.equal(s.profile.category, 'driver');
});

test('TAP_BUTTON at ASK_YEARS sets years', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' }); // → ASK_YEARS
  s = fire(s, 'TAP_BUTTON', { value: 5 });
  assert.equal(s.state, 'CONFIRM_YEARS');
  assert.equal(s.profile.years, 5);
});

test('TAP_BUTTON at ASK_AREA sets area', () => {
  let s = fire(make(), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'security guard' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'SPEECH_RESULT', { transcript: '8' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'TAP_BUTTON', { value: 'Gachibowli' });
  assert.equal(s.state, 'CONFIRM_AREA');
  assert.equal(s.profile.area, 'Gachibowli');
});

test('TAP_BUTTON "apply" at JOB_OFFER → APPLIED', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  s = fire(s, 'TAP_BUTTON', { value: 'apply' });
  assert.equal(s.state, 'APPLIED');
  assert.ok(s.signals.includes('apply_job'));
});

test('TAP_BUTTON "stop" at JOB_OFFER → ENDED', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  s = fire(s, 'TAP_BUTTON', { value: 'stop' });
  assert.equal(s.state, 'ENDED');
});

// ── PROFILE_SAVED / RESTART ───────────────────────────────────────────────────
test('PROFILE_SAVED sets profileId', () => {
  let s = make();
  s = fire(s, 'PROFILE_SAVED', { profileId: 'uuid-123' });
  assert.equal(s.profileId, 'uuid-123');
});

test('RESTART returns to IDLE with same language', () => {
  let s = fire(make('hi'), 'START');
  s = fire(s, 'RESTART');
  assert.equal(s.state, 'IDLE');
  assert.equal(s.language, 'hi');
});

// ── NEXT_JOB event ────────────────────────────────────────────────────────────
test('NEXT_JOB event increments jobIndex', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [
    { id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 },
    { id: 'j2', title: 'Security Guard', area: 'Madhapur', salary_monthly: 15000 },
  ]});
  s = fire(s, 'NEXT_JOB');
  assert.equal(s.jobIndex, 1);
});

test('NEXT_JOB on last job → ENDED', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' });
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  s = fire(s, 'NEXT_JOB');
  assert.equal(s.state, 'ENDED');
});

// ── Signals are cleared each transition ──────────────────────────────────────
test('signals cleared on each transition', () => {
  let s = advanceToProfileReview();
  s = fire(s, 'SPEECH_RESULT', { transcript: 'yes' }); // emits save_profile
  assert.ok(s.signals.includes('save_profile'));
  s = fire(s, 'JOBS_LOADED', { matches: [{ id: 'j1', title: 'Security Guard', area: 'Gachibowli', salary_monthly: 16000 }] });
  assert.deepEqual(s.signals, []);  // cleared
});

// ── Telugu/Hindi word inputs to state machine ─────────────────────────────────
test('Telugu input: ASK_WORK + గార్డ్ → CONFIRM_WORK', () => {
  let s = fire(make('te'), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'గార్డ్' });
  assert.equal(s.state, 'CONFIRM_WORK');
  assert.equal(s.profile.category, 'security');
});

test('Telugu input: CONFIRM + అవును → advance', () => {
  let s = fire(make('te'), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'డ్రైవర్' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'అవును' });
  assert.equal(s.state, 'ASK_YEARS');
});

test('Hindi input: ASK_WORK + सुरक्षा → CONFIRM_WORK', () => {
  let s = fire(make('hi'), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'सुरक्षा' });
  assert.equal(s.state, 'CONFIRM_WORK');
  assert.equal(s.profile.category, 'security');
});

test('Hindi confirm: हाँ → advance', () => {
  let s = fire(make('hi'), 'START');
  s = fire(s, 'SPEECH_RESULT', { transcript: '' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'ड्राइवर' });
  s = fire(s, 'SPEECH_RESULT', { transcript: 'हाँ' });
  assert.equal(s.state, 'ASK_YEARS');
});

/**
 * Tests for intents.js — intent detection in te/hi/en.
 * Uses Node built-in test runner (no npm required).
 * Run: node --test src/agent/intents.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectIntent, detectYesNo } from './intents.js';

// ── YES ──────────────────────────────────────────────────────────────────────
test('yes: English "yes"', () => assert.equal(detectIntent('yes'), 'yes'));
test('yes: English "yeah"', () => assert.equal(detectIntent('yeah'), 'yes'));
test('yes: English "correct"', () => assert.equal(detectIntent('correct'), 'yes'));
test('yes: English "ok"', () => assert.equal(detectIntent('ok'), 'yes'));
test('yes: Telugu అవును', () => assert.equal(detectIntent('అవును'), 'yes'));
test('yes: Telugu అవు', () => assert.equal(detectIntent('అవు'), 'yes'));
test('yes: Telugu సరే', () => assert.equal(detectIntent('సరే'), 'yes'));
test('yes: Telugu హా', () => assert.equal(detectIntent('హా'), 'yes'));
test('yes: Hindi हां', () => assert.equal(detectIntent('హాఁ'), 'yes'));
test('yes: Hindi ji', () => assert.equal(detectIntent('ji'), 'yes'));
test('yes: Hindi हाँ', () => assert.equal(detectIntent('हाँ'), 'yes'));
test('yes: Hindi ठीक है', () => assert.equal(detectIntent('ठीक है'), 'yes'));
test('yes: mixed "avunu boss"', () => assert.equal(detectIntent('avunu boss'), 'yes'));

// ── NO ───────────────────────────────────────────────────────────────────────
test('no: English "no"', () => assert.equal(detectIntent('no'), 'no'));
test('no: English "nope"', () => assert.equal(detectIntent('nope'), 'no'));
test('no: Telugu కాదు', () => assert.equal(detectIntent('కాదు'), 'no'));
test('no: Telugu లేదు', () => assert.equal(detectIntent('లేదు'), 'no'));
test('no: Telugu వద్దు', () => assert.equal(detectIntent('వద్దు'), 'no'));
test('no: Hindi नहीं', () => assert.equal(detectIntent('नहीं'), 'no'));
test('no: Hindi ना', () => assert.equal(detectIntent('ना'), 'no'));
test('no: romanised "kadu"', () => assert.equal(detectIntent('kadu'), 'no'));
test('no: romanised "ledu"', () => assert.equal(detectIntent('ledu'), 'no'));
test('no: romanised "nahi"', () => assert.equal(detectIntent('nahi'), 'no'));

// ── NEXT ─────────────────────────────────────────────────────────────────────
test('next: English "next"', () => assert.equal(detectIntent('next'), 'next'));
test('next: English "another"', () => assert.equal(detectIntent('another'), 'next'));
test('next: Telugu తదుపరి', () => assert.equal(detectIntent('తదుపరి'), 'next'));
test('next: Telugu మరొకటి', () => assert.equal(detectIntent('మరొకటి'), 'next'));
test('next: Hindi अगला', () => assert.equal(detectIntent('अगला'), 'next'));
test('next: Hindi दूसरा', () => assert.equal(detectIntent('दूसरा'), 'next'));
test('next: romanised "thadupari"', () => assert.equal(detectIntent('thadupari'), 'next'));
test('next: romanised "agla"', () => assert.equal(detectIntent('agla'), 'next'));

// ── STOP ─────────────────────────────────────────────────────────────────────
test('stop: English "stop"', () => assert.equal(detectIntent('stop'), 'stop'));
test('stop: English "done"', () => assert.equal(detectIntent('done'), 'stop'));
test('stop: Telugu ఆపు', () => assert.equal(detectIntent('ఆపు'), 'stop'));
test('stop: Telugu చాలు', () => assert.equal(detectIntent('చాలు'), 'stop'));
test('stop: Telugu ఆగు', () => assert.equal(detectIntent('ఆగు'), 'stop'));
test('stop: Hindi बस', () => assert.equal(detectIntent('बस'), 'stop'));
test('stop: Hindi रुको', () => assert.equal(detectIntent('रुको'), 'stop'));
test('stop: romanised "chaalu"', () => assert.equal(detectIntent('chaalu'), 'stop'));
test('stop: romanised "bas"', () => assert.equal(detectIntent('bas'), 'stop'));

// ── PRIORITY: stop > next > no > yes ─────────────────────────────────────────
test('priority: "stop next" → stop', () => assert.equal(detectIntent('stop next'), 'stop'));
test('priority: "next no" → next', () => assert.equal(detectIntent('next no'), 'next'));

// ── NULL when no match ────────────────────────────────────────────────────────
test('null: random gibberish', () => assert.equal(detectIntent('xyzabc123'), null));
test('null: empty string', () => assert.equal(detectIntent(''), null));

// ── detectYesNo ───────────────────────────────────────────────────────────────
test('detectYesNo yes', () => assert.equal(detectYesNo('yes'), 'yes'));
test('detectYesNo no', () => assert.equal(detectYesNo('no'), 'no'));
test('detectYesNo Telugu yes', () => assert.equal(detectYesNo('అవును'), 'yes'));
test('detectYesNo Telugu no', () => assert.equal(detectYesNo('కాదు'), 'no'));
test('detectYesNo Hindi yes', () => assert.equal(detectYesNo('हाँ'), 'yes'));
test('detectYesNo Hindi no', () => assert.equal(detectYesNo('नहीं'), 'no'));
test('detectYesNo null on "next"', () => assert.equal(detectYesNo('next'), null));
test('detectYesNo null on empty', () => assert.equal(detectYesNo(''), null));

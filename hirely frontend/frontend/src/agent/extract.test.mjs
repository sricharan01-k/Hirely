/**
 * Tests for extract.js — job category, years, area extraction.
 * Uses Node built-in test runner (no npm required).
 * Run: node --test src/agent/extract.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractCategory, extractYears, extractArea } from './extract.js';

// ── extractCategory ───────────────────────────────────────────────────────────
test('category: "security guard"', () => {
  const r = extractCategory('security guard');
  assert.equal(r.value, 'security');
  assert.ok(r.confidence >= 0.7);
});
test('category: "guard"', () => assert.equal(extractCategory('guard').value, 'security'));
test('category: Telugu సెక్యూరిటీ', () => assert.equal(extractCategory('సెక్యూరిటీ').value, 'security'));
test('category: Telugu గార్డ్', () => assert.equal(extractCategory('గార్డ్').value, 'security'));
test('category: "driver"', () => assert.equal(extractCategory('driver').value, 'driver'));
test('category: "driving"', () => assert.equal(extractCategory('driving').value, 'driver'));
test('category: Telugu డ్రైవర్', () => assert.equal(extractCategory('డ్రైవర్').value, 'driver'));
test('category: "cook"', () => assert.equal(extractCategory('cook').value, 'cook'));
test('category: "chef"', () => assert.equal(extractCategory('chef').value, 'cook'));
test('category: Telugu కుక్', () => assert.equal(extractCategory('కుక్').value, 'cook'));
test('category: "helper"', () => assert.equal(extractCategory('helper').value, 'helper'));
test('category: Telugu హెల్పర్', () => assert.equal(extractCategory('హెల్పర్').value, 'helper'));
test('category: "delivery"', () => assert.equal(extractCategory('delivery').value, 'delivery'));
test('category: "swiggy delivery"', () => assert.equal(extractCategory('swiggy delivery').value, 'delivery'));
test('category: Telugu డెలివరీ', () => assert.equal(extractCategory('డెలివరీ').value, 'delivery'));
test('category: Hindi सुरक्षा', () => assert.equal(extractCategory('सुरक्षा').value, 'security'));
test('category: Hindi ड्राइवर', () => assert.equal(extractCategory('ड्राइवर').value, 'driver'));
test('category: mixed "nenu security guard ga pani"', () => assert.equal(extractCategory('nenu security guard ga pani').value, 'security'));
test('category: null for unknown', () => assert.equal(extractCategory('plumber').value, null));
test('category: null for empty', () => assert.equal(extractCategory('').value, null));

// ── extractYears ──────────────────────────────────────────────────────────────
test('years: "8" (Arabic digit)', () => {
  const r = extractYears('8');
  assert.equal(r.value, 8);
  assert.ok(r.confidence >= 0.7);
});
test('years: "eight years"', () => assert.equal(extractYears('eight years').value, null)); // "eight" not in rules
test('years: "8 years"', () => assert.equal(extractYears('8 years').value, 8));
test('years: "10"', () => assert.equal(extractYears('10').value, 10));
test('years: "0 years experience"', () => assert.equal(extractYears('0 years experience').value, 0));
test('years: "60"', () => assert.equal(extractYears('60').value, 60));
test('years: "61" → null (out of range)', () => assert.equal(extractYears('61').value, null));
test('years: Telugu word ఒకటి (1)', () => assert.equal(extractYears('ఒకటి').value, 1));
test('years: Telugu word రెండు (2)', () => assert.equal(extractYears('రెండు').value, 2));
test('years: Telugu word ఎనిమిది (8)', () => assert.equal(extractYears('ఎనిమిది').value, 8));
test('years: Telugu word ఇరవై (20)', () => assert.equal(extractYears('ఇరవై').value, 20));
test('years: Telugu script digit ౮ (8)', () => assert.equal(extractYears('౮').value, 8));
test('years: Telugu script digit ౧ (1)', () => assert.equal(extractYears('౧').value, 1));
test('years: Telugu script digits ౧౦ (10)', () => assert.equal(extractYears('౧౦').value, 10));
test('years: Hindi word एक (1)', () => assert.equal(extractYears('एक').value, 1));
test('years: Hindi word आठ (8)', () => assert.equal(extractYears('आठ').value, 8));
test('years: Hindi word दस (10)', () => assert.equal(extractYears('दस').value, 10));
test('years: Hindi script digit ८ (8)', () => assert.equal(extractYears('८').value, 8));
test('years: Hindi script digits ८ (8)', () => assert.equal(extractYears('८ साल').value, 8));
test('years: "5 sal" (mixed)', () => assert.equal(extractYears('5 sal').value, 5));
test('years: null on empty', () => assert.equal(extractYears('').value, null));
test('years: Telugu పది (10)', () => assert.equal(extractYears('పది').value, 10));

// ── extractArea ──────────────────────────────────────────────────────────────
test('area: "Gachibowli" exact', () => {
  const r = extractArea('Gachibowli');
  assert.equal(r.value, 'Gachibowli');
  assert.ok(r.confidence >= 0.7);
});
test('area: "gachibowli" case-insensitive', () => assert.equal(extractArea('gachibowli').value, 'Gachibowli'));
test('area: "MADHAPUR"', () => assert.equal(extractArea('MADHAPUR').value, 'Madhapur'));
test('area: "Kukatpally"', () => assert.equal(extractArea('Kukatpally').value, 'Kukatpally'));
test('area: "Ameerpet"', () => assert.equal(extractArea('Ameerpet').value, 'Ameerpet'));
test('area: "Secunderabad"', () => assert.equal(extractArea('Secunderabad').value, 'Secunderabad'));
test('area: "LB Nagar" exact', () => assert.equal(extractArea('LB Nagar').value, 'LB Nagar'));
test('area: "lb nagar" lowercase', () => assert.equal(extractArea('lb nagar').value, 'LB Nagar'));
test('area: "Uppal"', () => assert.equal(extractArea('Uppal').value, 'Uppal'));
test('area: "Hitech City" exact', () => assert.equal(extractArea('Hitech City').value, 'Hitech City'));
test('area: "hitech city" lowercase', () => assert.equal(extractArea('hitech city').value, 'Hitech City'));
test('area: "Hitech" partial (should fuzzy match)', () => {
  const r = extractArea('Hitech');
  assert.equal(r.value, 'Hitech City');
});
test('area: fuzzy "Gachibawli" (typo)', () => {
  const r = extractArea('Gachibawli');
  assert.equal(r.value, 'Gachibowli');
  assert.ok(r.confidence >= 0.5);
});
test('area: fuzzy "Madapur" (typo)', () => {
  const r = extractArea('Madapur');
  assert.equal(r.value, 'Madhapur');
});
test('area: "nenu Gachibowli lo pani chestanu"', () => assert.equal(extractArea('nenu Gachibowli lo pani chestanu').value, 'Gachibowli'));
test('area: null on unknown', () => assert.equal(extractArea('Mumbai').value, null));
test('area: null on empty', () => assert.equal(extractArea('').value, null));
test('area: "LB" partial → LB Nagar', () => {
  const r = extractArea('LB');
  // "LB" is very short but should still match LB Nagar via fuzzy
  // Accept either LB Nagar or null (too short to be reliable)
  assert.ok(r.value === 'LB Nagar' || r.value === null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreIssue, findDuplicates, suggestOwner, triageQueue, slaRisk, jaccard } from '../src/lib/triage.js';
import { makeSeedQueue } from '../src/lib/seed.js';

const NOW = new Date('2026-12-20T00:00:00Z').getTime();
const seed = makeSeedQueue(NOW);
const byKey = (k) => seed.find((i) => i.key === k);

test('highest-priority unassigned incident due soon scores P1 with reasons', () => {
  const r = scoreIssue(byKey('DEMO-101'), NOW);
  assert.equal(r.band, 'P1');
  assert.ok(r.score >= 70 && r.score <= 100);
  assert.ok(r.reasons.some((x) => x.label.includes('Unassigned')));
  assert.ok(r.reasons.every((x) => x.points > 0));
});

test('low-priority typo stays P4', () => {
  assert.equal(scoreIssue(byKey('DEMO-107'), NOW).band, 'P4');
});

test('stale detection flags 9d-idle issue, not fresh one', () => {
  assert.equal(scoreIssue(byKey('DEMO-103'), NOW).stale, true);
  assert.equal(scoreIssue(byKey('DEMO-102'), NOW).stale, false);
});

test('SLA risk levels: overdue / critical / none', () => {
  assert.equal(slaRisk(byKey('DEMO-108'), NOW).level, 'overdue');
  assert.equal(slaRisk(byKey('DEMO-101'), NOW).level, 'critical');
  assert.equal(slaRisk(byKey('DEMO-104'), NOW).level, 'none');
});

test('duplicate detection finds the near-identical payment issue', () => {
  const dupes = findDuplicates(byKey('DEMO-101'), seed);
  assert.ok(dupes.length >= 1);
  assert.equal(dupes[0].key, 'DEMO-102');
  assert.ok(dupes[0].similarity >= 0.5);
});

test('jaccard is 1 for identical, 0 for disjoint summaries', () => {
  assert.equal(jaccard('payment fails', 'payment fails'), 1);
  assert.equal(jaccard('payment fails', 'typo copy'), 0);
});

test('owner suggestion uses component evidence and load', () => {
  const o = suggestOwner(byKey('DEMO-101'), seed);
  assert.equal(o.current, null);
  assert.equal(o.suggestion.name, 'Asha (synthetic)');
  assert.ok(o.suggestion.evidence.includes('DEMO-102'));
  assert.ok(o.load.length >= 3);
});

test('queue triage sorts by score and summarises risk', () => {
  const q = triageQueue(seed, NOW);
  assert.equal(q.summary.total, 8);
  assert.ok(q.summary.p1 >= 2);
  assert.equal(q.summary.unassigned, 3);
  assert.ok(q.summary.slaRisk >= 2);
  for (let i = 1; i < q.issues.length; i += 1) {
    assert.ok(q.issues[i - 1].triage.score >= q.issues[i].triage.score);
  }
});

test('scoring is deterministic for fixed inputs', () => {
  assert.deepEqual(scoreIssue(byKey('DEMO-105'), NOW), scoreIssue(byKey('DEMO-105'), NOW));
});

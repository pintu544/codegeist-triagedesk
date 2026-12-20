import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreIssue, findDuplicates, suggestOwner, triageQueue, slaRisk, jaccard, buildQueue, isDone } from '../src/lib/triage.js';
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

// --- Regression tests: QA audit 20 Dec 2026 (P1 + cheap P2) ---

const sumReasons = (r) => r.reasons.reduce((a, x) => a + x.points, 0);
const base = { key: 'T-1', summary: 'x', priority: 'Medium', status: 'To Do', assignee: 'A', component: null, labels: [], created: null, updated: null, dueDate: null, commentsCount: 0, linksCount: 0 };

test('P1: reasons sum to displayed score even when raw exceeds cap (149 probe)', () => {
  const maxed = { ...base, priority: 'Highest', assignee: null, labels: ['incident', 'customer'],
    created: new Date(NOW - 60 * 86400000).toISOString(), updated: new Date(NOW - 30 * 86400000).toISOString(),
    dueDate: new Date(NOW - 86400000).toISOString(), commentsCount: 9, linksCount: 4 };
  const r = scoreIssue(maxed, NOW);
  assert.equal(r.score, 100);
  assert.ok(r.rawScore > 100, `raw ${r.rawScore}`);
  assert.equal(r.capped, true);
  assert.equal(sumReasons(r), r.score);
});

test('P1: reasons sum to score for every seed issue', () => {
  for (const i of seed) {
    const r = scoreIssue(i, NOW);
    assert.equal(sumReasons(r), r.score, i.key);
  }
});

test('P1: queue is labelled a 50 least-recently-updated sample', () => {
  const q = triageQueue(seed, NOW);
  assert.equal(q.sample.limit, 50);
  assert.match(q.sample.note, /sample-based/);
  assert.match(q.sample.note, /least-recently updated/);
});

test('P1: search failure is explicit queue-error, not a silent 1-issue project queue', () => {
  const { queue, queueError, queueMeta } = buildQueue(byKey('DEMO-101'), null, 'Queue search failed (Jira returned 500)');
  assert.equal(queue.length, 1);
  assert.match(queueError, /Queue search failed/);
  assert.equal(queueMeta.complete, false);
});

test('P1: Done issue gets no-triage state and is excluded from queue counts', () => {
  const done = { ...byKey('DEMO-101'), key: 'DEMO-999', status: 'Done', statusCategory: 'done' };
  const r = scoreIssue(done, NOW);
  assert.equal(r.done, true);
  assert.match(r.action, /no triage needed/);
  assert.equal(sumReasons(r), r.score);
  const q = triageQueue([...seed, done], NOW);
  assert.equal(q.summary.total, 8);
  assert.equal(q.summary.excludedDone, 1);
  const built = buildQueue(done, seed);
  assert.ok(!built.queue.some((i) => i.key === 'DEMO-999'));
  assert.equal(isDone({ status: 'Closed' }), true);
  assert.equal(isDone({ status: 'In Progress', statusCategory: 'indeterminate' }), false);
});

test('P2: lowercase known priority recognised; unknown/custom/unset never above Low', () => {
  const low = scoreIssue({ ...base, priority: 'Low' }, NOW).score;
  assert.equal(scoreIssue({ ...base, priority: 'highest' }, NOW).score,
               scoreIssue({ ...base, priority: 'Highest' }, NOW).score);
  for (const p of ['Critical', 'P1', 'Blocker', null, undefined]) {
    const r = scoreIssue({ ...base, priority: p }, NOW);
    assert.ok(r.score <= low, `${p} scored ${r.score} > Low ${low}`);
    assert.match(r.reasons[0].label, /not guessed/);
  }
});

test('P2: invalid due date flagged, never NaNd, no points guessed', () => {
  const r = slaRisk({ dueDate: 'not-a-date' }, NOW);
  assert.equal(r.level, 'invalid');
  assert.ok(!r.label.includes('NaN'));
  const scored = scoreIssue({ ...base, dueDate: '32/13/2026' }, NOW);
  assert.ok(!scored.reasons.some((x) => /Due/.test(x.label)));
});

test('P2: date-only due date is end-of-day IST, not overdue on the morning it is due', () => {
  // 2026-12-20T00:00Z is 05:30 IST on 20 Dec; due 2026-12-20 must not be overdue.
  const r = slaRisk({ dueDate: '2026-12-20' }, NOW);
  assert.notEqual(r.level, 'overdue');
  assert.equal(slaRisk({ dueDate: '2026-12-19' }, NOW).level, 'overdue');
});

test('P2: due exactly now reads Due now, not Due in 1h', () => {
  assert.equal(slaRisk({ dueDate: new Date(NOW).toISOString() }, NOW).label, 'Due now');
});

test('P2: duplicate detection works for Hindi (non-ASCII) summaries', () => {
  const hindi = 'भुगतान विफल हो रहा है कार्ड से';
  assert.equal(jaccard(hindi, hindi), 1);
  const a = { ...base, key: 'H-1', summary: hindi };
  const b = { ...base, key: 'H-2', summary: 'भुगतान विफल हो रहा है कार्ड से फिर' };
  assert.ok(findDuplicates(a, [a, b]).some((d) => d.key === 'H-2'));
});

test('P2: owner load discount can beat expertise; overloaded-only expert gets no suggestion', () => {
  const issue = { ...base, key: 'T-9', assignee: null, component: 'payments', labels: [] };
  const expert = Array.from({ length: 20 }, (_, i) => ({ ...base, key: `E-${i}`, assignee: 'Expert', component: i === 0 ? 'payments' : 'other' }));
  const light = [{ ...base, key: 'L-1', assignee: 'Light', component: 'payments' }];
  assert.equal(suggestOwner(issue, [...expert, ...light]).suggestion.name, 'Light');
  const onlyExpert = suggestOwner(issue, expert);
  assert.equal(onlyExpert.suggestion, null);
  assert.match(onlyExpert.suggestionNote, /heavily loaded/);
});

test('P2: owner label match is case-insensitive', () => {
  const issue = { ...base, key: 'T-10', assignee: null, labels: ['Customer'] };
  const queue = [{ ...base, key: 'T-11', assignee: 'Asha', labels: ['customer'] }];
  assert.equal(suggestOwner(issue, queue).suggestion.name, 'Asha');
});

test('P2: duplicate hot labels do not double-count; queue due-risk includes due-within-72h', () => {
  const one = scoreIssue({ ...base, labels: ['incident'] }, NOW);
  const dup = scoreIssue({ ...base, labels: ['incident', 'Incident'] }, NOW);
  assert.equal(dup.score, one.score);
  const q = triageQueue(seed, NOW);
  // DEMO-102 due in 2d (high) must count alongside overdue/critical.
  assert.ok(q.summary.slaRisk >= 4, `slaRisk=${q.summary.slaRisk}`);
});

// --- Regression tests: Kiro QA round 2, 20 Dec 2026 ---

test('P2: impossible calendar dates are unreadable, never rolled over', () => {
  for (const d of ['2026-02-30', '2026-13-01', '2026-02-30T10:00:00Z', '2026-04-31']) {
    assert.equal(slaRisk({ dueDate: d }, NOW).level, 'invalid', d);
  }
  assert.notEqual(slaRisk({ dueDate: '2028-02-29' }, NOW).level, 'invalid'); // leap day is real
});

test('P2: date-only due date is end-of-day in the viewer timezone', () => {
  const eveningUtc = Date.UTC(2026, 11, 20, 19, 0); // 14:00 in New York, 00:30 IST next day
  assert.notEqual(slaRisk({ dueDate: '2026-12-20' }, eveningUtc, 'America/New_York').level, 'overdue');
  assert.equal(slaRisk({ dueDate: '2026-12-20' }, eveningUtc, 'Asia/Kolkata').level, 'overdue');
  assert.equal(slaRisk({ dueDate: '2026-12-20' }, eveningUtc, 'Not/AZone').level, 'overdue'); // IST fallback
});

test('P2: overdue/due labels use hours under a day / 72h, not rounded days', () => {
  assert.equal(slaRisk({ dueDate: new Date(NOW - 60000).toISOString() }, NOW).label, 'Overdue by 1h');
  assert.equal(slaRisk({ dueDate: new Date(NOW - 25 * 3600000).toISOString() }, NOW).label, 'Overdue by 1d');
  assert.equal(slaRisk({ dueDate: new Date(NOW + 36 * 3600000).toISOString() }, NOW).label, 'Due in 36h');
});

test('P2: exactly-50 sample is complete when search says isLast; 51st issue is disclosed', () => {
  const q50 = Array.from({ length: 50 }, (_, i) => ({ ...base, key: `P-${i}` }));
  const exact = buildQueue(q50[0], q50, null, false);
  assert.equal(exact.queueMeta.truncated, false);
  assert.equal(exact.queueMeta.complete, true);
  const plusCurrent = buildQueue({ ...base, key: 'P-999' }, q50, null, true);
  assert.equal(plusCurrent.queue.length, 51);
  assert.match(plusCurrent.queueMeta.note, /plus this issue/);
  assert.equal(buildQueue(q50[0], q50, null, null).queueMeta.truncated, true); // unknown: may have more
});

test('P2: owner identity uses accountId, all components, deduped labels', () => {
  const issue = { ...base, key: 'T-20', assignee: null, components: ['auth', 'payments'], labels: ['customer'] };
  const queue = [
    { ...base, key: 'T-21', assignee: 'John Smith', assigneeId: 'acc-1', components: ['payments'], labels: ['customer', 'Customer', 'customer'] },
    { ...base, key: 'T-22', assignee: 'John Smith', assigneeId: 'acc-2', components: ['other'], labels: [] },
  ];
  const o = suggestOwner(issue, queue);
  assert.equal(o.suggestion.name, 'John Smith');
  assert.equal(o.suggestion.load, 1); // not merged with the other John Smith
  assert.equal(o.load.length, 2);
});

test('P2: no reassignment suggested when current owner already fits best', () => {
  const issue = { ...base, key: 'T-30', assignee: 'Asha', assigneeId: 'a1', component: 'payments', labels: ['customer'] };
  const queue = [issue,
    { ...base, key: 'T-31', assignee: 'Asha', assigneeId: 'a1', component: 'payments', labels: ['customer'] },
    { ...base, key: 'T-32', assignee: 'Ravi', assigneeId: 'r1', component: 'payments', labels: [] }];
  const o = suggestOwner(issue, queue);
  assert.equal(o.suggestion, null);
  assert.match(o.suggestionNote, /already owns related/);
});

test('P2: junk field shapes never crash scoring', () => {
  const r = scoreIssue({ ...base, labels: 'incident', commentsCount: 'many', linksCount: null }, NOW);
  assert.ok(r.reasons.some((x) => x.label.includes('incident')));
  assert.equal(isDone({ statusCategory: ' done ', status: 'In Progress' }), true);
});

test('P3: preview engine mirror cannot drift from src', async () => {
  const { readFile } = await import('node:fs/promises');
  assert.equal(await readFile(new URL('../preview/triage.js', import.meta.url), 'utf8'),
               await readFile(new URL('../src/lib/triage.js', import.meta.url), 'utf8'));
  assert.equal(await readFile(new URL('../preview/seed.js', import.meta.url), 'utf8'),
               await readFile(new URL('../src/lib/seed.js', import.meta.url), 'utf8'));
});

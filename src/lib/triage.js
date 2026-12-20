// TriageDesk core — deterministic, explainable issue triage.
// Pure functions, no I/O: the same code runs in the Forge resolver,
// in unit tests, and in the labelled static preview mirror.
//
// Honesty rules (QA audit 20 Dec 2026):
// - Displayed reason points always sum to the displayed score.
// - Unknown/custom priorities are scored low and labelled, never guessed high.
// - Unreadable due dates are flagged, never rendered as "NaNd".
// - Queue counts are sample-based (see QUEUE_SAMPLE) and labelled as such.

export const PRIORITY_POINTS = {
  Highest: 40, High: 30, Medium: 18, Low: 8, Lowest: 3,
};
export const UNKNOWN_PRIORITY_POINTS = 5;
export const HOT_LABELS = ['incident', 'customer', 'blocker', 'security', 'outage'];
export const QUEUE_SAMPLE = {
  limit: 50,
  order: 'least-recently updated first',
  note: 'Queue sample: up to 50 least-recently updated open issues. Counts, top-5, duplicates and owner load are sample-based, not whole-project totals.',
};
const DAY = 24 * 60 * 60 * 1000;
const STOPWORDS = new Set(['the', 'for', 'with', 'and', 'from', 'this', 'that', 'when', 'after', 'before', 'into', 'not', 'are', 'was', 'has', 'have']);
const daysBetween = (a, b) => Math.max(0, (b - a) / DAY);
const tokens = (s) =>
  new Set(String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\p{M} ]/gu, ' ')
    .split(/\s+/).filter((w) => w.length > 1 && !STOPWORDS.has(w)));

export function jaccard(a, b) {
  const A = tokens(a); const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter += 1;
  return inter / (A.size + B.size - inter);
}

export function isDone(issue) {
  if (!issue) return false;
  const cat = String(issue.statusCategory || '').toLowerCase();
  if (cat) return cat === 'done';
  return ['done', 'closed'].includes(String(issue.status || '').trim().toLowerCase());
}

function parseDue(dueDate) {
  const s = String(dueDate).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], 18, 29, 59);
  return new Date(s).getTime();
}

export function slaRisk(issue, now = Date.now()) {
  if (!issue.dueDate) return { level: 'none', label: 'No due date set' };
  const due = parseDue(issue.dueDate);
  if (!Number.isFinite(due)) {
    return { level: 'invalid', label: 'Due date unreadable — check the issue, not guessed' };
  }
  const hrs = (due - now) / 3600000;
  if (hrs < 0) return { level: 'overdue', label: `Overdue by ${Math.ceil(-hrs / 24)}d`, hoursLeft: hrs };
  if (hrs === 0) return { level: 'critical', label: 'Due now', hoursLeft: hrs };
  if (hrs <= 24) return { level: 'critical', label: `Due in ${Math.max(1, Math.round(hrs))}h`, hoursLeft: hrs };
  if (hrs <= 72) return { level: 'high', label: `Due in ${Math.round(hrs / 24)}d`, hoursLeft: hrs };
  return { level: 'ok', label: `Due in ${Math.round(hrs / 24)}d`, hoursLeft: hrs };
}

function priorityPoints(priority) {
  if (!priority) return { points: UNKNOWN_PRIORITY_POINTS, label: 'Priority unset (scored low, not guessed)' };
  const key = Object.keys(PRIORITY_POINTS)
    .find((k) => k.toLowerCase() === String(priority).trim().toLowerCase());
  if (key) return { points: PRIORITY_POINTS[key], label: `Priority ${key}` };
  return { points: UNKNOWN_PRIORITY_POINTS, label: `Priority "${priority}" unrecognised (scored low, not guessed)` };
}

function scaleReasons(reasons, rawScore, score) {
  if (rawScore <= score || rawScore === 0) {
    return reasons.map((r) => ({ ...r, rawPoints: r.points }));
  }
  const scaled = reasons.map((r) => {
    const exact = (r.points / rawScore) * score;
    return { ...r, rawPoints: r.points, points: Math.floor(exact), frac: exact - Math.floor(exact) };
  });
  let remainder = score - scaled.reduce((s, r) => s + r.points, 0);
  for (const r of [...scaled].sort((a, b) => b.frac - a.frac)) {
    if (remainder <= 0) break;
    r.points += 1; remainder -= 1;
  }
  return scaled.map(({ frac, ...r }) => r);
}

export function scoreIssue(issue, now = Date.now()) {
  const sla = slaRisk(issue, now);
  if (isDone(issue)) {
    return {
      key: issue.key, score: 0, rawScore: 0, capped: false, band: 'P4',
      reasons: [{ label: `Status ${issue.status || 'Done'} — closed, no triage needed`, points: 0, rawPoints: 0 }],
      sla, stale: false, idleDays: 0, done: true,
      action: 'Closed — no triage needed.',
    };
  }
  const raw = [];
  const add = (label, points) => { if (points) raw.push({ label, points }); };
  const pri = priorityPoints(issue.priority);
  add(pri.label, pri.points);
  const createdMs = issue.created ? new Date(issue.created).getTime() : NaN;
  const ageDays = Number.isFinite(createdMs) ? daysBetween(createdMs, now) : 0;
  add(`Open ${Math.floor(ageDays)}d`, Math.min(20, Math.floor(ageDays * 0.5)));
  const updatedMs = issue.updated ? new Date(issue.updated).getTime() : NaN;
  const idleDays = Number.isFinite(updatedMs) ? daysBetween(updatedMs, now) : 0;
  if (idleDays >= 7) add(`Stale: no update in ${Math.floor(idleDays)}d`, 15);
  else if (idleDays >= 3) add(`Quiet for ${Math.floor(idleDays)}d`, 8);
  if (!issue.assignee) add('Unassigned', 15);
  if (sla.level === 'overdue') add('Due date overdue', 25);
  else if (sla.level === 'critical') add('Due within 24h', 20);
  else if (sla.level === 'high') add('Due within 72h', 10);
  const hot = [...new Set((issue.labels || []).map((l) => String(l).toLowerCase()).filter((l) => HOT_LABELS.includes(l)))];
  if (hot.length) add(`Hot labels: ${hot.join(', ')}`, Math.min(24, hot.length * 12));
  if ((issue.commentsCount || 0) >= 5) add('Active discussion (5+ comments)', 5);
  if ((issue.linksCount || 0) >= 3) add('Blocks / linked to 3+ issues', 5);
  const rawScore = raw.reduce((s, r) => s + r.points, 0);
  const score = Math.min(100, rawScore);
  const reasons = scaleReasons(raw, rawScore, score);
  const band = score >= 70 ? 'P1' : score >= 50 ? 'P2' : score >= 30 ? 'P3' : 'P4';
  const action = {
    P1: 'Triage now: assign an owner and confirm the due date today.',
    P2: 'Triage today: confirm owner and next step.',
    P3: 'Schedule: fine for the next triage pass.',
    P4: 'Backlog: no action needed this cycle.',
  }[band];
  return { key: issue.key, score, rawScore, capped: rawScore > score, band, reasons, sla, stale: idleDays >= 7, idleDays: Math.floor(idleDays), done: false, action };
}

export function findDuplicates(issue, queue, threshold = 0.5) {
  return queue
    .filter((o) => o.key !== issue.key && !isDone(o))
    .map((o) => ({ key: o.key, summary: o.summary, similarity: Math.round(jaccard(issue.summary, o.summary) * 100) / 100 }))
    .filter((d) => d.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);
}

export function suggestOwner(issue, queue) {
  const issueLabels = new Set((issue.labels || []).map((l) => String(l).toLowerCase()));
  const people = new Map();
  for (const o of queue) {
    if (!o.assignee || isDone(o)) continue;
    const p = people.get(o.assignee) || { name: o.assignee, load: 0, expertise: 0, evidence: [] };
    p.load += 1;
    const sameComponent = issue.component && o.component === issue.component;
    const shared = (o.labels || []).filter((l) => issueLabels.has(String(l).toLowerCase()));
    if (o.key !== issue.key && (sameComponent || shared.length)) {
      p.expertise += sameComponent ? 2 : 0;
      p.expertise += shared.length;
      p.evidence.push(o.key);
    }
    people.set(o.assignee, p);
  }
  const ranked = [...people.values()]
    .map((p) => ({ ...p, fit: p.expertise * 10 - p.load * 8 }))
    .sort((a, b) => b.fit - a.fit);
  const best = ranked.find((p) => p.name !== issue.assignee && p.expertise > 0 && p.fit > 0) || null;
  const anyExpertise = ranked.some((p) => p.name !== issue.assignee && p.expertise > 0);
  return {
    current: issue.assignee || null,
    suggestion: best
      ? { name: best.name, load: best.load, evidence: best.evidence.slice(0, 3),
          why: `Related-issue owner: owns ${best.evidence.length} related issue(s) in the queue sample (${best.evidence.slice(0, 3).join(', ')}); sample load ${best.load} open.${issue.assignee ? ' Keep current owner unless reassigning.' : ''}` }
      : null,
    suggestionNote: best ? null
      : anyExpertise
        ? 'Related-issue owners exist in the sample but are heavily loaded — no suggestion rather than overloading them.'
        : 'No evidence-based suggestion in this queue sample yet.',
    load: ranked.map((p) => ({ name: p.name, open: p.load })),
  };
}

export function triageQueue(queue, now = Date.now()) {
  const open = queue.filter((i) => !isDone(i));
  const scored = open.map((i) => ({ ...i, triage: scoreIssue(i, now) }))
    .sort((a, b) => b.triage.score - a.triage.score);
  return {
    issues: scored,
    sample: { ...QUEUE_SAMPLE, fetched: scored.length, truncated: scored.length >= QUEUE_SAMPLE.limit },
    summary: {
      total: scored.length,
      p1: scored.filter((i) => i.triage.band === 'P1').length,
      unassigned: scored.filter((i) => !i.assignee).length,
      stale: scored.filter((i) => i.triage.stale).length,
      slaRisk: scored.filter((i) => ['overdue', 'critical', 'high'].includes(i.triage.sla.level)).length,
      excludedDone: queue.length - open.length,
    },
  };
}

export function buildQueue(issue, fetchedOrNull, searchError = null) {
  if (!fetchedOrNull) {
    return {
      queue: isDone(issue) ? [] : [issue],
      queueError: searchError || 'Queue search failed — showing this issue only, not the project queue.',
      queueMeta: { ...QUEUE_SAMPLE, fetched: isDone(issue) ? 0 : 1, truncated: false, complete: false },
    };
  }
  const queue = fetchedOrNull.filter((i) => !isDone(i));
  if (!isDone(issue) && !queue.some((i) => i.key === issue.key)) queue.push(issue);
  return {
    queue,
    queueError: null,
    queueMeta: { ...QUEUE_SAMPLE, fetched: queue.length, truncated: fetchedOrNull.length >= QUEUE_SAMPLE.limit, complete: fetchedOrNull.length < QUEUE_SAMPLE.limit },
  };
}

export function triageIssue(issue, queue, now = Date.now()) {
  return {
    issue,
    triage: scoreIssue(issue, now),
    duplicates: findDuplicates(issue, queue),
    owner: suggestOwner(issue, queue),
    queue: triageQueue(queue, now),
  };
}

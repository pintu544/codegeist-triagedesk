// TriageDesk core — deterministic, explainable issue triage.
// Pure functions, no I/O: the same code runs in the Forge resolver,
// in unit tests, and in the labelled static preview mirror.

export const PRIORITY_POINTS = {
  Highest: 40, High: 30, Medium: 18, Low: 8, Lowest: 3,
};
export const HOT_LABELS = ['incident', 'customer', 'blocker', 'security', 'outage'];
const DAY = 24 * 60 * 60 * 1000;

const daysBetween = (a, b) => Math.max(0, (b - a) / DAY);
const tokens = (s) =>
  new Set(String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/).filter((w) => w.length > 2));

export function jaccard(a, b) {
  const A = tokens(a); const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter += 1;
  return inter / (A.size + B.size - inter);
}

export function slaRisk(issue, now = Date.now()) {
  if (!issue.dueDate) return { level: 'none', label: 'No due date set' };
  const due = new Date(issue.dueDate).getTime();
  const hrs = (due - now) / 3600000;
  if (hrs < 0) return { level: 'overdue', label: `Overdue by ${Math.ceil(-hrs / 24)}d`, hoursLeft: hrs };
  if (hrs <= 24) return { level: 'critical', label: `Due in ${Math.max(1, Math.round(hrs))}h`, hoursLeft: hrs };
  if (hrs <= 72) return { level: 'high', label: `Due in ${Math.round(hrs / 24)}d`, hoursLeft: hrs };
  return { level: 'ok', label: `Due in ${Math.round(hrs / 24)}d`, hoursLeft: hrs };
}

export function scoreIssue(issue, now = Date.now()) {
  const reasons = [];
  const add = (label, points) => { if (points) reasons.push({ label, points }); };

  add(`Priority ${issue.priority || 'unset'}`, PRIORITY_POINTS[issue.priority] ?? 10);

  const ageDays = issue.created ? daysBetween(new Date(issue.created).getTime(), now) : 0;
  add(`Open ${Math.floor(ageDays)}d`, Math.min(20, Math.floor(ageDays * 0.5)));

  const idleDays = issue.updated ? daysBetween(new Date(issue.updated).getTime(), now) : 0;
  if (idleDays >= 7) add(`Stale: no update in ${Math.floor(idleDays)}d`, 15);
  else if (idleDays >= 3) add(`Quiet for ${Math.floor(idleDays)}d`, 8);

  if (!issue.assignee) add('Unassigned', 15);

  const sla = slaRisk(issue, now);
  if (sla.level === 'overdue') add('SLA overdue', 25);
  else if (sla.level === 'critical') add('SLA due within 24h', 20);
  else if (sla.level === 'high') add('SLA due within 72h', 10);

  const hot = (issue.labels || []).filter((l) => HOT_LABELS.includes(String(l).toLowerCase()));
  if (hot.length) add(`Hot labels: ${hot.join(', ')}`, Math.min(24, hot.length * 12));

  if ((issue.commentsCount || 0) >= 5) add('Active discussion (5+ comments)', 5);
  if ((issue.linksCount || 0) >= 3) add('Blocks / linked to 3+ issues', 5);

  const score = Math.min(100, reasons.reduce((s, r) => s + r.points, 0));
  const band = score >= 70 ? 'P1' : score >= 50 ? 'P2' : score >= 30 ? 'P3' : 'P4';
  const action = {
    P1: 'Triage now: assign an owner and confirm the SLA today.',
    P2: 'Triage today: confirm owner and next step.',
    P3: 'Schedule: fine for the next triage pass.',
    P4: 'Backlog: no action needed this cycle.',
  }[band];
  return { key: issue.key, score, band, reasons, sla, stale: idleDays >= 7, idleDays: Math.floor(idleDays), action };
}

export function findDuplicates(issue, queue, threshold = 0.5) {
  return queue
    .filter((o) => o.key !== issue.key)
    .map((o) => ({ key: o.key, summary: o.summary, similarity: Math.round(jaccard(issue.summary, o.summary) * 100) / 100 }))
    .filter((d) => d.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);
}

// Suggest an owner from evidence in the queue itself: who already owns
// issues in the same component / with shared labels, discounted by load.
export function suggestOwner(issue, queue) {
  const people = new Map();
  for (const o of queue) {
    if (!o.assignee) continue;
    const p = people.get(o.assignee) || { name: o.assignee, load: 0, expertise: 0, evidence: [] };
    p.load += 1;
    const sameComponent = issue.component && o.component === issue.component;
    const shared = (o.labels || []).filter((l) => (issue.labels || []).includes(l));
    if (o.key !== issue.key && (sameComponent || shared.length)) {
      p.expertise += sameComponent ? 2 : 0;
      p.expertise += shared.length;
      p.evidence.push(o.key);
    }
    people.set(o.assignee, p);
  }
  const ranked = [...people.values()]
    .map((p) => ({ ...p, fit: p.expertise * 10 - p.load * 3 }))
    .sort((a, b) => b.fit - a.fit);
  const best = ranked.find((p) => p.name !== issue.assignee && p.expertise > 0) || null;
  return {
    current: issue.assignee || null,
    suggestion: best
      ? { name: best.name, load: best.load, evidence: best.evidence.slice(0, 3),
          why: `Owns ${best.evidence.length} related issue(s) (${best.evidence.slice(0, 3).join(', ')}); current load ${best.load} open.` }
      : null,
    load: ranked.map((p) => ({ name: p.name, open: p.load })),
  };
}

export function triageQueue(queue, now = Date.now()) {
  const scored = queue.map((i) => ({ ...i, triage: scoreIssue(i, now) }))
    .sort((a, b) => b.triage.score - a.triage.score);
  return {
    issues: scored,
    summary: {
      total: scored.length,
      p1: scored.filter((i) => i.triage.band === 'P1').length,
      unassigned: scored.filter((i) => !i.assignee).length,
      stale: scored.filter((i) => i.triage.stale).length,
      slaRisk: scored.filter((i) => ['overdue', 'critical'].includes(i.triage.sla.level)).length,
    },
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

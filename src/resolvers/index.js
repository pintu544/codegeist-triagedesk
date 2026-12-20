import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { triageIssue, buildQueue, QUEUE_SAMPLE, asArray } from '../lib/triage.js';
import { makeSeedQueue } from '../lib/seed.js';

const resolver = new Resolver();
const FIELDS = ['summary', 'priority', 'status', 'assignee', 'labels',
  'components', 'created', 'updated', 'duedate', 'comment', 'issuelinks', 'project'];
const ISSUE_KEY_RE = /^[A-Za-z][A-Za-z0-9_]*-\d+$/;

function mapIssue(raw) {
  const f = raw?.fields || {};
  return {
    key: raw?.key,
    summary: f.summary || '',
    priority: f.priority?.name || null,
    status: f.status?.name || null,
    statusCategory: f.status?.statusCategory?.key || null,
    assignee: f.assignee?.displayName || null,
    // Identity for owner load/evidence: display names can collide.
    assigneeId: f.assignee?.accountId || null,
    component: f.components?.[0]?.name || null,
    components: asArray(f.components).map((c) => c?.name).filter(Boolean),
    labels: asArray(f.labels),
    created: f.created || null,
    updated: f.updated || null,
    dueDate: f.duedate || null,
    commentsCount: Number(f.comment?.total) || 0,
    linksCount: asArray(f.issuelinks).length,
    projectKey: f.project?.key || null,
  };
}

const syntheticDemo = (timeZone) => {
  const seed = makeSeedQueue();
  const queueMeta = { ...QUEUE_SAMPLE, fetched: seed.length, truncated: false, complete: false };
  return { mode: 'synthetic-demo', queueError: null, queueMeta,
    ...triageIssue(seed[0], seed, Date.now(), timeZone, queueMeta) };
};

// Read-only by design: one scope (read:jira-work), asUser() so Jira
// permissions of the viewer always apply, no writes, no egress.
resolver.define('getTriage', async ({ payload, context }) => {
  // Prefer the platform extension context; payload is the fallback if the
  // context shape differs. asUser() permissions apply either way.
  const rawKey = context?.extension?.issue?.key ?? payload?.issueKey;
  const timeZone = typeof payload?.timeZone === 'string' ? payload.timeZone : undefined;
  if (!rawKey) return syntheticDemo(timeZone);
  if (typeof rawKey !== 'string' || !ISSUE_KEY_RE.test(rawKey.trim())) {
    return { mode: 'error', error: 'TriageDesk could not read a valid issue key from the panel context.' };
  }
  const issueKey = rawKey.trim();
  try {
    const res = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=${FIELDS.join(',')}`,
    );
    if (!res.ok) throw new Error(`Jira returned ${res.status} reading ${issueKey}`);
    const rawIssue = await res.json().catch(() => null);
    if (!rawIssue?.key || !rawIssue?.fields) {
      throw new Error(`Jira returned an unreadable response for ${issueKey}`);
    }
    const issue = mapIssue(rawIssue);
    const projectKey = issue.projectKey || issueKey.split('-')[0];
    const jqlProject = String(projectKey).replace(/["\\]/g, '');
    const search = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jql: `project = "${jqlProject}" AND statusCategory != Done ORDER BY updated ASC`,
        fields: FIELDS,
        maxResults: QUEUE_SAMPLE.limit,
      }),
    });
    // Search failure — including a 200 with an unexpected body — is an
    // explicit queue-error state, never a silent 1-issue queue presented
    // as the project, and never synthetic data on a real issue.
    const body = search.ok ? await search.json().catch(() => null) : null;
    const fetched = Array.isArray(body?.issues) ? body.issues.map(mapIssue) : null;
    const hasMore = fetched ? (body.isLast === false || Boolean(body.nextPageToken)) : null;
    const { queue, queueError, queueMeta } = buildQueue(issue, fetched,
      fetched ? null : `Queue search failed${search.ok ? ' (unreadable response)' : ` (Jira returned ${search.status})`} — showing this issue only, not the project queue. Counts below are not project totals.`,
      hasMore);
    return { mode: queueError ? 'live-jira-queue-error' : 'live-jira', queueError, queueMeta,
      ...triageIssue(issue, queue, Date.now(), timeZone, queueMeta) };
  } catch (err) {
    // A real issue must never render synthetic demo data as its triage.
    return { mode: 'error', error: `TriageDesk could not read this issue from Jira: ${String(err?.message || err)}` };
  }
});

export const handler = resolver.getDefinitions();

import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { triageIssue, buildQueue, QUEUE_SAMPLE } from '../lib/triage.js';
import { makeSeedQueue } from '../lib/seed.js';

const resolver = new Resolver();
const FIELDS = ['summary', 'priority', 'status', 'assignee', 'labels',
  'components', 'created', 'updated', 'duedate', 'comment', 'issuelinks'];

function mapIssue(raw) {
  const f = raw.fields || {};
  return {
    key: raw.key,
    summary: f.summary || '',
    priority: f.priority?.name || null,
    status: f.status?.name || null,
    statusCategory: f.status?.statusCategory?.key || null,
    assignee: f.assignee?.displayName || null,
    component: f.components?.[0]?.name || null,
    labels: f.labels || [],
    created: f.created || null,
    updated: f.updated || null,
    dueDate: f.duedate || null,
    commentsCount: f.comment?.total ?? 0,
    linksCount: (f.issuelinks || []).length,
  };
}

// Read-only by design: one scope (read:jira-work), asUser() so Jira
// permissions of the viewer always apply, no writes, no egress.
resolver.define('getTriage', async ({ payload }) => {
  const issueKey = payload?.issueKey;
  if (!issueKey) {
    const seed = makeSeedQueue();
    return { mode: 'synthetic-demo', queueError: null,
      queueMeta: { ...QUEUE_SAMPLE, fetched: seed.length, truncated: false, complete: false },
      ...triageIssue(seed[0], seed) };
  }
  try {
    const res = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=${FIELDS.join(',')}`,
    );
    if (!res.ok) throw new Error(`Jira returned ${res.status}`);
    const issue = mapIssue(await res.json());
    const projectKey = issueKey.split('-')[0];
    const search = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jql: `project = "${projectKey.replace(/"/g, '')}" AND statusCategory != Done ORDER BY updated ASC`,
        fields: FIELDS,
        maxResults: QUEUE_SAMPLE.limit,
      }),
    });
    // Search failure is an explicit queue-error state, never a silent
    // 1-issue queue presented as the project (QA audit P1-3).
    const fetched = search.ok ? (await search.json()).issues.map(mapIssue) : null;
    const { queue, queueError, queueMeta } = buildQueue(issue, fetched,
      search.ok ? null : `Queue search failed (Jira returned ${search.status}) — showing this issue only, not the project queue. Counts below are not project totals.`);
    return { mode: queueError ? 'live-jira-queue-error' : 'live-jira', queueError, queueMeta, ...triageIssue(issue, queue) };
  } catch (err) {
    // Degrade honestly: labelled synthetic demo instead of a broken panel.
    const seed = makeSeedQueue();
    return { mode: 'synthetic-demo', error: String(err?.message || err), queueError: null,
      queueMeta: { ...QUEUE_SAMPLE, fetched: seed.length, truncated: false, complete: false },
      ...triageIssue(seed[0], seed) };
  }
});

export const handler = resolver.getDefinitions();

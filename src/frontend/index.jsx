import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text,
  useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const BAND_APPEARANCE = { P1: 'removed', P2: 'moved', P3: 'inprogress', P4: 'success' };

const App = () => {
  const context = useProductContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const issueKey = context?.extension?.issue?.key;

  const load = () => {
    setError(null);
    invoke('getTriage', { issueKey }).then(setData).catch((e) => setError(String(e)));
  };
  useEffect(load, [issueKey]);

  if (error) {
    return (
      <SectionMessage appearance="error">
        <Text>TriageDesk could not load: {error}</Text>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner />;

  const { issue, triage, duplicates, owner, queue, mode, queueError, queueMeta, error: loadError } = data;
  return (
    <Stack space="space.150">
      {mode === 'synthetic-demo' && (
        <SectionMessage appearance="warning">
          <Text>Synthetic demo data — install on a Jira site to triage real issues.{loadError ? ` (Live read failed: ${loadError})` : ''}</Text>
        </SectionMessage>
      )}
      {queueError && (
        <SectionMessage appearance="warning">
          <Text>{queueError}</Text>
        </SectionMessage>
      )}
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance={BAND_APPEARANCE[triage.band]}>{triage.band}</Lozenge>
        <Text><Strong>{issue.key}</Strong> · score {triage.score}/100{triage.capped ? ` (capped; raw ${triage.rawScore}, points scaled to sum to the score)` : ''} · Due: {triage.sla.label}</Text>
      </Inline>
      <Text>{triage.action}</Text>

      <Text><Strong>Why this score</Strong></Text>
      <Stack space="space.050">
        {triage.reasons.map((r) => (
          <Text key={r.label}>+{r.points} — {r.label}</Text>
        ))}
      </Stack>

      <Text><Strong>Owner</Strong></Text>
      <Text>
        {owner.current ? `Assigned to ${owner.current}.` : 'Unassigned.'}
        {owner.suggestion
          ? ` Suggested: ${owner.suggestion.name} — ${owner.suggestion.why}`
          : ` ${owner.suggestionNote || 'No evidence-based suggestion in this queue sample yet.'}`}
      </Text>

      {duplicates.length > 0 && (
        <>
          <Text><Strong>Possible duplicates (summary similarity, queue sample)</Strong></Text>
          <Stack space="space.050">
            {duplicates.map((d) => (
              <Text key={d.key}>{d.key} ({Math.round(d.similarity * 100)}% similar) — {d.summary}</Text>
            ))}
          </Stack>
        </>
      )}

      <Text><Strong>Queue sample at a glance</Strong></Text>
      <Text>
        {queueMeta?.note || queue.sample?.note}
        {queueMeta?.truncated ? ' Sample is full (50) — the project has more open issues than shown.' : ''}
      </Text>
      <Text>
        In sample: {queue.summary.total} open · {queue.summary.p1} P1 · {queue.summary.unassigned} unassigned
        {' '}· {queue.summary.stale} stale · {queue.summary.slaRisk} due-date risk (overdue or due within 72h)
      </Text>
      <Text>Top 5 in sample:</Text>
      <Stack space="space.050">
        {queue.issues.slice(0, 5).map((i) => (
          <Inline key={i.key} space="space.100" alignBlock="center">
            <Lozenge appearance={BAND_APPEARANCE[i.triage.band]}>{i.triage.band}</Lozenge>
            <Text>{i.key} ({i.triage.score}) — {i.summary}</Text>
          </Inline>
        ))}
      </Stack>

      <Button appearance="primary" onClick={load}>Re-run triage</Button>
      <Text>Read-only: TriageDesk never edits issues. Every point above is explained and the points sum to the score.</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

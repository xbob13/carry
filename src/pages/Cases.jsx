import { useState } from 'react';
import { ExternalLink, CheckCircle2, XCircle, ChevronDown } from 'lucide-react';
import { Page } from '../components/AppShell.jsx';
import StatTile from '../components/StatTile.jsx';
import StatusPill from '../components/StatusPill.jsx';
import WarningCard from '../components/WarningCard.jsx';
import { LevelBadge, WARNING_TYPES } from '../components/Level.jsx';
import { useEngine } from '../lib/engine.jsx';

const KIND = { incident: ['real incident', 'rose'], teaching: ['teaching case', 'violet'], evidence: ['published evidence', 'amber'], control: ['control', 'muted'] };

function CaseRow({ c }) {
  const [open, setOpen] = useState(false);
  const levels = c.events.map((e) => e.warnings[0]?.level);
  return (
    <div className="rounded-2xl border border-border/60 bg-card/40">
      <button onClick={() => setOpen(!open)} className="flex w-full flex-wrap items-center gap-4 p-5 text-left">
        {c.pass ? <CheckCircle2 className="h-5 w-5 shrink-0 text-mint" /> : <XCircle className="h-5 w-5 shrink-0 text-rose" />}
        <span className="font-mono text-[11px] text-muted-foreground">{c.id}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[21px] leading-tight">{c.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <StatusPill tone={KIND[c.kind][1]}>{KIND[c.kind][0]}</StatusPill>
            {c.pattern !== 'none' ? <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{WARNING_TYPES[c.pattern]}</span> : null}
          </span>
        </span>
        <span className="flex flex-wrap gap-2">{levels.map((l, i) => (l ? <LevelBadge key={i} level={l} /> : <StatusPill key={i}>quiet</StatusPill>))}</span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div className="space-y-4 border-t border-border/60 p-5">
          <p className="max-w-3xl text-sm leading-relaxed text-foreground/85">{c.summary}</p>
          {c.source ? (
            <a href={c.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
              {c.source.publisher}: {c.source.title} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null}
          {c.assumptions ? <p className="text-xs text-muted-foreground">Reconstruction assumption: {c.assumptions}</p> : null}
          {c.note ? <p className="text-xs text-muted-foreground">{c.note}</p> : null}
          {c.events.map((e, i) => (
            <div key={i}>
              <p className="micro mb-2">
                Replayed: {e.event.kind === 'order' ? `order ${e.event.drug}` : e.event.kind === 'med_list' ? e.event.listName : 'record review'} · {e.pass ? 'pass' : `fail: ${e.problems.join('; ')}`}
              </p>
              <div className="space-y-3">{e.warnings.length ? e.warnings.map((w) => <WarningCard key={w.id} w={w} compact />) : <p className="text-sm text-muted-foreground">Quiet, as expected.</p>}</div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function Cases() {
  const engine = useEngine();
  if (!engine?.ready) return <Page title="Loading…" />;
  const { score, results } = engine.replay;
  return (
    <Page
      eyebrow="Built around real cases"
      title="This happened to real patients."
      intro="Each case is a published incident, teaching case or piece of evidence, rebuilt as a minimal synthetic patient with the same failure and replayed through the same engine Rosa runs on. A case passes only if CARRY catches the danger without blocking safe treatment. The controls must stay quiet. Summaries are in our own words; the links go to the originals."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Cases caught" value={`${score.caught}/${score.cases}`} tone="mint" hint="Published incidents, teaching cases and evidence." />
        <StatTile label="Controls quiet" value={`${score.controlsQuiet}/${score.controls}`} tone="mint" hint="No alarm where there is no danger." />
        <StatTile label="False hard stops" value={score.falseBlocks} tone={score.falseBlocks ? 'rose' : 'mint'} hint="Including the unclear-label sepsis case, where a block would cost hours." />
        <StatTile label="Replay events" value={`${score.eventsPassed}/${score.events}`} tone="default" hint="Every order, list and review replayed. Same tests run in CI." />
      </div>
      <div className="mt-10 space-y-3">{results.map((c) => <CaseRow key={c.id} c={c} />)}</div>
    </Page>
  );
}

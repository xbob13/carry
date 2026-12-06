import { useState } from 'react';
import { Zap } from 'lucide-react';
import { Page } from '../components/AppShell.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { LevelBadge } from '../components/Level.jsx';
import { useEngine, findFact } from '../lib/engine.jsx';

const TONE = { listener: 'violet', archivist: 'muted', sentinel: 'amber', 'er-briefing': 'rose', family: 'mint', gatekeeper: 'muted', pharmacist: 'mint', clinician: 'amber', billing: 'muted' };

export default function Trace() {
  const engine = useEngine();
  const [agent, setAgent] = useState('all');
  const [open, setOpen] = useState(null);
  if (!engine?.ready) return <Page title="Loading…" />;
  const { sys } = engine.story;
  const steps = sys.trace.steps.filter((s) => agent === 'all' || s.agent === agent);
  const agents = ['all', ...new Set(sys.trace.steps.map((s) => s.agent))];
  const t = sys.trace.tokenTotals();
  return (
    <Page
      eyebrow="Show your work"
      title="Every step, and what it rested on."
      intro={`${sys.trace.steps.length} trace steps from the Rosa story. Each one lists the memories it read or wrote. Click a step to see them. With the Meko backend, each agent's steps also land in its Meko conversation, which is Meko's trace in the Observe view.`}
    >
      <div className="mb-6 flex flex-wrap gap-2">
        {agents.map((a) => (
          <button key={a} onClick={() => setAgent(a)} className={`rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] ${agent === a ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
            {a}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[11px] text-violet">
          <Zap className="h-3.5 w-3.5" /> {t.carry.toLocaleString()} tokens read vs {t.baseline.toLocaleString()} for full-record prompts (estimate, {t.calls} calls)
        </span>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border/60">
        {steps.map((s) => {
          const ids = [...(s.retrieved || []), ...(s.wrote || [])];
          return (
            <div key={s.id} className="border-b border-border/40 last:border-0">
              <button onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full flex-wrap items-start gap-3 px-5 py-3 text-left hover:bg-white/[0.02]">
                <span className="w-[118px] shrink-0 font-mono text-[10.5px] text-muted-foreground">{s.at.slice(0, 16).replace('T', ' ')}</span>
                <StatusPill tone={TONE[s.agent] || 'muted'}>{s.agent}</StatusPill>
                <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-foreground/85">{s.detail}</span>
                {s.level ? <LevelBadge level={s.level} /> : null}
                {ids.length ? <span className="font-mono text-[10px] text-muted-foreground">{ids.length} mem</span> : null}
              </button>
              {open === s.id && ids.length ? (
                <ul className="space-y-1.5 bg-black/20 px-5 py-3">
                  {ids.map((id) => {
                    const f = findFact(sys, id);
                    return (
                      <li key={id} className="text-[12.5px] leading-relaxed">
                        <span className="font-mono text-[10px] text-primary">{(s.wrote || []).includes(id) ? 'wrote' : 'read'} {id}</span>{' '}
                        <span className="text-foreground/80">{f?.text || '(not found)'}</span>{' '}
                        <span className="font-mono text-[10px] text-muted-foreground">[{f?.datapack}{f?.promoted ? ', verified' : ''}]</span>
                      </li>
                    );
                  })}
                  {s.meko ? <li className="pt-1 font-mono text-[10px] text-muted-foreground">Meko tools: {s.meko.join(', ')}</li> : null}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
    </Page>
  );
}

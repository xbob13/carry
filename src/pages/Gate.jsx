import { Lock, Unlock, XCircle, Filter, KeyRound, Timer } from 'lucide-react';
import { Page } from '../components/AppShell.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useEngine } from '../lib/engine.jsx';

const ICON = { granted: Unlock, denied: XCircle, narrowed: Filter, revoked: Timer, promoted: KeyRound, 'break-glass': KeyRound };
const TONE = { granted: 'mint', denied: 'rose', narrowed: 'amber', revoked: 'violet', promoted: 'mint', 'break-glass': 'rose' };

const MATRIX = [
  ['Listener', 'write · read medicines only', '—', 'read'],
  ['Archivist', 'read · write', 'write only', 'read'],
  ['ER briefing', 'read with an emergency grant', '—', 'read'],
  ['Sentinel (checks)', 'read', '—', 'read'],
  ['Family', 'only what the patient consented to', '—', '—'],
  ['Billing', 'encounter records only', '—', '—'],
  ['Clinician', 'read with a grant · write decisions', 'break-glass, logged', 'read'],
  ['Pharmacist', 'read · write · verify (promote)', '—', 'read · write'],
];

export default function Gate() {
  const engine = useEngine();
  if (!engine?.ready) return <Page title="Loading…" />;
  const log = engine.story.sys.gk.log;
  return (
    <Page
      eyebrow="Separate access"
      title="Agents never hold the keys."
      intro="Meko's guidance is that an agent id labels a write but is not an access boundary, and that anything that must not be found together belongs in a separate datapack. CARRY follows that literally: three datapacks, and a Gatekeeper that is the only component holding their handles. It applies the patient's own consent, issues grants that expire, and logs every decision."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          ['core', "The patient's medical memory: allergies, medicines, what she said, results, consent.", 'rose'],
          ['sensitive', 'Behavioral-health notes. Never searched by default; opening it takes a stated emergency reason.', 'violet'],
          ['shared', 'Drug knowledge, interactions and verified learnings shared across patients: collective memory.', 'mint'],
        ].map(([name, text, tone]) => (
          <div key={name} className="rounded-2xl border border-border/60 bg-card/40 p-5">
            <StatusPill tone={tone}>
              <Lock className="h-3 w-3" /> datapack · {name}
            </StatusPill>
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">{text}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 overflow-x-auto rounded-2xl border border-border/60">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-white/[0.02]">
            <tr>{['Agent', 'core', 'sensitive', 'shared'].map((h) => <th key={h} className="micro px-4 py-3 font-normal">{h}</th>)}</tr>
          </thead>
          <tbody>
            {MATRIX.map((row) => (
              <tr key={row[0]} className="border-t border-border/40">
                {row.map((c, i) => <td key={i} className={`px-4 py-2.5 ${i === 0 ? 'text-foreground' : 'text-muted-foreground'}`}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-12 font-display text-3xl">Access log ({log.length})</h2>
      <div className="mt-4 overflow-hidden rounded-2xl border border-border/60">
        {log.map((e, i) => {
          const Icon = ICON[e.decision] || Lock;
          return (
            <div key={i} className="flex flex-wrap items-start gap-3 border-b border-border/40 px-5 py-3 text-[13px] last:border-0">
              <span className="w-[118px] shrink-0 font-mono text-[10.5px] text-muted-foreground">{e.at.slice(0, 16).replace('T', ' ')}</span>
              <StatusPill tone={TONE[e.decision] || 'muted'}>
                <Icon className="h-3 w-3" /> {e.decision}
              </StatusPill>
              <span className="font-mono text-[11px] text-foreground/90">
                {e.agent} → {e.datapack}
              </span>
              <span className="min-w-0 flex-1 leading-relaxed text-muted-foreground">
                {e.purpose ? `${e.purpose}. ` : ''}
                {e.reason}
              </span>
            </div>
          );
        })}
      </div>
    </Page>
  );
}

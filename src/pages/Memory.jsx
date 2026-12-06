import { useState } from 'react';
import { ShieldCheck, Database, Radio } from 'lucide-react';
import { Page } from '../components/AppShell.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useEngine } from '../lib/engine.jsx';

const MAP = [
  ['memory_add', 'Archivist files records; the Listener files what she said, with structured metadata.'],
  ['conversation_create / conversation_add_message', "The Listener keeps her words verbatim, per agent conversation. A conversation id is Meko's trace id."],
  ['memory_get_all / memory_search', 'The Gatekeeper reads a datapack, then filters by consent and grant before any agent sees a row.'],
  ['context_search', 'Recall across memory and knowledge in one call; returns Meko’s token_savings figures.'],
  ['knowledgebase_search', 'The Sentinel resolves brand names to drug classes in the shared knowledge datapack.'],
  ['memory_promote', 'A pharmacist verifies a fact; it moves into the datapack’s shared knowledge as confirmed.'],
  ['separate datapacks', 'core, sensitive and shared. Meko’s isolation boundary, used as the access boundary.'],
];

export default function Memory() {
  const engine = useEngine();
  const [tab, setTab] = useState('core');
  if (!engine?.ready) return <Page title="Loading…" />;
  const { sys } = engine.story;
  const dp = sys.dp[tab];
  const rows = [...dp.memories, ...dp.knowledge.filter((k) => k.metadata.patient || tab !== 'shared')].slice(0, 400);
  const live = engine.live;
  return (
    <Page
      eyebrow="Meko is the context layer"
      title="One memory, three datapacks."
      intro="CARRY's memory interface maps one-to-one onto Meko's MCP tools. This site runs the same code on an in-browser mirror so anyone can try it without an account. Run npm run meko:live with an API key and the identical story runs on real Meko datapacks."
    >
      <div className="grid gap-3 lg:grid-cols-2">
        {MAP.map(([tool, use]) => (
          <div key={tool} className="rounded-xl border border-border/60 bg-card/40 px-4 py-3">
            <p className="font-mono text-[12px] text-primary">{tool}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-foreground/80">{use}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-border/60 bg-card/40 p-5">
        <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em]">
          <Radio className="h-3.5 w-3.5 text-primary" /> Recorded on Meko
        </p>
        {live ? (
          <p className="mt-2 text-sm text-foreground/85">
            Recorded {live.recordedAt.slice(0, 16).replace('T', ' ')} UTC against {live.url}: {live.mekoCalls.length} Meko calls in {live.seconds}s, {live.summary.warnings.stop} hard stop, {live.summary.warnings.check} check-first.{' '}
            {live.tokenSavings && !live.tokenSavings.error ? `Meko token_savings: ${JSON.stringify(live.tokenSavings)}` : ''}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No recorded Meko run in this build yet. Run <code className="font-mono text-foreground">npm run meko:check</code> then <code className="font-mono text-foreground">npm run meko:live</code>; the run is saved to public/data/live-run.json and shown here.</p>
        )}
      </div>

      <div className="mt-10 flex flex-wrap gap-2">
        {Object.entries(sys.dp).map(([k, d]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[11px] ${tab === k ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
            <Database className="h-3.5 w-3.5" /> {d.name} · {d.memories.length} memories · {d.knowledge.length} knowledge
          </button>
        ))}
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-border/60">
        {rows.map((r) => (
          <div key={r.id} className="border-b border-border/40 px-5 py-3 last:border-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10.5px] text-muted-foreground">{r.id}</span>
              {r.metadata.type ? <StatusPill>{r.metadata.type}</StatusPill> : null}
              {r.agent_id ? <span className="font-mono text-[10px] text-muted-foreground">{r.agent_id}</span> : null}
              {r.promoted && r.metadata.patient ? (
                <StatusPill tone="mint">
                  <ShieldCheck className="h-3 w-3" /> verified
                </StatusPill>
              ) : null}
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-foreground/85">{r.text}</p>
          </div>
        ))}
      </div>
    </Page>
  );
}

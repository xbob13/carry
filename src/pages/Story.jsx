import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Siren, Radio, Lock, CheckCircle2, XCircle, ShieldCheck, Languages, Zap } from 'lucide-react';
import { Page } from '../components/AppShell.jsx';
import WarningCard from '../components/WarningCard.jsx';
import StatTile from '../components/StatTile.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useEngine } from '../lib/engine.jsx';

const AGENT_TONE = { listener: 'violet', archivist: 'muted', sentinel: 'amber', 'er-briefing': 'rose', family: 'mint', gatekeeper: 'muted', pharmacist: 'mint', clinician: 'amber', billing: 'muted' };

function Briefing({ b }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-rose/40 bg-[#0d0f14]">
      <div className="flex items-center justify-between border-b border-rose/25 bg-rose/10 px-5 py-3">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-rose">
          <Radio className="h-3.5 w-3.5" /> Sent to {b.to} before arrival
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">~{b.readSeconds}s to read</span>
      </div>
      <pre className="whitespace-pre-wrap px-5 py-4 font-mono text-[12.5px] leading-[1.75] text-foreground/90">{b.text}</pre>
      <p className="border-t border-border/50 px-5 py-2.5 text-[11px] text-muted-foreground">{b.withheld}</p>
    </div>
  );
}

function Output({ step }) {
  const o = step.output;
  if (step.error) return <p className="text-rose">Error: {step.error}</p>;
  if (!o) return null;
  if (o.warnings) {
    return o.warnings.length ? (
      <div className="space-y-4">
        {o.lookups?.length ? (
          <p className="font-mono text-[11px] text-muted-foreground">
            Shared knowledge lookup: {o.lookups.map((l) => `${l.asked} → ${l.resolved}${l.classes.length ? ` [${l.classes[0]}]` : ''}`).join(' · ')}
          </p>
        ) : null}
        {o.warnings.map((w, i) => (
          <WarningCard key={w.id} w={w} open={step.highlight && i === 0} />
        ))}
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">No warnings.</p>
    );
  }
  if (o.text && o.allergies) return <Briefing b={o} />;
  if (o.message) {
    return (
      <div className="max-w-xl space-y-3">
        <div className="rounded-2xl rounded-bl-md border border-mint/30 bg-mint/[0.07] px-4 py-3 text-[15px] leading-relaxed">
          <p className="micro mb-1.5 flex items-center gap-1.5 text-mint">
            <Languages className="h-3 w-3" /> to {o.to} · {o.lang === 'es' ? 'español' : 'English'}
          </p>
          {o.message}
        </div>
        {o.english ? <p className="pl-1 text-[13px] italic leading-relaxed text-muted-foreground">{o.english}</p> : null}
      </div>
    );
  }
  if (Array.isArray(o) && o[0]?.datapack) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {o.map((r) => (
          <div key={r.datapack} className={`rounded-2xl border p-4 ${r.decision === 'denied' ? 'border-rose/40 bg-rose/[0.06]' : 'border-primary/30 bg-primary/[0.05]'}`}>
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
              {r.decision === 'denied' ? <XCircle className="h-3.5 w-3.5 text-rose" /> : <Lock className="h-3.5 w-3.5 text-primary" />} {r.datapack} datapack: {r.decision}
            </p>
            <p className="mt-2 text-sm text-foreground/80">{r.decision === 'denied' ? r.reason : `Asked for all notes; got ${r.got} encounter record${r.got === 1 ? '' : 's'} and nothing else.`}</p>
          </div>
        ))}
      </div>
    );
  }
  if (Array.isArray(o) && o[0]?.promoted) {
    return (
      <div className="space-y-2">
        {o.map((r) => (
          <p key={r.id} className="flex gap-2.5 rounded-xl border border-mint/30 bg-mint/[0.05] px-4 py-3 text-sm">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            <span>
              <span className="text-foreground/90">{r.text}</span>
              <span className="mt-1 block font-mono text-[10px] text-muted-foreground">memory {r.id} → promoted to verified knowledge by {r.promoted_by}</span>
            </span>
          </p>
        ))}
      </div>
    );
  }
  if (o.decision) {
    return (
      <p className="flex gap-2.5 rounded-xl border border-rose/35 bg-rose/[0.06] px-4 py-3 text-sm">
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose" /> Late ER lookup {o.decision}: {o.reason}
      </p>
    );
  }
  return null;
}

export default function Story() {
  const engine = useEngine();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const results = engine?.story?.results || [];
  const idx = Math.max(0, results.findIndex((r) => r.id === (params.get('step') || 's01')));
  const step = results[idx];
  const go = (i) => results[i] && setParams({ step: results[i].id });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(idx + 1);
      if (e.key === 'ArrowLeft') go(idx - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const chapters = useMemo(() => {
    const m = new Map();
    results.forEach((r, i) => {
      if (!m.has(r.chapter)) m.set(r.chapter, []);
      m.get(r.chapter).push({ ...r, i });
    });
    return [...m.entries()];
  }, [results]);

  if (!engine?.ready) return <Page eyebrow="CARRY" title="Loading her memory…" />;
  if (engine.error) return <Page eyebrow="CARRY" title="Engine error" intro={engine.error} />;
  const s = engine.story.summary;
  const r = engine.replay.score;

  return (
    <Page
      eyebrow="ContextCon · Patient Context, Governed · on Meko"
      title={<>Her story didn&rsquo;t get lost on the way.</>}
      intro="CARRY gives each patient a medical memory that belongs to them and goes where they go. Five agents read it through a Gatekeeper, every warning shows where it came from, and the clinician always decides. Below is Rosa (a synthetic patient). Everything on this page was computed just now by the real engine, running in your browser."
      actions={
        <button onClick={() => go(results.findIndex((x) => x.highlight))} className="flex items-center gap-2 rounded-xl border border-rose/40 bg-rose/10 px-4 py-2.5 text-sm text-rose hover:bg-rose/15">
          <Siren className="h-4 w-4" /> Jump to the catch
        </button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Hard stops" value={s.warnings.stop} tone="rose" hint="Zosyn for a patient with penicillin anaphylaxis, caught before it was given." />
        <StatTile label="Check first / heads-up" value={`${s.warnings.check}/${s.warnings.headsup}`} tone="amber" hint="Interaction across prescribers, a quit pill, a drug with no reason, a weight trend, an overdue scan." />
        <StatTile label="Published cases replayed" value={`${r.caught}/${r.cases}`} tone="mint" detail={`${r.falseBlocks} false stops`} hint={`Real incidents rebuilt as synthetic patients. ${r.controlsQuiet}/${r.controls} controls stayed quiet.`} />
        <StatTile label="Tokens vs. full record" value={`${(s.tokens.baseline / s.tokens.carry).toFixed(1)}×`} tone="violet" detail="estimate" hint={`${s.tokens.carry.toLocaleString()} vs ${s.tokens.baseline.toLocaleString()} tokens across ${s.tokens.calls} agent calls.`} />
      </div>

      <div className="mt-10 grid gap-8 xl:grid-cols-[300px_minmax(0,1fr)]">
        <ol className="space-y-6 xl:sticky xl:top-8 xl:max-h-[calc(100vh-4rem)] xl:overflow-y-auto xl:pr-2">
          {chapters.map(([name, steps]) => (
            <li key={name}>
              <p className="micro mb-2">{name}</p>
              <ul className="space-y-1">
                {steps.map((st) => {
                  const top = st.output?.warnings?.[0]?.level;
                  return (
                    <li key={st.id}>
                      <button onClick={() => go(st.i)} className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] transition-colors ${st.i === idx ? 'bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground'}`}>
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${top === 'stop' ? 'bg-rose' : top === 'check' ? 'bg-primary' : top === 'headsup' ? 'bg-amber' : top === 'clear' ? 'bg-mint' : 'bg-border'}`} />
                        <span>
                          <span className="block font-mono text-[9.5px] text-muted-foreground/70">{st.at.slice(0, 10)}</span>
                          {st.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>

        <section key={step.id} className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill tone={step.highlight ? 'rose' : 'muted'}>{step.chapter}</StatusPill>
            <span className="font-mono text-[11px] text-muted-foreground">{new Date(step.at).toUTCString().replace(' GMT', ' UTC')}</span>
          </div>
          <h2 className="mt-4 font-display text-[38px] leading-tight">{step.title}</h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-foreground/80">{step.narrative}</p>

          <div className="mt-7">
            <Output step={step} />
          </div>

          <div className="mt-8 rounded-2xl border border-border/60 bg-card/30">
            <p className="micro border-b border-border/60 px-5 py-3">What the agents did ({step.trace.length})</p>
            <ul className="divide-y divide-border/40">
              {step.trace.map((t) => (
                <li key={t.id} className="flex flex-wrap items-start gap-3 px-5 py-3 text-[13px]">
                  <StatusPill tone={AGENT_TONE[t.agent] || 'muted'}>{t.agent}</StatusPill>
                  <span className="min-w-0 flex-1 leading-relaxed text-foreground/80">{t.detail}</span>
                  {t.tokens ? (
                    <span className="flex items-center gap-1 font-mono text-[10px] text-violet">
                      <Zap className="h-3 w-3" />
                      {t.tokens.carry} / {t.tokens.baseline} tok
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex items-center justify-between">
            <button disabled={idx === 0} onClick={() => go(idx - 1)} className="flex items-center gap-1.5 rounded-xl border border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground disabled:opacity-30">
              <ChevronLeft className="h-4 w-4" /> Back
            </button>
            <span className="font-mono text-[11px] text-muted-foreground">
              {idx + 1} / {results.length} · use ← →
            </span>
            {idx < results.length - 1 ? (
              <button onClick={() => go(idx + 1)} className="flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary/15">
                Next <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button onClick={() => nav('/cases')} className="flex items-center gap-1.5 rounded-xl border border-mint/40 bg-mint/10 px-4 py-2 text-sm text-mint">
                <CheckCircle2 className="h-4 w-4" /> See the real cases
              </button>
            )}
          </div>
        </section>
      </div>
    </Page>
  );
}

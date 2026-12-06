import { Page } from '../components/AppShell.jsx';
import WarningCard from '../components/WarningCard.jsx';
import { LevelBadge, LEVELS, WARNING_TYPES } from '../components/Level.jsx';
import { useEngine } from '../lib/engine.jsx';

const WHY = {
  hidden_allergy: 'The allergy is in another facility’s chart, or behind a brand name that hides the drug class.',
  hidden_ingredient: 'The allergy is to a food or material, so a drug-allergy check never looks at it.',
  clearance: 'Her own history shows a label is wrong, so a useful treatment is not delayed.',
  prescriber_clash: 'Two prescribers in two towns who never see each other’s lists.',
  prescribed_vs_taken: 'Only the Listener heard what she actually does.',
  doesnt_fit: 'A drug for a condition no facility has ever recorded.',
  slow_drift: 'Each visit looks normal; the trend only exists across facilities.',
  loose_end: 'The result went to a place she never returned to.',
};

const LEVEL_TEXT = {
  stop: 'Confirmed danger. Do not give. A different class, chosen by the prescriber.',
  check: 'Likely problem, with the reason. Confirm before acting.',
  headsup: 'A trend or loose end worth a look. Never blocks care.',
  clear: 'Memory shows a label is probably wrong. Treatment can go ahead.',
};

export default function Warnings() {
  const engine = useEngine();
  if (!engine?.ready) return <Page title="Loading…" />;
  const all = [
    ...engine.story.results.flatMap((r) => (r.output?.warnings || []).map((w) => ({ w, from: `Rosa · ${r.title}` }))),
    ...engine.replay.results.flatMap((c) => c.events.flatMap((e) => e.warnings.map((w) => ({ w, from: `${c.id} · ${c.title}` })))),
  ];
  return (
    <Page
      eyebrow="Eight warning types · four levels"
      title="Only the warnings that need memory."
      intro="Every hospital already has a drug-interaction checker. CARRY doesn’t copy it. Each warning below needs facts from a different place, a different month, or something the patient said out loud. Drug-class matching is a table lookup, never a language-model guess."
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Object.keys(LEVELS).map((l) => (
          <div key={l} className="rounded-2xl border border-border/60 bg-card/40 p-4">
            <LevelBadge level={l} />
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">{LEVEL_TEXT[l]}</p>
          </div>
        ))}
      </div>
      <div className="mt-12 space-y-12">
        {Object.entries(WARNING_TYPES).map(([type, label], i) => {
          const examples = all.filter((x) => x.w.type === type).slice(0, 2);
          return (
            <section key={type} className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
              <div>
                <p className="font-mono text-[11px] text-muted-foreground">0{i + 1}</p>
                <h2 className="mt-1 font-display text-3xl leading-tight">{label}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{WHY[type]}</p>
              </div>
              <div className="space-y-4">
                {examples.map(({ w, from }) => (
                  <div key={`${from}-${w.id}`}>
                    <p className="micro mb-2">{from}</p>
                    <WarningCard w={w} compact />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </Page>
  );
}

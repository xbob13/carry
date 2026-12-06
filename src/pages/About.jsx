import { Page } from '../components/AppShell.jsx';

const Block = ({ title, children }) => (
  <section className="rounded-2xl border border-border/60 bg-card/40 p-6">
    <h2 className="font-display text-2xl">{title}</h2>
    <div className="mt-3 space-y-3 text-[14px] leading-relaxed text-foreground/80">{children}</div>
  </section>
);

export default function About() {
  return (
    <Page eyebrow="About & safety" title="What CARRY is, and what it is not.">
      <div className="grid gap-5 lg:grid-cols-2">
        <Block title="The idea">
          <p>Today every hospital keeps its own copy of a patient, and something is lost at every handoff. CARRY flips that: each patient has a memory that belongs to them, held in their own Meko datapacks, and providers' agents read it only with the patient's consent or a time-limited emergency grant.</p>
          <p>Five agents share that memory: a Listener that keeps what the patient says verbatim (English or Spanish), an Archivist that files records, a Sentinel that runs eight memory-only checks, an ER briefing agent, and a family agent. A Gatekeeper stands between all of them and the data.</p>
        </Block>
        <Block title="Safety design">
          <p><strong>Agents flag; clinicians decide.</strong> No agent picks a drug. Hard stops name the reason and the source; the prescriber chooses the alternative.</p>
          <p><strong>Deterministic where it matters.</strong> Drug-to-class matching, hidden ingredients and interactions are table lookups, never language-model guesses.</p>
          <p><strong>Loud only when it should be.</strong> A confirmed severe reaction is a hard stop; an unclear label is "check first"; an intolerance is cleared. The case library includes a death caused by an unclear label that delayed treatment, and CARRY must not block there.</p>
        </Block>
        <Block title="Not a medical device">
          <p>CARRY is a hackathon prototype. It is not cleared or approved for clinical use, makes no HIPAA-compliance claim, and must not be used to make real care decisions.</p>
          <p>Every patient is synthetic. Rosa Delgado, her family, and the clinics, hospitals and pharmacies in her story are invented. The drug table covers only the drugs in the demo.</p>
        </Block>
        <Block title="Real cases, honestly used">
          <p>The case library uses only published, de-identified material: AHRQ PSNet case studies, a Royal College of Pathologists write-up, ISMP Canada and Pennsylvania patient-safety reports, a Maryland safety alert, a university teaching case and published interaction evidence.</p>
          <p>Each is summarized in our own words, linked to the source, rebuilt as a synthetic patient, and labeled as a reconstruction. Where we had to assume a detail the source does not give, the case says so.</p>
        </Block>
      </div>
    </Page>
  );
}

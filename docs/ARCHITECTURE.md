# Architecture

## Agents

| Agent | Job | Reads | Writes |
|---|---|---|---|
| **Listener** | Keeps what the patient or family says, verbatim, in English or Spanish; extracts claims (stopped a pill, an allergy, a symptom, consent, a medicine the family mentions). | medicines only (to know which pill "the pressure pill" is) | statements, reported allergies, consent |
| **Archivist** | Files records arriving from clinics, specialists, urgent cares, EDs and pharmacies, each with its source. | — | facts into `core` or `sensitive` |
| **Sentinel** | Runs the eight checks on every order and medication list; resolves drug names through shared knowledge. | `core`, `shared` | trace |
| **ER briefing** | Builds the 30-second summary sent ahead of the ambulance. | `core`, only under an active grant | trace |
| **Family agent** | Updates the named family member in their language, with only the consented categories. | `core`, filtered by consent | trace |
| **Billing** | Exists to show the gate: asks for "all notes", gets encounter records only, and is refused the sensitive datapack. | encounters only | — |
| **Reviewer (pharmacist / clinician)** | The human in the loop. Decisions become memory; a pharmacist's verification promotes facts to verified knowledge. | `core` | decisions, promotions |
| **Gatekeeper** | Holds every datapack handle; applies role policy, consent, grants, break-glass; logs every decision. | all | access log |

## The fact model

Every memory is one fact with a source:

```js
{
  carry: 1, patient: 'rosa',
  type: 'allergy',                      // allergy | medication | statement | vital | result | condition
                                        // consent | administration | dispense | decision | encounter | note
  substance: 'penicillin',
  reaction: 'anaphylaxis: throat swelling ... epinephrine given',
  verification: 'verified',             // verified > documented > reported > unverified
  source: { kind: 'record', facility: 'San Lucio Rural Health Clinic', date: '2011-03-14' },
  verbatim: '...'                       // when a person said it
}
```

## The checks

`core/warnings/engine.js`. Each check is a pure function of (event, facts, now). The rules that decide danger are deterministic:

- **Reaction grading** (`facts.js`): severe immediate (anaphylaxis, throat closing, in English or Spanish), severe delayed (DRESS, SJS/TEN), immediate (hives), intolerance (nausea, dizziness…), unknown.
- **Allergy relation**: same drug, same class, or cross-class within beta-lactams.
- **Decision table** for allergies:

| Relation | Severe | Hives, documented | Hives, unverified / unknown | Intolerance | Later tolerated |
|---|---|---|---|---|---|
| same drug / class | 🔴 stop | 🔴 stop | 🟠 check (don't delay care) | 🟢 clear | 🟢 clear (🟠 if severe history) |
| cross-class | 🟠 check | 🟡 heads-up | 🟡 heads-up | 🟢 clear | 🟢 clear |

- **Hidden ingredient**: drug origin (porcine) against food allergies.
- **Two doctors, one clash**: interaction table across active medicines, naming each prescriber; earlier pharmacist reviews are attached.
- **Prescribed vs. taken**: patient said she stopped it; family reports a medicine missing from the list; a stopped drug still being dispensed.
- **Doesn't fit**: a drug whose indications match no recorded condition (silent when the history is empty), with contradicting labs and possible substitutions.
- **Slow drift**: weight up ≥3% within 200 days across ≥2 facilities (a design parameter for a heads-up, not a clinical threshold).
- **Loose end**: a recommended follow-up past due with nothing recorded after it.

## The trace

`core/trace.js`. Each step records the agent, the action, the datapack, the memory ids read or written, the level, and a token estimate (full record vs. what was actually retrieved). `Trace.lineage(factId)` answers "where did this come from?". In live mode each agent's steps are also posted to its Meko conversation.

## Running the same code everywhere

- `core/` is plain ES modules with no Node-only APIs (Web Crypto for hashing), so the engine runs in Node (tests, scripts) and in the browser (demo site).
- `LocalDatapack` and `MekoDatapack` share one interface; agents can't tell them apart.

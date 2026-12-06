# CARRY

**Medical memory that belongs to the patient, and goes wherever she goes.**

CARRY is a multi-agent care-handoff safety system built on **[Meko](https://mekodata.ai) by YugabyteDB** for **ContextCon: Remember Everything** (Theme 6, *Patient Context, Governed*, with Theme 7, *Show Your Work*, built in).

Today every hospital keeps its own copy of a patient, and something gets lost at every handoff. In CARRY, the patient's memory lives in her own Meko datapacks. Five agents share it through a Gatekeeper. Every warning shows exactly where it came from. The clinician always decides.

> **Live demo:** https://xbob13.github.io/carry/ (the real engine runs in your browser; no account needed)
>
> Synthetic patients only. Not a medical device.

---

## The 90-second version

Rosa Delgado (synthetic), 68, lives in a small Arizona town an hour from the nearest hospital.

- **2011.** A penicillin shot closes her throat at the rural clinic. Epinephrine. It goes in a paper chart that never leaves the building.
- **2025.** She tells CARRY's Listener, in Spanish, that she quit her blood pressure pill because of a cough. No chart records it. A Phoenix cardiologist starts warfarin. Their allergy list says "codeine".
- **Nov 2026.** An urgent care in another town prescribes Bactrim. 🟠 *Two doctors, one clash:* warfarin + Bactrim raises INR. A pharmacist sets an INR check. It comes back high, and is caught early.
- **Dec 6, 2026.** She is found unresponsive. She can't speak. EMS activates CARRY, which opens a **time-limited grant**. A 30-second **ER briefing** arrives before the ambulance does.
- The ER, whose own record says only "codeine", orders sepsis antibiotics: **Zosyn**. The name doesn't say penicillin.
- 🔴 **Hard stop.** *Zosyn (piperacillin-tazobactam) is a penicillin; penicillin anaphylaxis on record.* The trace leads to the 2011 clinic chart **and** to her own words: *"Hace años la inyección me cerró la garganta."*
- The doctor switches to cefepime: 🟠 *check first* (different class, explained). Morphine for pain: 🟢 *cleared* (the "codeine allergy" was nausea).
- A pharmacist **verifies** the allergy; it is promoted to verified knowledge in her datapack, so the next hospital never has to find it out the hard way.
- Her daughter Carmen gets an update **in Spanish**, limited to what Rosa consented to. Billing asks for "all notes" and is **narrowed and refused**.
- At discharge: 🟠 the list restarts the pill she quit, and 🟠 adds Amaryl, a diabetes drug, though her A1c is normal. 🟡 Her weight has crept up 3.9 kg across facilities. 🟡 A lung-nodule follow-up is 307 days overdue.
- 24 hours later the ER grant **expires**. Her memory goes home with her.

## Built around real cases

Every warning pattern mirrors a **published case**. The library rebuilds each one as a minimal synthetic patient and replays it through the same engine (`npm run replay`, also in CI):

| | Result |
|---|---|
| Published incidents, teaching cases and evidence caught | **11 / 11** |
| Controls that must stay quiet | **4 / 4** |
| False hard stops | **0** |
| Replay events passed | **17 / 17** |

Sources include AHRQ PSNet case studies (including a sepsis death where an *unclear* penicillin label delayed treatment, where CARRY must **not** block), a Royal College of Pathologists write-up of the same piperacillin-tazobactam (Zosyn) failure, ISMP Canada, the Pennsylvania Patient Safety Advisory, a Maryland safety alert and a university teaching case. See **[docs/CASES.md](docs/CASES.md)**. Summaries are in our own words, with links to the originals.

## Eight warnings that need memory

Hospitals already have drug-interaction checkers. CARRY only raises what a single system **can't** see, because the facts sit in a different place, a different month, or in what the patient said out loud.

| Warning | Example | Why only memory sees it |
|---|---|---|
| Hidden allergy | Zosyn for a patient with penicillin anaphylaxis | Allergy is in another facility's chart; brand name hides the class |
| Hidden ingredient | Fragmin (pig-derived) for a patient with a pork allergy | Food allergy; drug checks never look |
| Clearance | "Codeine allergy" that was nausea; penicillin label contradicted by later amoxicillin | Her own history shows a label is wrong |
| Two doctors, one clash | Warfarin (cardiology) + Bactrim (urgent care) | The prescribers never see each other's lists |
| Prescribed vs. taken | Discharge restarts a pill she quit; family's "memory medicine" missing | Only the Listener heard it |
| Doesn't fit her story | Amaryl with no diabetes anywhere in her memory | Nothing in any facility explains the drug |
| Slow drift | Weight +3.9 kg across three facilities | Each visit looks normal on its own |
| Loose end | Overdue follow-up CT | The result went where she never returned |

Four levels keep people from tuning out: 🔴 **hard stop** (confirmed danger) · 🟠 **check first** (likely problem, with the reason) · 🟡 **heads-up** (trend or loose end) · 🟢 **clear** (memory shows a label is wrong, so treatment can go ahead). Drug-to-class matching is a **table lookup, never a language-model guess**. The agent flags; the clinician decides.

## How CARRY uses Meko

Meko is the context layer, not a bolt-on. Full detail: **[docs/MEKO.md](docs/MEKO.md)**.

| Meko | In CARRY |
|---|---|
| **Three datapacks per patient context**: `core`, `sensitive`, `shared` | Meko's guidance is that `agent_id` labels a write but **is not an access boundary**, and content that must not be found together belongs in a **separate datapack**. CARRY uses that as its access model: behavioral-health notes live in their own datapack that is never searched by default. |
| `memory_add` with structured metadata | Every fact keeps its source facility, date, verification level and verbatim words. |
| `conversation_create` / `conversation_add_message` | The Listener keeps the patient's words verbatim. Conversation id = Meko trace id, so each agent's chain shows up in Meko's Observe view. |
| `memory_get_all` / `memory_search` / `context_search` | The Gatekeeper reads, then filters by consent and grant before any agent sees a row. `context_search` reports Meko's own `token_savings`. |
| `knowledgebase_search` on the shared datapack | Collective memory: the Sentinel resolves "Zosyn" to piperacillin-tazobactam, a penicillin. |
| `memory_promote` | A pharmacist verifies a fact. It becomes verified knowledge every future agent reads as confirmed. |

The demo site runs the identical code on an in-browser mirror of these primitives (`core/memory/local.js`), so anyone can try it. `core/memory/meko.js` is the real Meko adapter: MCP over Streamable HTTP to `https://mcp.mekodata.ai/mcp`, built from the tool names and argument shapes in Meko's own installer package. `npm run meko:live` runs the whole story on real datapacks and records the run.

**Tokens:** an agent without memory would send the whole record on every call. CARRY's scoped retrieval sends about **19.7× fewer tokens** across the story's 8 agent calls (estimate, ~4 chars/token; [docs/TOKENS.md](docs/TOKENS.md)), with the same warnings.

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    C[Rural clinic chart] --> AR
    K[Cardiology] --> AR
    U[Urgent care] --> AR
    P[Patient & family<br/>EN / ES] --> L
  end
  AR[Archivist] --> GK
  L[Listener] --> GK
  GK{{Gatekeeper<br/>consent · grants · log}}
  GK --- CORE[(Meko datapack<br/>core)]
  GK --- SENS[(Meko datapack<br/>sensitive)]
  GK --- SH[(Meko datapack<br/>shared knowledge)]
  GK --> S[Sentinel<br/>8 checks]
  GK --> ER[ER briefing]
  GK --> F[Family agent]
  GK -. narrowed / denied .-> B[Billing]
  S --> CL[Clinician decides]
  S --> PH[Pharmacist verifies → memory_promote]
  ALL[[Trace: every read, write, check and access decision]]
```

More: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Run it

Requires Node 20+.

```bash
npm install
npm test            # unit + replay + story assertions
npm run replay      # scoreboard for every published case, writes docs/CASES.md
npm run tokens      # token comparison, writes docs/TOKENS.md
npm run dev         # demo site at http://localhost:5173
```

### On real Meko

**Easiest (no local setup):** create the free Meko account and the three datapacks below, add your Meko API key as a repository secret named `MEKO_API_KEY` (Settings → Secrets and variables → Actions), then run **Actions → Run on real Meko → Run workflow**. GitHub's machines run the check and the story, commit the recording, and redeploy the demo site.

**Or locally:**

1. Sign up at [cloud.mekodata.ai](https://cloud.mekodata.ai), create an API key, and create three datapacks: `carry-rosa-core`, `carry-rosa-sensitive`, `carry-shared-knowledge`.
2. `cp .env.example .env` and set `MEKO_API_KEY`.
3. `npm run meko:check`: connects, confirms every tool CARRY uses is offered, finds the datapacks, and round-trips a canary fact to prove metadata survives. It prints the datapack ids for `.env`.
4. `npm run meko:live`: runs the Rosa story on Meko and writes `public/data/live-run.json`, which the demo site shows under **Meko memory → Recorded on Meko**.

## Repository map

```
core/
  memory/local.js      in-browser mirror of the Meko primitives
  memory/meko.js       Meko MCP client + datapack adapter
  gatekeeper.js        consent, time-limited grants, break-glass, access log
  facts.js             fact model, reaction grading, allergy relations
  warnings/engine.js   the eight checks and four levels
  agents/              Listener (EN/ES), Archivist, Sentinel, ER briefing, Family, Billing, Reviewer
  knowledge/drugs.js   drug classes, brand names, origins, interactions, indications
  story/rosa.js        the synthetic demo story
cases/library.js       published cases rebuilt as synthetic patients
scripts/               replay, tokens, meko:check, meko:live
src/                   demo site (React + Vite; design system from PersonaMail)
tests/                 node:test suite (runs in CI)
docs/                  CASES, TOKENS, MEKO, ARCHITECTURE, DEMO_SCRIPT, SUBMISSION
```

## Safety and honesty

- **Not a medical device.** A hackathon prototype; not cleared for clinical use; no HIPAA-compliance claim.
- **Synthetic data only.** Rosa, Carmen and every facility in the story are invented. The drug table covers only the demo's drugs.
- **Agents flag, people decide.** No agent chooses a drug.
- **Published cases, honestly used.** De-identified sources, our own summaries, links to originals, and any reconstruction assumption stated.

---

Built by **Robert Patterson** (Sonoran Palm Solutions LLC, Gila Bend, Arizona) for ContextCon on HackerEarth, with Meko by YugabyteDB.

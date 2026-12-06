# HackerEarth submission text

**Project name:** CARRY: medical memory that belongs to the patient

**Theme:** Challenge 6, Patient Context, Governed (with Challenge 7, Show Your Work, built in)

**Tagline:** Five care agents share one patient-owned memory on Meko, so an allergy recorded in a small-town clinic stops a deadly order in a city ER, and every warning shows exactly where it came from.

**Description:**

Care breaks at handoffs. A penicillin anaphylaxis written in a rural clinic's paper chart, a pill the patient quietly stopped, a drug started by a cardiologist in another city: each facility holds a piece and nobody holds the whole story. Published incident reports show the result again and again, for example piperacillin-tazobactam (Zosyn) given to a patient with documented penicillin anaphylaxis because the brand name hid the class.

CARRY gives each patient a medical memory that belongs to them, stored in their own Meko datapacks. A Listener keeps what the patient says verbatim in English or Spanish; an Archivist files records with their sources; a Sentinel runs eight memory-only checks (hidden allergy, hidden ingredient, clearance, cross-prescriber clash, prescribed vs. actually taken, doesn't-fit-her-story, slow drift, loose end) at four levels (hard stop, check first, heads-up, clear); an ER briefing agent sends a 30-second summary ahead of the ambulance; a family agent updates relatives in their language with only consented information.

Governance is built on Meko's own model: agent ids attribute but do not isolate, so CARRY uses separate datapacks (core, sensitive, shared) and a Gatekeeper that alone holds their handles, applies the patient's consent, issues expiring emergency grants, supports logged break-glass, and logs every decision. Pharmacist verification uses memory_promote, so confirmed facts become verified knowledge for every future agent. Every warning carries a trace back to the exact memories, facilities, dates and spoken words it rests on. The agent flags; the clinician decides.

We rebuilt 11 published cases (AHRQ PSNet, ISMP Canada, Pennsylvania Patient Safety Advisory, Royal College of Pathologists, a Maryland safety alert, a university teaching case, interaction evidence) as synthetic patients and replay them in CI: 11/11 caught, 4/4 controls quiet, 0 false hard stops. That includes a sepsis death where an unclear penicillin label delayed treatment, where CARRY deliberately does not block. Scoped retrieval uses about 19.7× fewer tokens than full-record prompts (estimate) with identical warnings.

All patients are synthetic. CARRY is a prototype, not a medical device.

**How Meko is used:** three datapacks per patient context as the access boundary; memory_add with structured provenance metadata; conversation_create / conversation_add_message for verbatim capture and per-agent traces; memory_get_all / memory_search / context_search for gated recall (with Meko token_savings recorded); knowledgebase_search on a shared knowledge datapack (collective memory); memory_promote for verified facts. Details: docs/MEKO.md.

**Links:**
- Repository: https://github.com/xbob13/carry
- Live demo: https://xbob13.github.io/carry/
- Demo video: *(add YouTube/Loom link)*

**Built with:** Meko by YugabyteDB (MCP), JavaScript (ES modules), React, Vite, Tailwind CSS, node:test.

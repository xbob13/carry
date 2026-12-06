# Demo video script (target 4:30, limit 5:00)

Record the demo site full-screen (https://xbob13.github.io/carry/ or `npm run dev`). Use ← → to step through the story. Times are targets.

---

**0:00–0:20 · Cold open** *(Story page, step "ER orders Zosyn", hard-stop card visible)*

> "A woman arrives at an ER unconscious. The sepsis protocol orders Zosyn. Her chart here says no penicillin allergy. Fifteen years ago, a penicillin shot closed her throat. That fact is in a paper chart in a small-town clinic, and in something she said out loud three months ago. This is CARRY."

**0:20–0:50 · The idea** *(scroll to the top: headline and stat tiles)*

> "Today every hospital keeps its own copy of a patient, and something gets lost at every handoff. CARRY gives each patient a medical memory that belongs to her, in her own Meko datapacks. Five agents share it through a Gatekeeper. Every warning shows where it came from, and the clinician always decides. Everything on this page is computed live by the real engine."

**0:50–1:40 · History builds up** *(step through s01, s05, s06, s08 quickly)*

> "2011: anaphylaxis at the rural clinic. 2025: she tells our Listener, in Spanish, that she quit her blood pressure pill because of a cough. No chart knows. A Phoenix cardiologist starts warfarin. In September she says 'penicilina no' and tells us her daughter Carmen may know about her medicines, allergies, appointments and hospital stays, but not her counseling."

**1:40–2:05 · Two doctors** *(s10)*

> "An urgent care in another town prescribes Bactrim. CARRY catches the clash with warfarin from a different prescriber. A pharmacist sets an INR check, and the INR comes back high. Caught early."

**2:05–3:15 · The catch** *(s12 → s13 → s14, open 'Why? Trace')*

> "She's found unresponsive. EMS activates CARRY, which opens a time-limited grant. The briefing reaches the ER before she does: penicillin anaphylaxis, the pill she really stopped, warfarin plus recent Bactrim, check the INR."
>
> "Then the order: Zosyn. Hard stop. Zosyn is piperacillin-tazobactam, a penicillin. Click 'Why?': the 2011 clinic chart, and her own words, 'la inyección me cerró la garganta.' This exact failure is a published incident; it's in our case library."
>
> *(s15, s16)* "The doctor switches to cefepime. CARRY says check first, not stop, and explains why. Morphine: cleared, because the 'codeine allergy' was nausea. Loud only when it should be."

**3:15–3:45 · Governed context** *(s17, s18, s19; then the Gatekeeper page)*

> "A pharmacist verifies the allergy, and Meko's memory_promote makes it verified knowledge for every future agent. Carmen gets a Spanish update with only what Rosa allowed. Billing asks for all notes and gets encounter records only. The sensitive datapack refuses it. Meko says an agent id is not an access boundary, so CARRY uses separate datapacks and a Gatekeeper that holds the keys."

**3:45–4:10 · Real cases** *(Real cases page)*

> "Every warning is built around published cases: PSNet, ISMP, a Royal College of Pathologists write-up. We rebuilt each as a synthetic patient and replayed it: 11 of 11 caught, 4 of 4 controls quiet, zero false hard stops. That includes a sepsis death where an unclear penicillin label delayed treatment, where blocking would be the wrong answer."

**4:10–4:30 · Meko and close** *(Meko memory page, then the token tile)*

> "Meko is the only memory: datapacks, verbatim conversations, shared knowledge, promotion, and traces. Scoped retrieval cuts tokens about twentyfold with the same warnings. Her story didn't get lost on the way. That's CARRY."

---

**Checklist before recording:** run `npm run meko:live` once so the Meko memory page shows a recorded Meko run; close other tabs; 1440×900 or larger; browser zoom 100%.

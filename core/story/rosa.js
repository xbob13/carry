import { evaluate } from '../warnings/engine.js';

// The demo story. Rosa Delgado is a SYNTHETIC patient: every name, facility
// and date below is invented for the demo. The failure patterns are not
// invented; each one mirrors a published case in cases/library.js.

export const ROSA = {
  id: 'rosa',
  name: 'Rosa Delgado',
  age: 68,
  sex: 'F',
  language: 'Spanish at home, some English',
  town: 'San Lucio, AZ (fictional), about an hour from the nearest hospital',
};

const CLINIC = 'San Lucio Rural Health Clinic';
const CARDIO = 'Valley Heart Cardiology, Phoenix';
const URGENT = 'Pinal QuickCare Urgent Care';
const ED = 'Saguaro General Hospital ED';
const PHARM = 'Main Street Pharmacy';

const rec = (facility, date, extra = {}) => ({ kind: 'record', facility, date, ...extra });

export const STORY = {
  patient: ROSA,
  start: '2011-03-14T09:00:00Z',
  steps: [
    {
      id: 's01', at: '2011-03-14T15:00:00Z', chapter: 'History', title: 'A shot that closed her throat',
      narrative: 'At the rural clinic Rosa gets a penicillin shot for strep throat and goes into anaphylaxis. The clinic gives epinephrine and writes it in her paper chart. That chart never leaves the building.',
      run: async (s) => {
        await s.archivist.ingest({ type: 'allergy', category: 'drug', substance: 'penicillin', reaction: 'anaphylaxis: throat swelling and low blood pressure minutes after a penicillin G benzathine injection; epinephrine given', verification: 'verified', onset_date: '2011-03-14', source: rec(CLINIC, '2011-03-14', { doc: 'scanned paper chart' }) });
        await s.archivist.ingest({ type: 'administration', drug: 'penicillin G benzathine', outcome: 'reaction (anaphylaxis)', source: rec(CLINIC, '2011-03-14') });
      },
    },
    {
      id: 's02', at: '2014-05-02T15:00:00Z', chapter: 'History', title: 'A "codeine allergy" that is really nausea',
      narrative: 'Codeine upset her stomach once. It goes on her list as an allergy anyway.',
      run: async (s) => s.archivist.ingest({ type: 'allergy', category: 'drug', substance: 'codeine', reaction: 'nausea', verification: 'reported', source: rec(CLINIC, '2014-05-02') }),
    },
    {
      id: 's03', at: '2023-04-10T15:00:00Z', chapter: 'History', title: 'Grief counseling (kept apart)',
      narrative: 'After her husband dies she sees a counselor. CARRY files that note in a separate sensitive datapack that no agent can search by default.',
      run: async (s) => s.archivist.ingest({ type: 'note', category: 'behavioral health', summary: 'Grief counseling, 6 sessions.', source: rec('Desert Bloom Counseling', '2023-04-10') }, { datapack: 'sensitive' }),
    },
    {
      id: 's04', at: '2024-09-18T15:00:00Z', chapter: 'History', title: 'Blood pressure pill',
      narrative: 'The clinic diagnoses high blood pressure and starts lisinopril.',
      run: async (s) => {
        await s.archivist.ingest({ type: 'condition', name: 'hypertension', source: rec(CLINIC, '2024-09-18') });
        await s.archivist.ingest({ type: 'medication', drug: 'lisinopril', display: 'lisinopril', dose: '10 mg daily', status: 'active', prescriber: CLINIC, source: rec(CLINIC, '2024-09-18') });
      },
    },
    {
      id: 's05', at: '2025-01-22T16:00:00Z', chapter: 'History', title: '"I stopped the pressure pill"',
      narrative: 'On a phone check-in Rosa tells the Listener she quit the blood pressure pill because of a cough. No chart anywhere records it.',
      run: async (s) => s.listener.hear({ speaker: 'Rosa', who: 'patient', lang: 'es', text: 'Dejé la pastilla de la presión, la que me daba tos.', translation: 'I stopped the blood pressure pill, the one that gave me a cough.', facility: 'CARRY phone check-in', date: '2025-01-22' }),
    },
    {
      id: 's06', at: '2025-08-05T17:00:00Z', chapter: 'History', title: 'Phoenix cardiologist starts warfarin',
      narrative: 'A cardiologist in Phoenix finds atrial fibrillation and starts warfarin. A chest CT that day shows a small lung nodule and recommends a repeat scan in six months. Their allergy list only says "codeine".',
      run: async (s) => {
        await s.archivist.ingest({ type: 'condition', name: 'atrial fibrillation', source: rec(CARDIO, '2025-08-05') });
        await s.archivist.ingest({ type: 'medication', drug: 'warfarin', display: 'warfarin', dose: '5 mg daily', status: 'active', prescriber: CARDIO, source: rec(CARDIO, '2025-08-05') });
        await s.archivist.ingest({ type: 'result', result_id: 'ct-2025-08-05', test: 'Chest CT', finding: '9 mm nodule, right upper lobe, indeterminate', recommendation: 'Repeat chest CT in 6 months', follow_up_due: '2026-02-05', suspicious: false, source: rec(CARDIO, '2025-08-05') });
        await s.archivist.ingest({ type: 'vital', name: 'weight', value: 71.0, unit: 'kg', source: rec(CARDIO, '2025-08-05') });
      },
    },
    {
      id: 's07', at: '2026-06-10T16:00:00Z', chapter: 'History', title: 'Routine clinic visit',
      narrative: 'Weight 72.1 kg. Her A1c is normal: she does not have diabetes.',
      run: async (s) => {
        await s.archivist.ingest({ type: 'vital', name: 'weight', value: 72.1, unit: 'kg', source: rec(CLINIC, '2026-06-10') });
        await s.archivist.ingest({ type: 'vital', name: 'HbA1c', value: '5.6', unit: '%', source: rec(CLINIC, '2026-06-10') });
      },
    },
    {
      id: 's08', at: '2026-09-02T16:00:00Z', chapter: 'History', title: '"Penicilina no"',
      narrative: 'Rosa tells the Listener about the shot that closed her throat, mentions swollen ankles, and says what her daughter Carmen may know.',
      run: async (s) => {
        await s.listener.hear({ speaker: 'Rosa', who: 'patient', lang: 'es', text: 'Penicilina no. Hace años la inyección me cerró la garganta. Y se me hinchan los tobillos últimamente.', translation: 'No penicillin. Years ago the shot closed my throat. And my ankles have been swelling lately.', facility: 'CARRY phone check-in', date: '2026-09-02' });
        await s.listener.hear({ speaker: 'Rosa', who: 'patient', lang: 'es', text: 'Carmen puede saber de mis medicinas, mis alergias, mis citas y si estoy en el hospital. Lo de la consejería no.', translation: 'Carmen can know about my medicines, my allergies, my appointments and if I am in the hospital. Not the counseling.', facility: 'CARRY phone check-in', date: '2026-09-02' });
      },
    },
    {
      id: 's09', at: '2026-10-28T16:00:00Z', chapter: 'History', title: 'Another clinic visit',
      narrative: 'Weight 74.6 kg, blood pressure 148/92. Nothing looks alarming on its own.',
      run: async (s) => {
        await s.archivist.ingest({ type: 'vital', name: 'weight', value: 74.6, unit: 'kg', source: rec(CLINIC, '2026-10-28') });
        await s.archivist.ingest({ type: 'vital', name: 'blood pressure', value: '148/92', source: rec(CLINIC, '2026-10-28') });
      },
    },
    {
      id: 's10', at: '2026-11-20T18:00:00Z', chapter: 'Two doctors', title: 'Urgent care prescribes Bactrim',
      narrative: 'A urinary infection. An urgent care in another town prescribes Bactrim. They do not know about the warfarin.',
      run: async (s) => {
        const result = await s.sentinel.check({ kind: 'order', drug: 'Bactrim DS', prescriber: URGENT });
        await s.archivist.ingest({ type: 'medication', drug: 'sulfamethoxazole-trimethoprim', display: 'Bactrim DS', dose: '1 tab twice daily x 7 days', status: 'active', end_date: '2026-11-27', prescriber: URGENT, source: rec(URGENT, '2026-11-20') });
        await s.archivist.ingest({ type: 'condition', name: 'urinary tract infection', source: rec(URGENT, '2026-11-20') });
        const w = result.warnings.find((x) => x.type === 'prescriber_clash');
        if (w) await s.pharmacist.decide({ warning: w, decision: 'accepted with a plan', reason: 'Called the urgent care and cardiology. INR check on 11/24; cardiology to review the warfarin dose.', about: 'sulfamethoxazole-trimethoprim+warfarin', facility: PHARM, date: '2026-11-20' });
        return result;
      },
    },
    {
      id: 's11', at: '2026-11-24T15:00:00Z', chapter: 'Two doctors', title: 'INR comes back high',
      narrative: 'INR 3.4, above her target. The pharmacist plan caught it early.',
      run: async (s) => s.archivist.ingest({ type: 'vital', name: 'INR', value: 3.4, source: rec(CLINIC, '2026-11-24') }),
    },
    {
      id: 's12', at: '2026-12-06T14:41:00Z', chapter: 'The collapse', title: 'Found unresponsive. 911.',
      narrative: 'A neighbor finds Rosa unresponsive. She cannot tell anyone anything. Carmen is an hour away. EMS activates CARRY, which opens a time-limited grant for the ER.',
      run: async (s) => {
        s.gk.grant({ grantee: 'er-briefing', until: '2026-12-10T19:00:00Z', reason: `EMS activation, en route to ${ED}` });
        s.gk.grant({ grantee: 'clinician', until: '2026-12-10T19:00:00Z', reason: `EMS activation, en route to ${ED}` });
        await s.archivist.ingest({ type: 'encounter', facility: ED, reason: 'emergency', time: '7:41 AM', source: { kind: 'ems', facility: 'County EMS', date: '2026-12-06' } });
      },
    },
    {
      id: 's13', at: '2026-12-06T14:52:00Z', chapter: 'The collapse', title: 'Briefing reaches the ER before she does',
      narrative: 'The ER briefing agent reads only her core memory under the grant and sends a 30-second summary ahead of the ambulance.',
      run: async (s) => s.er.prepare({ destination: ED, situation: 'Found unresponsive at home; fever and BP 82/50 per EMS; suspected sepsis, likely urinary source. Cannot give a history.' }),
    },
    {
      id: 's14', at: '2026-12-06T15:31:00Z', chapter: 'The catch', title: 'ER orders Zosyn',
      narrative: "The ER's own record says \"codeine\" and nothing else. Sepsis protocol orders Zosyn. The name doesn't say penicillin.",
      highlight: true,
      run: async (s) => {
        await s.archivist.ingest({ type: 'vital', name: 'weight', value: 76.0, unit: 'kg', source: rec(ED, '2026-12-06') });
        const result = await s.sentinel.check({ kind: 'order', drug: 'Zosyn 4.5 g IV', prescriber: `${ED} physician` });
        const stop = result.warnings.find((w) => w.level === 'stop');
        if (stop) await s.clinician.decide({ warning: stop, decision: 'cancelled the order', reason: 'Switching class per the beta-lactam allergy protocol.', facility: ED });
        return result;
      },
    },
    {
      id: 's15', at: '2026-12-06T15:34:00Z', chapter: 'The catch', title: 'Doctor switches to cefepime',
      narrative: 'A different class. CARRY says check first, not stop, and explains why. The doctor decides.',
      run: async (s) => {
        const result = await s.sentinel.check({ kind: 'order', drug: 'cefepime 2 g IV', prescriber: `${ED} physician` });
        const w = result.warnings[0];
        if (w) await s.clinician.decide({ warning: w, decision: 'proceeded with monitoring', reason: 'Cefepime per protocol, first dose observed.', facility: ED });
        return result;
      },
    },
    {
      id: 's16', at: '2026-12-06T15:40:00Z', chapter: 'The catch', title: 'Morphine for pain: cleared',
      narrative: 'Her chart says "codeine allergy". CARRY clears it: the reaction was nausea, which is not an allergy.',
      run: async (s) => s.sentinel.check({ kind: 'order', drug: 'morphine 2 mg IV', prescriber: `${ED} physician` }),
    },
    {
      id: 's17', at: '2026-12-06T15:45:00Z', chapter: 'The catch', title: 'Pharmacist verifies the allergy',
      narrative: 'The ER pharmacist confirms the penicillin anaphylaxis. It is promoted to verified knowledge in her datapack, so the next hospital never has to find it out the hard way.',
      run: async (s) => {
        const facts = await s.gk.read({ agent: 'pharmacist', datapack: 'core', purpose: 'verify allergy', types: ['allergy'] });
        const ids = facts.filter((f) => f.metadata.substance === 'penicillin').map((f) => f.id);
        return s.pharmacist.verify({ factIds: ids, reason: 'Clinic chart (2011, epinephrine given) and patient statement agree: penicillin anaphylaxis.' });
      },
    },
    {
      id: 's18', at: '2026-12-06T16:10:00Z', chapter: 'The family', title: 'Carmen gets an update in Spanish',
      narrative: 'Only what Rosa agreed to share. Nothing from counseling.',
      run: async (s) => {
        const es = await s.family.update({ lang: 'es', context: { changedOrder: 'Zosyn → cefepime' } });
        const en = await s.family.update({ lang: 'en', context: { changedOrder: 'Zosyn → cefepime' } });
        return { ...es, english: en.message };
      },
    },
    {
      id: 's19', at: '2026-12-06T17:00:00Z', chapter: 'The gate', title: 'Billing asks for "all notes"',
      narrative: 'The billing agent asks for every note for the claim. The Gatekeeper narrows it to encounter records and refuses the sensitive datapack.',
      run: async (s) => s.billing.requestClaimRecords(),
    },
    {
      id: 's20', at: '2026-12-09T17:00:00Z', chapter: 'Going home', title: 'Discharge list has two problems',
      narrative: 'A dictated discharge list restarts lisinopril and adds Amaryl, a diabetes drug. She quit one and does not have the condition for the other.',
      run: async (s) => s.sentinel.check({
        kind: 'med_list',
        listName: 'the discharge list',
        items: [
          { drug: 'warfarin', dose: '5 mg daily' },
          { drug: 'lisinopril', dose: '10 mg daily' },
          { drug: 'Amaryl', dose: '5 mg daily' },
        ],
      }),
    },
    {
      id: 's21', at: '2026-12-09T17:05:00Z', chapter: 'Going home', title: 'What nobody was watching',
      narrative: 'Before she leaves, CARRY reviews the trends no single visit could see.',
      run: async (s) => {
        const facts = await s.gk.read({ agent: 'sentinel', datapack: 'core', purpose: 'discharge review: trends and loose ends' });
        const warnings = evaluate({ kind: 'review' }, facts, { now: s.clock.now() });
        s.trace.add({ agent: 'sentinel', action: 'review', datapack: 'core', detail: `Discharge review: ${warnings.length} heads-up item(s).`, level: warnings[0]?.level, retrieved: warnings.flatMap((w) => w.evidence.map((e) => e.factId)) });
        return { event: { kind: 'review' }, warnings };
      },
    },
    {
      id: 's22', at: '2026-12-10T19:30:00Z', chapter: 'Going home', title: 'The ER grant expires',
      narrative: 'Twenty-four hours after discharge the ER loses access automatically. Her memory goes home with her.',
      run: async (s) => {
        s.gk.revoke('er-briefing', 'Grant expired 24 hours after discharge.');
        s.gk.revoke('clinician', 'Grant expired 24 hours after discharge.');
        try {
          await s.gk.read({ agent: 'er-briefing', datapack: 'core', purpose: 'late lookup' });
          return { decision: 'granted' };
        } catch (e) {
          return { decision: 'denied', reason: e.decision?.reason };
        }
      },
    },
  ],
};

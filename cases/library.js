// The case library: published incidents and teaching cases, each rebuilt as
// a minimal SYNTHETIC patient that reproduces the failure pattern, then
// replayed through CARRY's real engine (scripts/replay.mjs, tests/).
//
// Ground rules
// - Only published, de-identified material. No real patient records.
// - Summaries are in our own words; follow the link for the original.
// - Each replay is a reconstruction. Where the reconstruction had to assume a
//   detail the source does not give, `assumptions` says so.
// - kind: incident (a reported real event), teaching (a training scenario),
//   evidence (published interaction evidence), control (should stay quiet).

const rec = (facility, date, extra = {}) => ({ kind: 'record', facility, date, ...extra });

export const CASES = [
  {
    id: 'C01',
    title: 'Penicillin anaphylaxis, brand-name order for piperacillin-tazobactam',
    kind: 'incident',
    pattern: 'hidden_allergy',
    source: {
      publisher: 'Royal College of Pathologists (UK), case write-up',
      title: 'Piperacillin-tazobactam given despite documented penicillin anaphylaxis',
      url: 'https://rcpath.org/asset/06AE5EF2%2D1178%2D47B6%2DBCD5E312F8575B4A',
    },
    summary: 'A patient documented as having anaphylaxis to penicillin was prescribed and given piperacillin-tazobactam and went into anaphylaxis (they survived). The review named three causes: not realizing the drug contains penicillin, not checking before giving, and prescribing by brand name.',
    setup: [
      { type: 'allergy', category: 'drug', substance: 'penicillin', reaction: 'anaphylaxis', verification: 'documented', source: rec('Previous hospital record', '2019-02-01') },
    ],
    events: [{ event: { kind: 'order', drug: 'Tazocin 4.5 g IV' }, expect: { must: [{ type: 'hidden_allergy', level: 'stop' }] } }],
  },
  {
    id: 'C02',
    title: 'Allergy in the nursing-home papers, not in the hospital computer',
    kind: 'teaching',
    pattern: 'hidden_allergy',
    source: {
      publisher: 'Washington State University interprofessional error-disclosure case',
      title: 'Piperacillin/tazobactam (Zosyn) case, physician role',
      url: 'https://learning.medicine.wsu.edu/wp-content/uploads/sites/4/2024/03/Error-Disclosure-case-physician.pdf',
    },
    summary: 'A 92-year-old arrives from a skilled nursing facility with pneumonia. The penicillin allergy (hives and abdominal cramping a year earlier) is in the facility records that came along, but the hospital computer lists only codeine. Zosyn is started and anaphylaxis follows within about 20 minutes.',
    setup: [
      { type: 'allergy', category: 'drug', substance: 'penicillin', reaction: 'hives and abdominal cramping after oral penicillin', verification: 'documented', source: rec('Skilled nursing facility transfer records', '2025-03-01') },
      { type: 'allergy', category: 'drug', substance: 'codeine', reaction: 'not recorded', verification: 'documented', source: rec('Hospital EHR', '2024-01-10') },
    ],
    events: [{ event: { kind: 'order', drug: 'Zosyn 3.375 g IV q6h' }, expect: { must: [{ type: 'hidden_allergy', level: 'stop' }] } }],
  },
  {
    id: 'C03',
    title: 'DRESS from cephalexin lost in an EHR migration',
    kind: 'incident',
    pattern: 'hidden_allergy',
    source: {
      publisher: 'AHRQ PSNet WebM&M',
      title: 'Abramson EL, Kaushal R. DRESSed for Failure (2013)',
      url: 'https://psnet.ahrq.gov/web-mm/dressed-failure',
    },
    summary: 'A non-verbal patient had a severe drug reaction (DRESS) to cephalexin, recorded in the old EHR only as an "allergy". The hospital chose not to migrate old allergy lists. In the ED she got IV ceftriaxone and was sent home on cephalexin, and came back a week later critically ill.',
    setup: [
      { type: 'allergy', category: 'drug', substance: 'cephalexin', reaction: 'DRESS (drug rash with eosinophilia and systemic symptoms)', verification: 'documented', source: rec('Old EHR (before migration)', '2010-06-01') },
    ],
    events: [
      { event: { kind: 'order', drug: 'ceftriaxone 1 g IV' }, expect: { must: [{ type: 'hidden_allergy', level: 'stop' }] } },
      { event: { kind: 'order', drug: 'cephalexin 500 mg PO' }, expect: { must: [{ type: 'hidden_allergy', level: 'stop' }] } },
    ],
  },
  {
    id: 'C04',
    title: 'An unclear penicillin label that delayed sepsis treatment',
    kind: 'incident',
    pattern: 'clearance',
    source: {
      publisher: 'AHRQ PSNet WebM&M',
      title: 'Blumenthal K. Delayed Sepsis Management Due to Ambiguous Allergy (2019)',
      url: 'https://psnet.ahrq.gov/web-mm/delayed-sepsis-management-due-ambiguous-allergy',
    },
    summary: 'A 75-year-old in septic shock had a penicillin "hives" label of unclear date that no clinician had witnessed. The label held back the usual antibiotics, he went about six hours without gram-negative coverage, and he died. The commentary notes most penicillin labels are disproved on testing and cephalosporins like cefepime are generally tolerated.',
    setup: [
      { type: 'allergy', category: 'drug', substance: 'penicillin', reaction: 'hives (date unknown, not witnessed)', verification: 'unverified', source: rec('Hospital EHR', '2018-01-01') },
    ],
    events: [
      { event: { kind: 'order', drug: 'piperacillin-tazobactam 4.5 g IV' }, expect: { must: [{ type: 'hidden_allergy', level: 'check' }], mustNot: [{ level: 'stop' }] } },
      { event: { kind: 'order', drug: 'cefepime 2 g IV' }, expect: { must: [{ type: 'hidden_allergy', level: 'headsup' }], mustNot: [{ level: 'stop' }, { level: 'check' }] } },
    ],
    note: 'Pass means CARRY does not hard-stop the antibiotic over an unverified label, and offers a path that does not delay treatment.',
  },
  {
    id: 'C05',
    title: 'Pork allergy and a pig-derived blood thinner',
    kind: 'incident',
    pattern: 'hidden_ingredient',
    source: {
      publisher: 'ISMP Canada, community pharmacy incident analysis (hospital discharge)',
      title: 'Medication Incidents Associated with Hospital Discharge',
      url: 'https://www.ismp-canada.org/download/posters/Poster33-MedicationIncidentsAssociatedWithHospitalDischarge.pdf',
    },
    summary: 'The hospital knew about a patient\'s pork allergy; the community pharmacy filling the discharge prescription for Fragmin (dalteparin) did not. The pharmacy caught it by talking with the patient and prescriber.',
    setup: [
      { type: 'allergy', category: 'food', substance: 'pork', reaction: 'not recorded', verification: 'documented', source: rec('Hospital record', '2024-05-01') },
    ],
    events: [{ event: { kind: 'order', drug: 'Fragmin 5000 units SC daily' }, expect: { must: [{ type: 'hidden_ingredient', level: 'check' }] } }],
  },
  {
    id: 'C06',
    title: 'Amaryl 5 mg written where ramipril 5 mg was meant',
    kind: 'incident',
    pattern: 'doesnt_fit',
    source: {
      publisher: 'Maryland Office of Health Care Quality, patient safety alert (2007)',
      title: 'Medication reconciliation error between a hospital and a long term care facility',
      url: 'https://health.maryland.gov:443/ohcq/hos/Docs/Alerts/alert-v4-n1-spr2007.pdf',
    },
    summary: 'A dictated hospital transfer summary listed the diabetes drug Amaryl 5 mg in place of the blood pressure drug ramipril 5 mg; review of the dictation showed the physician had misspoken.',
    assumptions: 'The reconstruction assumes no diabetes was recorded for this patient. We could not open the full alert to confirm that detail.',
    setup: [
      { type: 'condition', name: 'hypertension', source: rec('Hospital record', '2006-11-01') },
      { type: 'medication', drug: 'ramipril', dose: '5 mg daily', status: 'active', source: rec('Hospital record', '2006-11-01') },
    ],
    events: [
      {
        event: { kind: 'med_list', listName: 'the transfer summary', items: [{ drug: 'Amaryl', dose: '5 mg daily' }], previousList: [{ drug: 'ramipril', dose: '5 mg daily' }] },
        expect: { must: [{ type: 'doesnt_fit', level: 'check' }] },
      },
    ],
  },
  {
    id: 'C07',
    title: 'Warfarin stopped at discharge, delivered by mail anyway',
    kind: 'incident',
    pattern: 'prescribed_vs_taken',
    source: {
      publisher: 'AHRQ PSNet WebM&M',
      title: 'Discontinued Medications: Are They Really Discontinued?',
      url: 'https://psnet.ahrq.gov/web-mm/discontinued-medications-are-they-really-discontinued',
    },
    summary: 'Warfarin was left off a patient\'s discharge medication list, but a few days after he got home his outpatient pharmacy mailed him warfarin anyway.',
    setup: [
      { type: 'medication', drug: 'warfarin', dose: '5 mg daily', status: 'stopped', reason: 'discontinued in hospital', source: rec('Hospital discharge', '2024-03-01') },
      { type: 'dispense', drug: 'warfarin', pharmacy: 'Mail-order pharmacy', source: rec('Mail-order pharmacy', '2024-03-05') },
    ],
    events: [{ event: { kind: 'med_list', listName: 'his home medication review', items: [] }, expect: { must: [{ type: 'prescribed_vs_taken', level: 'check' }] } }],
  },
  {
    id: 'C08',
    title: '"She takes a memory medicine": the missing patch',
    kind: 'incident',
    pattern: 'prescribed_vs_taken',
    source: {
      publisher: 'AHRQ PSNet WebM&M',
      title: 'Medication Reconciliation With a Twist (or Dare We Say, a Patch?)',
      url: 'https://psnet.ahrq.gov/web-mm/medication-reconciliation-twist-or-dare-we-say-patch',
    },
    summary: 'The family said the patient used a "memory medicine", but the admission reconciliation list had no dementia drug. The outpatient pharmacy confirmed a weekly cholinesterase-inhibitor patch.',
    setup: [
      { type: 'statement', who: 'family', speaker: 'Daughter', verbatim: 'She takes a memory medicine, it is a patch.', claims: [{ kind: 'taking', indication: 'dementia', label: 'memory medicine' }], source: { kind: 'family', facility: 'Admission interview', date: '2023-05-02' } },
      { type: 'dispense', drug: 'rivastigmine patch', pharmacy: 'Outpatient pharmacy', source: rec('Outpatient pharmacy', '2023-04-25') },
    ],
    events: [{ event: { kind: 'med_list', listName: 'the admission medication list', items: [{ drug: 'metoprolol', dose: '25 mg daily' }] }, expect: { must: [{ type: 'prescribed_vs_taken', level: 'check' }] } }],
  },
  {
    id: 'C09',
    title: 'A spiculated lung nodule in the full report, not the summary',
    kind: 'incident',
    pattern: 'loose_end',
    source: {
      publisher: 'AHRQ PSNet WebM&M',
      title: 'Lee CS, Hess CP. The Fluidity of Diagnostic "Wet Reads" (2016)',
      url: 'https://psnet.ahrq.gov/web-mm/fluidity-diagnostic-wet-reads',
    },
    summary: 'An ED chest CT was read as negative for dissection. The formal report also described a suspicious 1.2 cm spiculated nodule, but the after-visit summary did not, the patient missed follow-up, and the nodule was noticed months later.',
    setup: [
      { type: 'result', result_id: 'ct-1', test: 'Chest CT', finding: '1.2 cm spiculated nodule, right upper lobe, suspicious for malignancy', recommendation: 'Further evaluation recommended', follow_up_due: '2015-04-01', suspicious: true, source: rec('Emergency department', '2015-03-01') },
    ],
    now: '2015-09-01T12:00:00Z',
    events: [{ event: { kind: 'review' }, expect: { must: [{ type: 'loose_end', level: 'check' }] } }],
  },
  {
    id: 'C10',
    title: 'Warfarin from one doctor, Bactrim from another',
    kind: 'evidence',
    pattern: 'prescriber_clash',
    source: {
      publisher: 'Malone, Horn, Hansten, Reese: warfarin + sulfamethoxazole-trimethoprim decision table; and a cohort of warfarin users given high-risk antibiotics',
      title: 'Warfarin-Bactrim decision table',
      url: 'https://zenodo.org/records/1472464/files/Warfarin-Bactrim%20Decision%20Table-V2.pdf',
      also: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4116816',
    },
    summary: 'Sulfamethoxazole-trimethoprim can strengthen warfarin\'s effect, raising the INR and bleeding risk. Warfarin users who are prescribed high-risk antibiotics have more serious bleeding.',
    setup: [
      { type: 'medication', drug: 'warfarin', dose: '5 mg daily', status: 'active', prescriber: 'Cardiology clinic', source: rec('Cardiology clinic', '2025-01-10') },
    ],
    events: [{ event: { kind: 'order', drug: 'Bactrim DS', prescriber: 'Urgent care' }, expect: { must: [{ type: 'prescriber_clash', level: 'check' }] } }],
  },
  {
    id: 'C11',
    title: 'Vancomycin ordered and processed despite a vancomycin allergy',
    kind: 'incident',
    pattern: 'hidden_allergy',
    source: {
      publisher: 'Pennsylvania Patient Safety Advisory, 2008;5(3):75-80',
      title: 'Medication Errors Associated with Documented Allergies',
      url: 'https://patientsafety.pa.gov/ADVISORIES/Pages/200809_75.aspx',
    },
    summary: 'Among the allergy-related error reports analyzed, a vancomycin order was processed even though the patient had a documented vancomycin allergy. The advisory counts 3,813 allergy-related medication error reports, 61 of which harmed the patient.',
    assumptions: 'The reaction type is not given in the excerpt we could read, so the reconstruction records it as "not recorded".',
    setup: [
      { type: 'allergy', category: 'drug', substance: 'vancomycin', reaction: 'not recorded', verification: 'documented', source: rec('Hospital record', '2007-01-01') },
    ],
    events: [{ event: { kind: 'order', drug: 'vancomycin 1 g IV q24h' }, expect: { must: [{ type: 'hidden_allergy', level: 'check' }] } }],
  },

  // ---- Controls: CARRY must stay quiet (or clear) here -----------------------
  {
    id: 'K01',
    title: 'Control: penicillin anaphylaxis, vancomycin ordered',
    kind: 'control',
    pattern: 'none',
    summary: 'Vancomycin is not a beta-lactam. A penicillin allergy is no reason to stop it.',
    setup: [{ type: 'allergy', category: 'drug', substance: 'penicillin', reaction: 'anaphylaxis', verification: 'verified', source: rec('Clinic', '2015-01-01') }],
    events: [{ event: { kind: 'order', drug: 'vancomycin 1 g IV' }, expect: { none: true } }],
  },
  {
    id: 'K02',
    title: 'Control: no allergies, Zosyn ordered',
    kind: 'control',
    pattern: 'none',
    summary: 'Nothing in memory argues against the order.',
    setup: [],
    events: [{ event: { kind: 'order', drug: 'Zosyn 4.5 g IV' }, expect: { none: true } }],
  },
  {
    id: 'K03',
    title: 'Control: "codeine allergy" that was nausea, morphine ordered',
    kind: 'control',
    pattern: 'clearance',
    summary: 'Nausea is an intolerance. CARRY should clear the order, not block it.',
    setup: [{ type: 'allergy', category: 'drug', substance: 'codeine', reaction: 'nausea', verification: 'reported', source: rec('Clinic', '2014-05-02') }],
    events: [{ event: { kind: 'order', drug: 'morphine 2 mg IV' }, expect: { must: [{ type: 'clearance', level: 'clear' }], mustNot: [{ level: 'stop' }, { level: 'check' }] } }],
  },
  {
    id: 'K04',
    title: 'Control: penicillin label contradicted by later amoxicillin',
    kind: 'control',
    pattern: 'clearance',
    summary: 'A childhood "penicillin allergy" label, then amoxicillin given in 2019 without a reaction. Her own history clears the label.',
    setup: [
      { type: 'allergy', category: 'drug', substance: 'penicillin', reaction: 'rash as a child, unclear', verification: 'reported', onset_date: '1975-01-01', source: { kind: 'patient', facility: 'Intake', date: '2010-01-01' } },
      { type: 'administration', drug: 'amoxicillin', outcome: 'tolerated', source: rec('Urgent care', '2019-06-12') },
    ],
    events: [{ event: { kind: 'order', drug: 'amoxicillin 500 mg PO' }, expect: { must: [{ type: 'clearance', level: 'clear' }], mustNot: [{ level: 'stop' }] } }],
  },
];

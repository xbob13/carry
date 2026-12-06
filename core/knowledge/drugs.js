// CARRY shared clinical knowledge.
//
// This is the deterministic layer. Drug-to-class matching, hidden ingredients,
// interactions and indications are table lookups, never language-model guesses.
// In live mode the same tables are uploaded to the shared Meko knowledge
// datapack (scripts/live-meko.mjs) so every agent reads one copy of them.
//
// DEMO DATA: this table covers the drugs used in the story and the case
// library. It is not a complete formulary and is not for clinical use.

export const DRUGS = {
  // --- Penicillins (beta-lactams) -------------------------------------------
  'piperacillin-tazobactam': {
    name: 'piperacillin-tazobactam',
    brands: ['Zosyn', 'Tazocin'],
    ingredients: ['piperacillin', 'tazobactam'],
    classes: ['penicillin', 'beta-lactam'],
    note: 'Piperacillin is a penicillin. The brand name does not say so.',
  },
  amoxicillin: { name: 'amoxicillin', brands: ['Amoxil'], ingredients: ['amoxicillin'], classes: ['penicillin', 'beta-lactam'] },
  'amoxicillin-clavulanate': {
    name: 'amoxicillin-clavulanate',
    brands: ['Augmentin'],
    ingredients: ['amoxicillin', 'clavulanate'],
    classes: ['penicillin', 'beta-lactam'],
    note: 'Amoxicillin is a penicillin. The brand name does not say so.',
  },
  ampicillin: { name: 'ampicillin', brands: ['Principen'], ingredients: ['ampicillin'], classes: ['penicillin', 'beta-lactam'] },
  'penicillin G benzathine': {
    name: 'penicillin G benzathine',
    brands: ['Bicillin L-A'],
    ingredients: ['penicillin G'],
    classes: ['penicillin', 'beta-lactam'],
  },
  'penicillin V': { name: 'penicillin V', brands: ['Pen VK'], ingredients: ['penicillin V'], classes: ['penicillin', 'beta-lactam'] },

  // --- Cephalosporins ---------------------------------------------------------
  cephalexin: { name: 'cephalexin', brands: ['Keflex'], ingredients: ['cephalexin'], classes: ['cephalosporin', 'beta-lactam'], generation: 1 },
  cefazolin: { name: 'cefazolin', brands: ['Ancef'], ingredients: ['cefazolin'], classes: ['cephalosporin', 'beta-lactam'], generation: 1 },
  ceftriaxone: { name: 'ceftriaxone', brands: ['Rocephin'], ingredients: ['ceftriaxone'], classes: ['cephalosporin', 'beta-lactam'], generation: 3 },
  cefepime: { name: 'cefepime', brands: ['Maxipime'], ingredients: ['cefepime'], classes: ['cephalosporin', 'beta-lactam'], generation: 4 },

  // --- Other antibiotics ------------------------------------------------------
  aztreonam: { name: 'aztreonam', brands: ['Azactam'], ingredients: ['aztreonam'], classes: ['monobactam'] },
  meropenem: { name: 'meropenem', brands: ['Merrem'], ingredients: ['meropenem'], classes: ['carbapenem', 'beta-lactam'] },
  vancomycin: { name: 'vancomycin', brands: ['Vancocin'], ingredients: ['vancomycin'], classes: ['glycopeptide'] },
  metronidazole: { name: 'metronidazole', brands: ['Flagyl'], ingredients: ['metronidazole'], classes: ['nitroimidazole'] },
  'sulfamethoxazole-trimethoprim': {
    name: 'sulfamethoxazole-trimethoprim',
    brands: ['Bactrim', 'Bactrim DS', 'Septra'],
    ingredients: ['sulfamethoxazole', 'trimethoprim'],
    classes: ['sulfonamide antibiotic'],
  },

  // --- Anticoagulants ---------------------------------------------------------
  warfarin: { name: 'warfarin', brands: ['Coumadin', 'Jantoven'], ingredients: ['warfarin'], classes: ['vitamin K antagonist', 'anticoagulant'], highAlert: true },
  dalteparin: {
    name: 'dalteparin',
    brands: ['Fragmin'],
    ingredients: ['dalteparin'],
    classes: ['low molecular weight heparin', 'anticoagulant'],
    origin: ['porcine'],
    note: 'Made from pig (porcine) intestinal tissue.',
  },
  enoxaparin: {
    name: 'enoxaparin',
    brands: ['Lovenox'],
    ingredients: ['enoxaparin'],
    classes: ['low molecular weight heparin', 'anticoagulant'],
    origin: ['porcine'],
    note: 'Made from pig (porcine) intestinal tissue.',
  },
  heparin: { name: 'heparin', brands: [], ingredients: ['heparin'], classes: ['heparin', 'anticoagulant'], origin: ['porcine'] },

  // --- Cardiometabolic ---------------------------------------------------------
  lisinopril: {
    name: 'lisinopril',
    brands: ['Zestril', 'Prinivil'],
    ingredients: ['lisinopril'],
    classes: ['ACE inhibitor'],
    sideEffects: ['dry cough', 'angioedema'],
  },
  ramipril: { name: 'ramipril', brands: ['Altace'], ingredients: ['ramipril'], classes: ['ACE inhibitor'], sideEffects: ['dry cough'] },
  glimepiride: {
    name: 'glimepiride',
    brands: ['Amaryl'],
    ingredients: ['glimepiride'],
    classes: ['sulfonylurea'],
    risk: 'Can cause low blood sugar in a patient who does not have diabetes.',
  },
  furosemide: { name: 'furosemide', brands: ['Lasix'], ingredients: ['furosemide'], classes: ['loop diuretic'] },
  metoprolol: { name: 'metoprolol', brands: ['Toprol-XL', 'Lopressor'], ingredients: ['metoprolol'], classes: ['beta blocker'] },

  // --- Pain / other -------------------------------------------------------------
  codeine: { name: 'codeine', brands: [], ingredients: ['codeine'], classes: ['opioid'] },
  morphine: { name: 'morphine', brands: [], ingredients: ['morphine'], classes: ['opioid'] },
  rivastigmine: {
    name: 'rivastigmine',
    brands: ['Exelon', 'Exelon Patch'],
    ingredients: ['rivastigmine'],
    classes: ['cholinesterase inhibitor'],
  },
};

// What each drug is normally prescribed for. Used by the "doesn't fit her
// story" check: a new drug whose indications match nothing in the patient's
// memory is worth a second look.
export const INDICATIONS = {
  glimepiride: ['diabetes'],
  lisinopril: ['hypertension', 'heart failure'],
  ramipril: ['hypertension', 'heart failure'],
  warfarin: ['atrial fibrillation', 'venous thromboembolism', 'mechanical heart valve'],
  furosemide: ['heart failure', 'edema', 'hypertension'],
  metoprolol: ['hypertension', 'atrial fibrillation', 'heart failure', 'coronary artery disease'],
  rivastigmine: ['dementia'],
  dalteparin: ['venous thromboembolism', 'venous thromboembolism prophylaxis'],
  enoxaparin: ['venous thromboembolism', 'venous thromboembolism prophylaxis'],
};

// Drug-drug interactions between medicines that different prescribers can
// start without seeing each other's lists.
export const INTERACTIONS = [
  {
    pair: ['warfarin', 'sulfamethoxazole-trimethoprim'],
    severity: 'major',
    effect: 'Raises INR and bleeding risk.',
    management: 'Prescriber decides. Published guidance describes INR monitoring and a warfarin dose review when the two are used together.',
    sources: ['warfarin-tmpsmx-decision-table', 'warfarin-antibiotics-cohort'],
  },
  {
    pair: ['warfarin', 'metronidazole'],
    severity: 'major',
    effect: 'Raises INR and bleeding risk.',
    management: 'Prescriber decides. Check INR.',
    sources: ['warfarin-antibiotics-cohort'],
  },
];

// Non-drug allergies that can hide inside a drug's source material.
export const ORIGIN_ALLERGENS = {
  porcine: ['pork', 'pig', 'porcine', 'alpha-gal'],
};

export const ALL_KNOWLEDGE_SOURCES = {
  'warfarin-tmpsmx-decision-table': {
    title: 'Warfarin + sulfamethoxazole-trimethoprim decision table (Malone, Horn, Hansten, Reese)',
    url: 'https://zenodo.org/records/1472464/files/Warfarin-Bactrim%20Decision%20Table-V2.pdf',
  },
  'warfarin-antibiotics-cohort': {
    title: 'Warfarin users prescribed high-risk antibiotics and serious bleeding (PMC4116816)',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4116816',
  },
};

// ---------------------------------------------------------------------------

const norm = (s) => String(s || '').trim().toLowerCase();

/** Resolve a free-text drug name or brand ("Zosyn 4.5 g IV") to a DRUGS entry. */
export function resolveDrug(text) {
  const t = norm(text);
  if (!t) return null;
  // Longest match first so "amoxicillin-clavulanate" wins over "amoxicillin".
  const candidates = [];
  for (const d of Object.values(DRUGS)) {
    for (const label of [d.name, ...(d.brands || [])]) {
      const l = norm(label);
      if (l && (t === l || t.includes(l))) candidates.push({ d, len: l.length });
    }
  }
  candidates.sort((a, b) => b.len - a.len);
  return candidates[0]?.d || null;
}

/** Classes a substance or class name belongs to, for allergy matching. */
export function classesOf(name) {
  const d = resolveDrug(name);
  if (d) return new Set([...(d.classes || []), d.name, ...(d.ingredients || [])]);
  return new Set([norm(name)]);
}

export function interactionsFor(drugA, drugB) {
  const a = resolveDrug(drugA)?.name;
  const b = resolveDrug(drugB)?.name;
  if (!a || !b) return null;
  return INTERACTIONS.find((i) => i.pair.includes(a) && i.pair.includes(b) && a !== b) || null;
}

export function displayDrug(text) {
  const d = resolveDrug(text);
  if (!d) return text;
  const brand = (d.brands || []).find((b) => norm(text).includes(norm(b)));
  return brand ? `${brand} (${d.name})` : d.name;
}

// The fact model: every piece of a patient's memory is one fact with a source.
// Facts are written to Meko as memories (text for meaning-based recall,
// metadata for exact structure) by the agent that learned them.

import { resolveDrug } from './knowledge/drugs.js';

export const LEVELS = {
  stop: { rank: 4, label: 'Hard stop', color: 'red', emoji: '🔴' },
  check: { rank: 3, label: 'Check first', color: 'orange', emoji: '🟠' },
  headsup: { rank: 2, label: 'Heads-up', color: 'yellow', emoji: '🟡' },
  clear: { rank: 1, label: 'Clear', color: 'green', emoji: '🟢' },
};

export const WARNING_TYPES = {
  hidden_allergy: 'Hidden allergy',
  hidden_ingredient: 'Hidden ingredient',
  clearance: 'Clearance',
  prescriber_clash: 'Two doctors, one clash',
  prescribed_vs_taken: 'Prescribed vs. actually taken',
  doesnt_fit: "Doesn't fit her story",
  slow_drift: 'Slow drift',
  loose_end: 'Loose end',
};

const has = (re, s) => re.test(String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));

/** Classify a free-text reaction into the categories the allergy rules use. */
export function reactionClass(reaction) {
  const r = reaction || '';
  if (has(/dress|stevens|johnson|\bsjs\b|toxic epidermal|\bten\b|eosinophilia and systemic/, r)) return 'severe-delayed';
  if (has(/anaphyla|throat (closed|closing|swell)|closed my throat|cerro la garganta|garganta|angioedema|couldn'?t breathe|could not breathe|no podia respirar|hypotension|epinephrine|epinefrina/, r)) return 'severe-immediate';
  if (has(/hives|urticaria|ronchas|wheal/, r)) return 'immediate';
  if (has(/nausea|vomit|diarrh|upset stomach|stomach upset|dizz|mareo|headache|dolor de cabeza|constipat|drowsy|itch only/, r)) return 'intolerance';
  return 'unknown';
}

export const REACTION_LABEL = {
  'severe-delayed': 'severe delayed reaction',
  'severe-immediate': 'severe immediate reaction',
  immediate: 'immediate reaction (hives)',
  intolerance: 'side effect / intolerance, not an allergy',
  unknown: 'reaction not recorded',
};

/** How much a source can be trusted for an allergy, strongest first. */
export const VERIFICATION_RANK = { verified: 4, documented: 3, reported: 2, unverified: 1 };

export function strongestVerification(list) {
  return list.reduce((best, v) => (VERIFICATION_RANK[v] > VERIFICATION_RANK[best] ? v : best), 'unverified');
}

/** Primary pharmacologic class used for same-class / cross-class matching. */
export function primaryClass(substance) {
  const s = String(substance || '').toLowerCase();
  const d = resolveDrug(s);
  if (d) return d.classes[0];
  if (/penicillin/.test(s)) return 'penicillin';
  if (/cephalosporin/.test(s)) return 'cephalosporin';
  if (/carbapenem/.test(s)) return 'carbapenem';
  if (/sulfa/.test(s)) return 'sulfonamide antibiotic';
  if (/opioid|opiate/.test(s)) return 'opioid';
  return s;
}

const BETA_LACTAM_CROSS = {
  penicillin: ['cephalosporin', 'carbapenem'],
  cephalosporin: ['penicillin', 'carbapenem'],
  carbapenem: ['penicillin', 'cephalosporin'],
};

/** How an ordered drug relates to an allergy substance. */
export function allergyRelation(drugText, substance) {
  const d = resolveDrug(drugText);
  if (!d) return null;
  const subDrug = resolveDrug(substance);
  if (subDrug && (subDrug.name === d.name || subDrug.ingredients.some((i) => d.ingredients.includes(i)))) return 'same-drug';
  const a = primaryClass(substance);
  const b = d.classes[0];
  if (a === b) return 'same-class';
  if ((BETA_LACTAM_CROSS[a] || []).includes(b)) return 'cross-class';
  return null;
}

/** One-line human summary of a fact, used in traces and evidence lists. */
export function summarize(f) {
  const m = f.metadata || f;
  const src = m.source ? `${m.source.facility || m.source.kind}${m.source.date ? `, ${m.source.date}` : ''}` : '';
  switch (m.type) {
    case 'allergy':
      return `Allergy: ${m.substance}, ${m.reaction || 'reaction not recorded'} (${m.verification}; ${src})`;
    case 'medication':
      return `${m.status === 'stopped' ? 'Stopped' : 'Active'} med: ${m.display || m.drug}${m.dose ? ` ${m.dose}` : ''} (prescriber: ${m.prescriber || m.source?.facility || 'unknown'}; ${src})`;
    case 'statement':
      return `${m.who === 'family' ? `${m.speaker || 'Family'} said` : `${m.speaker || 'Patient'} said`}: "${m.verbatim}"${m.translation ? ` ("${m.translation}")` : ''} (${src})`;
    case 'vital':
      return `${m.name}: ${m.value}${m.unit ? ` ${m.unit}` : ''} (${src})`;
    case 'result':
      return `${m.test}: ${m.finding}${m.recommendation ? `. Recommendation: ${m.recommendation}` : ''} (${src})`;
    case 'condition':
      return `Condition: ${m.name} (${src})`;
    case 'administration':
      return `Given ${m.drug}: ${m.outcome} (${src})`;
    case 'dispense':
      return `Dispensed ${m.drug} by ${m.pharmacy} (${src})`;
    case 'consent':
      return `Consent: ${m.grantee} may see ${m.categories.join(', ')}${m.excluded?.length ? `; not ${m.excluded.join(', ')}` : ''} (${src})`;
    case 'decision':
      return `${m.role} decision on ${m.about}: ${m.decision}. ${m.reason || ''} (${src})`;
    case 'note':
      return `${m.category} note (${src})`;
    case 'encounter':
      return `Encounter: ${m.facility} ${m.reason || ''} (${src})`;
    default:
      return f.text || JSON.stringify(m);
  }
}

/** Natural-language text written to Meko for a fact (what memory_search embeds). */
export function factText(m) {
  return summarize({ metadata: m });
}

export const byDate = (a, b) => String(a.metadata?.source?.date || '').localeCompare(String(b.metadata?.source?.date || ''));

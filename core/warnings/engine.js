// The eight CARRY warnings. Each one needs memory: the facts that trigger it
// sit in a different place, a different month, or in what the patient said
// out loud. Every check is a deterministic rule over facts; language models
// never decide whether a drug is in a class.
//
// Levels: stop (hard stop) > check (check first) > headsup > clear.
// Every warning carries the fact ids it rests on, so the trace can show where
// each piece came from. The agent flags; the clinician decides.

import { resolveDrug, displayDrug, interactionsFor, INDICATIONS, ORIGIN_ALLERGENS, DRUGS } from '../knowledge/drugs.js';
import { reactionClass, REACTION_LABEL, allergyRelation, strongestVerification, summarize, LEVELS, primaryClass as primaryClassOf } from '../facts.js';

const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

const M = (row) => row.metadata;
const ofType = (facts, t) => facts.filter((f) => M(f).type === t);
const dateOf = (f) => M(f).source?.date || M(f).date || '';
const evid = (f) => ({ factId: f.id, summary: summarize(f), source: M(f).source, verbatim: M(f).verbatim, date: dateOf(f) });

let WID = 0;
const warning = (w) => ({ id: `w${++WID}`, ...w });

// ---------------------------------------------------------------------------
// 1 + 3. Hidden allergy and clearance (one assessment per allergy)

function groupAllergies(facts) {
  // Several facts can describe one allergy (a clinic record and what the
  // patient said). Group by primary substance so they reinforce each other.
  const allergies = ofType(facts, 'allergy').filter((a) => (M(a).category || 'drug') === 'drug');
  const groups = new Map();
  for (const a of allergies) {
    const key = String(M(a).substance).toLowerCase().replace(/s$/, '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  }
  return [...groups.values()];
}

const SEVERITY_ORDER = ['severe-immediate', 'severe-delayed', 'immediate', 'unknown', 'intolerance'];

export function assessAllergies(drugText, facts) {
  const d = resolveDrug(drugText);
  if (!d) return [];
  const out = [];
  for (const group of groupAllergies(facts)) {
    const substance = M(group[0]).substance;
    const relation = allergyRelation(drugText, substance);
    if (!relation) continue;

    const classes = group.map((a) => reactionClass(M(a).reaction));
    const worst = SEVERITY_ORDER.find((s) => classes.includes(s)) || 'unknown';
    const verification = strongestVerification(group.map((a) => M(a).verification || 'unverified'));
    const onset = group.map((a) => M(a).onset_date || dateOf(a)).sort()[0] || '';

    // Tolerance evidence: the same class given later without a reaction.
    const tolerated = ofType(facts, 'administration').filter((x) => {
      const rel = allergyRelation(M(x).drug, substance);
      return rel && rel !== 'cross-class' && M(x).outcome === 'tolerated' && dateOf(x) > onset;
    });

    const evidence = [...group, ...tolerated].map(evid);
    const drugLabel = displayDrug(drugText);
    const hiddenName = d.note && /does not say so/.test(d.note) ? ` ${d.note}` : '';
    const base = { type: 'hidden_allergy', drug: d.name, substance, relation, reaction: worst, verification, evidence };

    if (worst === 'intolerance') {
      out.push(warning({
        ...base,
        type: 'clearance',
        level: 'clear',
        title: `Listed "${substance}" allergy is an intolerance`,
        detail: `The recorded reaction (${group.map((a) => M(a).reaction).join('; ')}) is a ${REACTION_LABEL.intolerance}. It is not a reason to withhold ${drugLabel}.`,
        suggestion: 'Proceed if clinically indicated; manage the side effect (for example an antiemetic for nausea). Consider relabeling the entry as an intolerance.',
        rule: 'allergy.intolerance',
      }));
      continue;
    }

    if (tolerated.length) {
      const severe = worst.startsWith('severe');
      out.push(warning({
        ...base,
        type: severe ? 'hidden_allergy' : 'clearance',
        level: severe ? 'check' : 'clear',
        title: severe ? `Conflicting ${substance} history` : `${substance} label contradicted by her own history`,
        detail: severe
          ? `A ${REACTION_LABEL[worst]} is on record, but ${tolerated.map((t) => `${M(t).drug} on ${dateOf(t)}`).join(', ')} was later given without a reaction.`
          : `The ${substance} label (${REACTION_LABEL[worst]}, ${verification}) predates ${tolerated.map((t) => `${M(t).drug} given on ${dateOf(t)} without a reaction`).join(', ')}.`,
        suggestion: severe
          ? 'Clinician to reconcile before giving. Consider allergy consultation.'
          : 'The label is likely wrong. Do not delay indicated treatment because of it; consider removing or relabeling it.',
        rule: severe ? 'allergy.conflict' : 'allergy.tolerance',
      }));
      continue;
    }

    if (relation === 'same-drug' || relation === 'same-class') {
      const severe = worst === 'severe-immediate' || worst === 'severe-delayed';
      const documentedHives = worst === 'immediate' && (verification === 'verified' || verification === 'documented');
      if (severe || documentedHives) {
        out.push(warning({
          ...base,
          level: 'stop',
          title: `${drugLabel} is a ${d.classes[0]}: ${substance} ${worst === 'immediate' ? 'reaction' : worst === 'severe-delayed' ? 'severe reaction' : 'anaphylaxis'} on record`,
          detail: `${relation === 'same-drug' ? 'Same drug' : `Same class (${d.classes[0]})`} as a ${REACTION_LABEL[worst]} (${verification}, first recorded ${onset || 'date unknown'}).${hiddenName}`,
          suggestion: 'Do not give. Choose a drug from a different class. The prescriber decides which.',
          rule: severe ? 'allergy.same-class.severe' : 'allergy.same-class.documented-immediate',
        }));
      } else {
        const isPen = primaryClassOf(substance) === 'penicillin';
        out.push(warning({
          ...base,
          level: 'check',
          title: worst === 'unknown' ? `${cap(substance)} allergy on record (reaction not recorded): ${drugLabel}` : `Unclear ${substance} label on ${drugLabel}`,
          detail: `The ${substance} entry is ${verification} and the reaction is "${group.map((a) => M(a).reaction || 'not recorded').join('; ')}".${isPen ? ' Most penicillin labels do not hold up when tested, but this one has not been checked.' : ' Nobody has recorded what happened.'}`,
          suggestion: 'Clarify the history now. If treatment is urgent, choose an option that does not wait on the clarification; do not leave the patient without coverage.',
          rule: 'allergy.same-class.unverified',
        }));
      }
      continue;
    }

    // cross-class (for example penicillin allergy, cephalosporin order)
    if (worst === 'severe-immediate' || worst === 'severe-delayed') {
      out.push(warning({
        ...base,
        level: 'check',
        title: `${drugLabel} after ${substance} ${worst === 'severe-delayed' ? 'severe delayed reaction' : 'anaphylaxis'}`,
        detail: `${d.classes[0]} and ${substance} are both beta-lactams. Cross-reactivity is uncommon, but the history is a ${REACTION_LABEL[worst]}.`,
        suggestion: 'Clinician decides. Follow the local beta-lactam allergy protocol and monitor.',
        rule: 'allergy.cross-class.severe',
      }));
    } else {
      out.push(warning({
        ...base,
        level: 'headsup',
        title: `${drugLabel} with a ${substance} label`,
        detail: `Different beta-lactam class; cross-reactivity is uncommon for this history (${REACTION_LABEL[worst]}, ${verification}). Published commentary notes cephalosporins such as cefepime are generally tolerated with many penicillin-allergy histories.`,
        suggestion: 'Not a reason to delay treatment. Monitor.',
        rule: 'allergy.cross-class.low',
      }));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Hidden ingredient

export function hiddenIngredient(drugText, facts) {
  const d = resolveDrug(drugText);
  if (!d?.origin?.length) return [];
  const out = [];
  const nonDrug = ofType(facts, 'allergy').filter((a) => (M(a).category || 'drug') !== 'drug');
  for (const origin of d.origin) {
    const words = ORIGIN_ALLERGENS[origin] || [origin];
    const hits = nonDrug.filter((a) => words.some((w) => String(M(a).substance).toLowerCase().includes(w)));
    if (!hits.length) continue;
    const severe = hits.some((h) => reactionClass(M(h).reaction) === 'severe-immediate');
    out.push(warning({
      type: 'hidden_ingredient',
      level: severe ? 'stop' : 'check',
      drug: d.name,
      title: `${displayDrug(drugText)} is ${origin}-derived; ${M(hits[0]).substance} allergy on record`,
      detail: `${d.note || `${d.name} comes from ${origin} material.`} The allergy is to a food, not a medicine, so a drug-allergy check does not see it.`,
      suggestion: 'Ask the patient and prescriber before giving. A non-animal alternative may exist.',
      rule: 'ingredient.origin',
      evidence: hits.map(evid),
    }));
  }
  return out;
}

// ---------------------------------------------------------------------------
// 4. Two doctors, one clash

const activeMeds = (facts) => {
  const meds = ofType(facts, 'medication');
  const stopped = new Set(meds.filter((m) => M(m).status === 'stopped').map((m) => resolveDrug(M(m).drug)?.name));
  return meds.filter((m) => M(m).status !== 'stopped' && !stopped.has(resolveDrug(M(m).drug)?.name));
};

export function prescriberClash(drugText, facts, { prescriber } = {}) {
  const d = resolveDrug(drugText);
  if (!d) return [];
  const out = [];
  for (const med of activeMeds(facts)) {
    const ix = interactionsFor(drugText, M(med).drug);
    if (!ix) continue;
    const decisions = ofType(facts, 'decision').filter((x) => M(x).about === [d.name, resolveDrug(M(med).drug).name].sort().join('+'));
    out.push(warning({
      type: 'prescriber_clash',
      level: ix.severity === 'major' ? 'check' : 'headsup',
      drug: d.name,
      title: `${displayDrug(drugText)} + ${M(med).display || M(med).drug}: ${ix.effect}`,
      detail: `${M(med).display || M(med).drug} was started by ${M(med).prescriber || M(med).source?.facility} (${dateOf(med)}). ${displayDrug(drugText)} is being ordered by ${prescriber || 'a different prescriber'}. Neither list shows the other drug.`,
      suggestion: ix.management,
      rule: 'interaction.cross-prescriber',
      knowledge: ix.sources,
      evidence: [med, ...decisions].map(evid),
      priorReview: decisions.map((x) => ({ by: M(x).role, decision: M(x).decision, reason: M(x).reason, date: dateOf(x) })),
    }));
  }
  return out;
}

// ---------------------------------------------------------------------------
// 5. Prescribed vs. actually taken

export function prescribedVsTaken(listDrugs, facts, { listName = 'this list' } = {}) {
  const out = [];
  const statements = ofType(facts, 'statement');
  const listResolved = listDrugs.map((t) => resolveDrug(t)).filter(Boolean);

  // (a) a drug on the list that the patient said she stopped
  for (const d of listResolved) {
    for (const s of statements) {
      for (const claim of M(s).claims || []) {
        if (claim.kind !== 'not_taking') continue;
        const target = resolveDrug(claim.drug);
        if (target?.name !== d.name) continue;
        out.push(warning({
          type: 'prescribed_vs_taken',
          level: 'check',
          drug: d.name,
          title: `${listName} has ${d.name}; she stopped taking it`,
          detail: `${M(s).speaker || 'The patient'} said on ${dateOf(s)} that she stopped ${d.name}${claim.reason ? ` because of ${claim.reason}` : ''}. No prescriber record shows that.`,
          suggestion: claim.reason ? `Do not assume she is on it. Discuss an alternative that avoids ${claim.reason}.` : 'Do not assume she is on it. Confirm with her.',
          rule: 'meds.not-taking',
          evidence: [evid(s), ...ofType(facts, 'medication').filter((m) => resolveDrug(M(m).drug)?.name === d.name).map(evid)],
        }));
      }
    }
  }

  // (b) something the patient or family says she takes that is not on the list
  for (const s of statements) {
    for (const claim of M(s).claims || []) {
      if (claim.kind !== 'taking') continue;
      const onList = listResolved.some((d) => (claim.drug && resolveDrug(claim.drug)?.name === d.name) || (claim.indication && (INDICATIONS[d.name] || []).includes(claim.indication)));
      if (onList) continue;
      const dispensed = ofType(facts, 'dispense').filter((x) => !claim.indication || (INDICATIONS[resolveDrug(M(x).drug)?.name] || []).includes(claim.indication));
      out.push(warning({
        type: 'prescribed_vs_taken',
        level: 'check',
        title: `${M(s).speaker || 'Family'} reports a ${claim.label || claim.drug} that is not on ${listName}`,
        detail: `"${M(s).verbatim}" (${dateOf(s)}).${dispensed.length ? ` Pharmacy records: ${dispensed.map((x) => `${M(x).drug} from ${M(x).pharmacy} (${dateOf(x)})`).join('; ')}.` : ''}`,
        suggestion: 'Add it to the list or confirm it was stopped on purpose. Missing a regular medicine can cause withdrawal or a missed dose.',
        rule: 'meds.omitted',
        evidence: [s, ...dispensed].map(evid),
      }));
    }
  }

  // (c) a drug that was discontinued but is still being dispensed
  const stops = ofType(facts, 'medication').filter((m) => M(m).status === 'stopped');
  for (const st of stops) {
    const after = ofType(facts, 'dispense').filter((x) => resolveDrug(M(x).drug)?.name === resolveDrug(M(st).drug)?.name && dateOf(x) > dateOf(st));
    for (const x of after) {
      out.push(warning({
        type: 'prescribed_vs_taken',
        level: 'check',
        drug: resolveDrug(M(st).drug)?.name,
        title: `${M(st).drug} was stopped but is still being delivered`,
        detail: `Discontinued by ${M(st).source?.facility} on ${dateOf(st)}${M(st).reason ? ` (${M(st).reason})` : ''}; dispensed by ${M(x).pharmacy} on ${dateOf(x)}.`,
        suggestion: 'Tell the patient not to take it and ask the pharmacy to cancel the refill.',
        rule: 'meds.stopped-still-dispensed',
        evidence: [st, x].map(evid),
      }));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 6. Doesn't fit her story

export function doesntFit(drugText, facts, { previousList = [], dose } = {}) {
  const d = resolveDrug(drugText);
  if (!d) return [];
  const indications = INDICATIONS[d.name];
  if (!indications) return [];
  const conditions = ofType(facts, 'condition').map((c) => String(M(c).name).toLowerCase());
  // With no recorded history at all, "nothing matches" means nothing; stay quiet
  // rather than add noise. The check only speaks when memory knows her history.
  if (!conditions.length) return [];
  if (indications.some((i) => conditions.some((c) => c.includes(i) || i.includes(c)))) return [];

  const contradicting = ofType(facts, 'vital').filter((v) => /a1c/i.test(M(v).name) && Number.parseFloat(M(v).value) < 5.7 && indications.includes('diabetes'));
  const missing = previousList
    .map((p) => ({ p, r: resolveDrug(p.drug) }))
    .filter(({ p, r }) => r && r.name !== d.name && (!dose || p.dose === dose));
  return [
    warning({
      type: 'doesnt_fit',
      level: 'check',
      drug: d.name,
      title: `${displayDrug(drugText)} doesn't fit her history`,
      detail: `${d.name} is used for ${indications.join(' or ')}. Nothing in her memory, from any facility, records ${indications.length > 1 ? 'any of these' : 'that'}.${contradicting.length ? ` ${contradicting.map((v) => `${M(v).name} ${M(v).value} on ${dateOf(v)}`).join('; ')}.` : ''}${d.risk ? ` ${d.risk}` : ''}${missing.length ? ` Same dose, and ${missing.map(({ p }) => `${p.drug} ${p.dose}`).join(', ')} dropped off the list at the same time: possible mix-up.` : ''}`,
      suggestion: 'Confirm with the prescriber before the patient leaves with it.',
      rule: 'indication.no-match',
      evidence: [...ofType(facts, 'condition'), ...contradicting].map(evid),
    }),
  ];
}

// ---------------------------------------------------------------------------
// 7. Slow drift (weight trend across facilities)

export function slowDrift(facts, { now, windowDays = 200, pct = 0.03 } = {}) {
  const weights = ofType(facts, 'vital')
    .filter((v) => M(v).name === 'weight')
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
  const cutoff = new Date(new Date(now).getTime() - windowDays * 86400000).toISOString().slice(0, 10);
  const recent = weights.filter((w) => dateOf(w) >= cutoff);
  if (recent.length < 3) return [];
  const first = Number(M(recent[0]).value);
  const last = Number(M(recent.at(-1)).value);
  const gain = last - first;
  const sources = new Set(recent.map((w) => M(w).source?.facility));
  if (gain / first < pct || sources.size < 2) return [];
  const swelling = ofType(facts, 'statement').filter((s) => (M(s).claims || []).some((c) => c.kind === 'symptom' && /swell|edema|hinch|breath|aire/i.test(c.symptom)));
  return [
    warning({
      type: 'slow_drift',
      level: 'headsup',
      title: `Weight up ${gain.toFixed(1)} kg across ${sources.size} facilities`,
      detail: `${recent.map((w) => `${M(w).value} kg (${M(w).source?.facility}, ${dateOf(w)})`).join(' → ')}. Each visit looked normal on its own.${swelling.length ? ` She also mentioned: ${swelling.map((s) => `"${M(s).verbatim}"`).join('; ')}.` : ''}`,
      suggestion: 'Worth a look for fluid retention or early heart failure at the next visit.',
      rule: 'trend.weight',
      evidence: [...recent, ...swelling].map(evid),
    }),
  ];
}

// ---------------------------------------------------------------------------
// 8. Loose end

export function looseEnds(facts, { now }) {
  const today = String(now).slice(0, 10);
  const results = ofType(facts, 'result').filter((r) => M(r).follow_up_due && !M(r).completed);
  const completed = new Set(ofType(facts, 'result').map((r) => M(r).fulfills).filter(Boolean));
  return results
    .filter((r) => M(r).follow_up_due < today && !completed.has(M(r).result_id))
    .map((r) => {
      const days = Math.round((new Date(today) - new Date(M(r).follow_up_due)) / 86400000);
      return warning({
        type: 'loose_end',
        level: M(r).suspicious ? 'check' : 'headsup',
        title: `${M(r).test}: follow-up ${days} days overdue`,
        detail: `${M(r).finding}. ${M(r).recommendation} (due ${M(r).follow_up_due}). No follow-up appears anywhere in her memory. The result went to ${M(r).source?.facility}; her later visits were elsewhere.`,
        suggestion: 'Schedule the recommended follow-up and tell her primary clinic.',
        rule: 'followup.overdue',
        evidence: [evid(r)],
      });
    });
}

// ---------------------------------------------------------------------------

/** Run every applicable check for one event. */
export function evaluate(event, facts, { now } = {}) {
  WID = 0;
  let out = [];
  if (event.kind === 'order') {
    out = [
      ...assessAllergies(event.drug, facts),
      ...hiddenIngredient(event.drug, facts),
      ...prescriberClash(event.drug, facts, event),
      ...prescribedVsTaken([event.drug], facts, { listName: 'this order' }).filter((w) => w.rule === 'meds.not-taking'),
      ...doesntFit(event.drug, facts, event),
    ];
  } else if (event.kind === 'med_list') {
    for (const item of event.items) {
      out.push(...assessAllergies(item.drug, facts), ...hiddenIngredient(item.drug, facts), ...doesntFit(item.drug, facts, { previousList: event.previousList, dose: item.dose }));
    }
    out.push(...prescribedVsTaken(event.items.map((i) => i.drug), facts, { listName: event.listName || 'this list' }));
    for (let i = 0; i < event.items.length; i++) {
      for (let j = i + 1; j < event.items.length; j++) {
        const ix = interactionsFor(event.items[i].drug, event.items[j].drug);
        if (ix) out.push(...prescriberClash(event.items[i].drug, facts.filter((f) => resolveDrug(M(f).drug)?.name === resolveDrug(event.items[j].drug)?.name)));
      }
    }
  } else if (event.kind === 'review') {
    out = [...slowDrift(facts, { now }), ...looseEnds(facts, { now })];
  }
  return out.sort((a, b) => LEVELS[b.level].rank - LEVELS[a.level].rank);
}

export { DRUGS };

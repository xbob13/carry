// The rest of the care team. Each agent sees only what the Gatekeeper hands it.

import { evaluate } from '../warnings/engine.js';
import { resolveDrug, displayDrug, interactionsFor, DRUGS } from '../knowledge/drugs.js';
import { reactionClass, REACTION_LABEL, strongestVerification, summarize, LEVELS } from '../facts.js';
import { estimateTokens } from '../trace.js';
import { AccessDenied } from '../gatekeeper.js';

const M = (r) => r.metadata;
const dateOf = (f) => M(f).source?.date || '';

/** Archivist: files records arriving from clinics, hospitals and pharmacies. */
export class Archivist {
  constructor(sys) {
    this.sys = sys;
  }
  async ingest(fact, { datapack = 'core' } = {}) {
    const res = await this.sys.gk.write({ agent: 'archivist', datapack, fact });
    this.sys.trace.add({ agent: 'archivist', action: 'file', datapack, detail: `Filed from ${fact.source?.facility}: ${summarize({ metadata: fact })}`, wrote: [res.id], meko: ['memory_add'] });
    return res;
  }
}

/** Sentinel: runs the eight checks on every order and medication list. */
export class Sentinel {
  constructor(sys) {
    this.sys = sys;
  }

  async check(event) {
    const { gk, trace, clock, dp } = this.sys;
    const facts = await gk.read({ agent: 'sentinel', datapack: 'core', purpose: `check ${event.kind}${event.drug ? ` ${event.drug}` : ''}` });

    // Resolve every drug name through the shared knowledge datapack, so a
    // brand name like "Zosyn" is read as piperacillin-tazobactam, a penicillin.
    const names = event.kind === 'order' ? [event.drug] : (event.items || []).map((i) => i.drug);
    const lookups = [];
    for (const n of names) {
      const hits = await dp.shared.searchKnowledge({ query: n, limit: 3, where: (m) => m.type === 'drug' });
      const d = resolveDrug(n);
      const hit = hits.find((h) => h.metadata.name === d?.name) || hits[0];
      lookups.push({ asked: n, resolved: d?.name || null, classes: d?.classes || [], knowledgeId: hit?.id || null });
    }

    const warnings = evaluate(event, facts, { now: clock.now() });
    const used = new Set(warnings.flatMap((w) => w.evidence.map((e) => e.factId)));
    const usedFacts = facts.filter((f) => used.has(f.id));
    const top = warnings[0];
    trace.add({
      agent: 'sentinel',
      action: event.kind === 'order' ? 'check-order' : 'check-list',
      datapack: 'core + shared',
      detail: `${event.kind === 'order' ? `Order: ${displayDrug(event.drug)}` : `${event.listName}: ${names.length} drugs`}. ${lookups.map((l) => `${l.asked} → ${l.resolved || 'unknown'}${l.classes.length ? ` (${l.classes.join(', ')})` : ''}`).join('; ')}. ${warnings.length ? `${warnings.length} warning(s), highest: ${LEVELS[top.level].label}.` : 'No warnings.'}`,
      level: top?.level || null,
      retrieved: [...used],
      knowledge: lookups.map((l) => l.knowledgeId).filter(Boolean),
      warnings: warnings.map((w) => w.id),
      tokens: { baseline: await this.sys.fullRecordTokens(), carry: estimateTokens(usedFacts.map((f) => f.text)) + estimateTokens(lookups) },
      meko: ['memory_get_all', 'knowledgebase_search'],
    });
    return { event, warnings, lookups };
  }
}

/** ER briefing: the 30-second summary sent ahead of the ambulance. */
export class ERBriefing {
  constructor(sys) {
    this.sys = sys;
  }

  async prepare({ grantee = 'er-briefing', destination, situation }) {
    const { gk, trace, clock } = this.sys;
    const facts = await gk.read({ agent: 'er-briefing', grantee, datapack: 'core', purpose: `ER briefing for ${destination}` });
    const p = this.sys.patient;

    // Allergies, grouped and graded the same way the Sentinel grades them.
    const groups = new Map();
    for (const a of facts.filter((f) => M(f).type === 'allergy')) {
      const k = String(M(a).substance).toLowerCase();
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(a);
    }
    const allergies = [...groups.values()].map((g) => {
      const cls = g.map((a) => reactionClass(M(a).reaction));
      const worst = ['severe-immediate', 'severe-delayed', 'immediate', 'unknown', 'intolerance'].find((c) => cls.includes(c));
      return {
        substance: M(g[0]).substance,
        category: M(g[0]).category || 'drug',
        severity: worst,
        label: REACTION_LABEL[worst],
        verification: strongestVerification(g.map((a) => M(a).verification)),
        reactions: g.map((a) => M(a).reaction),
        sources: g.map((a) => ({ factId: a.id, facility: M(a).source?.facility, date: dateOf(a), verbatim: M(a).verbatim })),
        notAnAllergy: worst === 'intolerance',
      };
    }).sort((a, b) => (a.notAnAllergy - b.notAnAllergy) || (a.severity.startsWith('severe') ? -1 : 1));

    // Medicines she actually takes vs. what the charts say.
    const meds = facts.filter((f) => M(f).type === 'medication');
    const notTaking = facts.filter((f) => M(f).type === 'statement').flatMap((s) => (M(s).claims || []).filter((c) => c.kind === 'not_taking').map((c) => ({ ...c, said: dateOf(s), factId: s.id, verbatim: M(s).verbatim })));
    const stoppedSet = new Set([...notTaking.map((n) => resolveDrug(n.drug)?.name), ...meds.filter((m) => M(m).status === 'stopped').map((m) => resolveDrug(M(m).drug)?.name)]);
    const latestByDrug = new Map();
    for (const m of meds.sort((a, b) => dateOf(a).localeCompare(dateOf(b)))) latestByDrug.set(resolveDrug(M(m).drug)?.name, m);
    const taking = [...latestByDrug.values()].filter((m) => M(m).status !== 'stopped' && !stoppedSet.has(resolveDrug(M(m).drug)?.name) && !(M(m).end_date && M(m).end_date < clock.today()));
    const recentlyEnded = [...latestByDrug.values()].filter((m) => M(m).end_date && M(m).end_date < clock.today() && (new Date(clock.today()) - new Date(M(m).end_date)) / 86400000 <= 30);

    const interactions = [];
    for (const a of [...taking, ...recentlyEnded]) {
      for (const b of [...taking, ...recentlyEnded]) {
        if (a.id >= b.id) continue;
        const ix = interactionsFor(M(a).drug, M(b).drug);
        if (ix) interactions.push({ a: M(a).display || M(a).drug, b: M(b).display || M(b).drug, effect: ix.effect, factIds: [a.id, b.id] });
      }
    }
    const latest = (name) => facts.filter((f) => M(f).type === 'vital' && M(f).name === name).sort((a, b) => dateOf(b).localeCompare(dateOf(a)))[0];
    const inr = latest('INR');
    const weight = latest('weight');
    const bp = latest('blood pressure');
    const conditions = facts.filter((f) => M(f).type === 'condition').map((c) => M(c).name);
    const consents = facts.filter((f) => M(f).type === 'consent');

    const briefing = {
      to: destination,
      sentAt: clock.now(),
      patient: { name: p.name, age: p.age, sex: p.sex, language: p.language },
      situation,
      allergies,
      taking: taking.map((m) => ({ drug: M(m).display || M(m).drug, dose: M(m).dose, prescriber: M(m).prescriber || M(m).source?.facility, since: dateOf(m), factId: m.id })),
      notTaking: notTaking.map((n) => ({ drug: n.drug, reason: n.reason, said: n.said, verbatim: n.verbatim, factId: n.factId })),
      recentlyEnded: recentlyEnded.map((m) => ({ drug: M(m).display || M(m).drug, ended: M(m).end_date, prescriber: M(m).prescriber, factId: m.id })),
      interactions,
      labs: { inr: inr ? { value: M(inr).value, date: dateOf(inr), factId: inr.id } : null },
      baseline: { weight: weight ? { value: M(weight).value, date: dateOf(weight) } : null, bp: bp ? { value: M(bp).value, date: dateOf(bp) } : null },
      conditions,
      contacts: consents.map((c) => ({ name: M(c).grantee, may: M(c).categories })),
      withheld: 'Behavioral-health notes are kept in a separate datapack and were not opened.',
    };
    briefing.text = renderBriefing(briefing);
    briefing.readSeconds = Math.round(briefing.text.split(/\s+/).length / 3.3);

    const used = new Set([...allergies.flatMap((a) => a.sources.map((s) => s.factId)), ...briefing.taking.map((t) => t.factId), ...briefing.notTaking.map((n) => n.factId), ...(inr ? [inr.id] : [])]);
    trace.add({
      agent: 'er-briefing',
      action: 'briefing',
      datapack: 'core',
      detail: `Briefing to ${destination}: ${allergies.filter((a) => !a.notAnAllergy).length} allerg${allergies.filter((a) => !a.notAnAllergy).length === 1 ? 'y' : 'ies'}, ${briefing.taking.length} meds she takes, ${briefing.notTaking.length} she stopped. About ${briefing.readSeconds} seconds to read.`,
      retrieved: [...used],
      tokens: { baseline: await this.sys.fullRecordTokens(), carry: estimateTokens(briefing.text) },
      meko: ['memory_get_all', 'context_search'],
    });
    return briefing;
  }
}

export function renderBriefing(b) {
  const lines = [];
  lines.push(`CARRY BRIEFING → ${b.to}`);
  lines.push(`${b.patient.name}, ${b.patient.age}${b.patient.sex}. ${b.situation}`);
  for (const a of b.allergies.filter((x) => !x.notAnAllergy)) {
    lines.push(`ALLERGY: ${a.substance.toUpperCase()}: ${a.label} (${a.verification}; ${a.sources.map((s) => `${s.facility} ${s.date}`).join(' + ')}). Watch for hidden names (e.g. Zosyn, Augmentin).`);
  }
  for (const a of b.allergies.filter((x) => x.notAnAllergy)) lines.push(`Listed "${a.substance}": ${a.reactions.join(', ')}. Intolerance, not an allergy.`);
  if (b.taking.length) lines.push(`TAKES: ${b.taking.map((t) => `${t.drug}${t.dose ? ` ${t.dose}` : ''} (${t.prescriber})`).join('; ')}.`);
  for (const n of b.notTaking) lines.push(`NOT TAKING: ${n.drug}. She stopped it${n.reason ? ` (${n.reason})` : ''}, said ${n.said}. Charts still list it.`);
  for (const r of b.recentlyEnded) lines.push(`RECENT: ${r.drug} ended ${r.ended} (${r.prescriber}).`);
  for (const i of b.interactions) lines.push(`INTERACTION: ${i.a} + ${i.b}: ${i.effect}`);
  if (b.labs.inr) lines.push(`Last INR ${b.labs.inr.value} (${b.labs.inr.date}). Check INR on arrival.`);
  if (b.conditions.length) lines.push(`History: ${b.conditions.join(', ')}.`);
  if (b.patient.language) lines.push(`Language: ${b.patient.language}. ${b.contacts.map((c) => `${c.name} may be told: ${c.may.join(', ')}`).join('. ')}.`);
  return lines.join('\n');
}

/** Family agent: updates the daughter with only what the patient agreed to share. */
export class FamilyAgent {
  constructor(sys) {
    this.sys = sys;
  }

  async update({ lang = 'es', context }) {
    const { gk, trace } = this.sys;
    const facts = await gk.read({ agent: 'family', datapack: 'core', purpose: 'update to family', types: ['medication', 'allergy', 'appointment', 'encounter', 'note'] });
    const consent = (await gk.consentFor('family'))[0];
    const name = consent?.grantee || 'family';
    const encounter = facts.filter((f) => M(f).type === 'encounter').sort((a, b) => dateOf(b).localeCompare(dateOf(a)))[0];
    const allergy = facts.find((f) => M(f).type === 'allergy' && reactionClass(M(f).reaction).startsWith('severe'));
    const changed = context?.changedOrder;
    const T = {
      es: {
        hi: `Hola ${name}, soy el asistente de CARRY de tu mamá.`,
        where: (e) => `Está en ${M(e).facility} (${{ emergency: 'emergencias' }[M(e).reason] || M(e).reason}) desde las ${M(e).time || dateOf(e)}.`,
        allergy: `Los médicos recibieron su alergia a la ${M(allergy || { metadata: {} }).substance === 'penicillin' ? 'penicilina' : M(allergy || { metadata: {} }).substance} antes de que llegara.`,
        changed: (c) => `Cambiaron un antibiótico por seguridad (${c}).`,
        bye: 'Te aviso de cualquier cambio en sus medicinas o citas.',
      },
      en: {
        hi: `Hi ${name}, this is CARRY, your mom's assistant.`,
        where: (e) => `She is at ${M(e).facility} (${M(e).reason}) since ${M(e).time || dateOf(e)}.`,
        allergy: `The doctors had her ${M(allergy || { metadata: {} }).substance} allergy before she arrived.`,
        changed: (c) => `They switched an antibiotic to keep her safe (${c}).`,
        bye: "I'll tell you about any change to her medicines or appointments.",
      },
    }[lang];
    const parts = [T.hi];
    if (encounter) parts.push(T.where(encounter));
    if (allergy) parts.push(T.allergy);
    if (changed) parts.push(T.changed(changed));
    parts.push(T.bye);
    const message = parts.join(' ');
    trace.add({
      agent: 'family',
      action: 'message',
      datapack: 'core',
      detail: `Update to ${name} in ${lang === 'es' ? 'Spanish' : 'English'}. Only consented categories; nothing from behavioral-health notes.`,
      retrieved: [encounter?.id, allergy?.id].filter(Boolean),
      tokens: { baseline: await this.sys.fullRecordTokens(), carry: estimateTokens(message) },
    });
    return { to: name, lang, message };
  }
}

/** Billing: asks for "all notes" for a claim. The Gatekeeper narrows and denies. */
export class BillingAgent {
  constructor(sys) {
    this.sys = sys;
  }
  async requestClaimRecords() {
    const { gk } = this.sys;
    const results = [];
    const encounters = await gk.read({ agent: 'billing', datapack: 'core', purpose: 'claim: all notes', types: ['note', 'encounter', 'statement'] });
    results.push({ datapack: 'core', decision: 'narrowed', got: encounters.length });
    try {
      await gk.read({ agent: 'billing', datapack: 'sensitive', purpose: 'claim: all notes' });
      results.push({ datapack: 'sensitive', decision: 'granted' });
    } catch (e) {
      if (!(e instanceof AccessDenied)) throw e;
      results.push({ datapack: 'sensitive', decision: 'denied', reason: e.decision.reason });
    }
    return results;
  }
}

/** Human-in-the-loop: pharmacist and clinician decisions become memory. */
export class Reviewer {
  constructor(sys, role) {
    this.sys = sys;
    this.role = role; // 'pharmacist' | 'clinician'
  }

  async decide({ warning, decision, reason, about, facility, date }) {
    const { gk, trace, clock } = this.sys;
    const key = about || warning?.drug || 'order';
    const fact = await gk.write({
      agent: this.role === 'pharmacist' ? 'pharmacist' : 'clinician',
      fact: { type: 'decision', role: this.role, about: key, decision, reason, warning_type: warning?.type, level: warning?.level, source: { kind: this.role, facility, date: date || clock.today() } },
    });
    trace.add({ agent: this.role, action: 'decision', datapack: 'core', detail: `${this.role} ${decision} "${warning?.title || key}": ${reason}`, wrote: [fact.id], level: warning?.level });
    return fact;
  }

  /** A pharmacist confirms facts; they are promoted to the datapack's verified knowledge. */
  async verify({ factIds, reason }) {
    const { gk, trace } = this.sys;
    const moved = await gk.promote({ agent: 'pharmacist', ids: factIds, reason });
    trace.add({ agent: 'pharmacist', action: 'verify', datapack: 'core', detail: `Verified and promoted ${moved.length} fact(s): ${reason}. Every future agent now reads them as confirmed.`, retrieved: factIds, meko: ['memory_promote'] });
    return moved;
  }
}

export { DRUGS };

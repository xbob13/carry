// Listener: hears what the patient or family says, in English or Spanish,
// keeps it verbatim (Meko conversation), and turns it into facts.
//
// Offline, claims are pulled out with the deterministic rules below so the
// demo and tests are repeatable. In live mode the verbatim turn is also sent
// through Meko's memory_add, whose server-side extractor builds its own
// memories from it; CARRY's structured claims ride along as metadata.

import { resolveDrug, INDICATIONS } from '../knowledge/drugs.js';

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const DESCRIPTORS = [
  { re: /blood pressure|presion|tension/, indication: 'hypertension' },
  { re: /blood thinner|anticoagul|para la sangre|para adelgazar la sangre/, indication: 'atrial fibrillation' },
  { re: /water pill|diuretic|para orinar/, indication: 'edema' },
  { re: /memory|memoria/, indication: 'dementia' },
];

const REASONS = [
  { re: /cough|\btos\b/, reason: 'a dry cough' },
  { re: /dizz|mare/, reason: 'dizziness' },
  { re: /stomach|estomago/, reason: 'stomach upset' },
];

function targetDrug(text, activeMeds) {
  const explicit = resolveDrug(text);
  if (explicit) return explicit.name;
  for (const d of DESCRIPTORS) {
    if (!d.re.test(text)) continue;
    const match = activeMeds.find((m) => (INDICATIONS[resolveDrug(m)?.name] || []).includes(d.indication));
    return match ? resolveDrug(match).name : null;
  }
  return null;
}

/** Pull structured claims out of one utterance. */
export function extractClaims(raw, { activeMeds = [], speaker } = {}) {
  const text = fold(raw);
  const claims = [];

  if (/\b(stopped|quit|no longer take|not taking|don'?t take)\b|deje (la|el|de)|ya no (la |lo )?tomo|no (la |lo )?estoy tomando/.test(text)) {
    const drug = targetDrug(text, activeMeds);
    const reason = REASONS.find((r) => r.re.test(text))?.reason;
    if (drug) claims.push({ kind: 'not_taking', drug, reason });
  }

  if (/penicil/.test(text) || /(allerg|alerg)/.test(text)) {
    const substance = /penicil/.test(text) ? 'penicillin' : resolveDrug(text)?.name;
    const reactionMatch = /(closed my throat|throat closed|cerro la garganta|se me cerro la garganta|couldn'?t breathe|no podia respirar|hives|ronchas|swell(ing)? of (my )?(face|lips))/.exec(text);
    if (substance) claims.push({ kind: 'allergy', substance, reaction: reactionMatch ? reactionMatch[0] : 'reaction not described' });
  }

  const symptom = /(ankles? (are |have been )?(swelling|swollen)|swollen ankles|tobillos hinchados|se me hinchan los tobillos|short of breath|falta de aire)/.exec(text);
  if (symptom) claims.push({ kind: 'symptom', symptom: symptom[0] });

  if (/(can know|may know|can see|puede saber|puede ver)/.test(text)) {
    const categories = [];
    if (/medicin|medicamento/.test(text)) categories.push('medicines');
    if (/allerg|alerg/.test(text)) categories.push('allergies');
    if (/appointment|cita/.test(text)) categories.push('appointments');
    if (/hospital/.test(text)) categories.push('hospital stays');
    const excluded = /(counsel|consejeri|terapia|therapy)/.test(text) ? ['counseling'] : [];
    const grantee = /(\b[a-z]+)\s+(can|may|puede)/.exec(text)?.[1];
    claims.push({ kind: 'consent', grantee: grantee ? grantee[0].toUpperCase() + grantee.slice(1) : speaker, categories, excluded });
  }

  if (/(memory medicine|medicina para la memoria|pastilla para la memoria|memory patch)/.test(text)) {
    claims.push({ kind: 'taking', indication: 'dementia', label: 'memory medicine' });
  }

  return claims;
}

export class Listener {
  constructor(sys) {
    this.sys = sys;
    this.conversationId = null;
  }

  async _conversation() {
    if (!this.conversationId) {
      const { id } = await this.sys.dp.core.createConversation({ agentId: 'carry:listener', title: `What ${this.sys.patient.name} said` });
      this.conversationId = id;
    }
    return this.conversationId;
  }

  /**
   * @param {{speaker: string, who: 'patient'|'family', lang: 'en'|'es', text: string, translation?: string, facility: string, date: string}} u
   */
  async hear(u) {
    const { gk, trace, dp } = this.sys;
    const conv = await this._conversation();
    await dp.core.addMessage(conv, { agentId: 'carry:listener', input: u.text, output: '', metadata: { speaker: u.speaker, lang: u.lang, at: u.date } });

    const meds = (await gk.read({ agent: 'listener', datapack: 'core', purpose: 'which pill does she mean?', types: ['medication'] })).map((m) => m.metadata.drug);
    const claims = extractClaims(`${u.text} ${u.translation || ''}`, { activeMeds: meds, speaker: u.speaker });

    const source = { kind: u.who, facility: u.facility, date: u.date, author: u.speaker };
    const statement = await gk.write({
      agent: 'listener',
      conversationId: conv,
      fact: { type: 'statement', who: u.who, speaker: u.speaker, lang: u.lang, verbatim: u.text, translation: u.translation, claims, source },
    });
    const wrote = [statement.id];

    for (const c of claims) {
      if (c.kind === 'allergy') {
        const f = await gk.write({ agent: 'listener', conversationId: conv, fact: { type: 'allergy', category: 'drug', substance: c.substance, reaction: c.reaction, verification: 'reported', source, verbatim: u.text } });
        wrote.push(f.id);
      }
      if (c.kind === 'consent') {
        const f = await gk.write({ agent: 'listener', conversationId: conv, fact: { type: 'consent', grantee: c.grantee, grantee_role: 'family', categories: c.categories, excluded: c.excluded, source, verbatim: u.text } });
        wrote.push(f.id);
      }
    }

    trace.add({
      agent: 'listener',
      action: 'capture',
      datapack: 'core',
      detail: `Kept ${u.speaker}'s words verbatim (${u.lang}) and extracted ${claims.length ? claims.map((c) => c.kind).join(', ') : 'no claims'}.`,
      verbatim: u.text,
      wrote,
      meko: ['conversation_add_message', 'memory_add'],
    });
    return { statementId: statement.id, claims, wrote };
  }
}

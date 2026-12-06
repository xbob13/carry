// The Gatekeeper: the only component that holds every datapack handle.
//
// Meko's own guidance is that agent_id attributes a write but is not an
// access boundary, and that content which must not be co-discovered belongs
// in a separate datapack. CARRY follows that literally:
//   core      - the patient's medical memory (allergies, meds, statements...)
//   sensitive - behavioral-health notes; a different datapack, never searched
//               by default, opened only by a logged break-glass
//   shared    - drug knowledge, case library and verified learnings shared
//               across patients (collective memory)
// Agents never get a datapack handle. They ask the Gatekeeper, which applies
// the patient's consent and time-limited grants, logs the decision and hands
// back only the facts that agent may see.

import { factText } from './facts.js';

export class AccessDenied extends Error {
  constructor(decision) {
    super(decision.reason);
    this.decision = decision;
  }
}

const POLICY = {
  listener: { core: ['write', 'read:types:medication'], shared: ['read'] },
  archivist: { core: ['read', 'write'], sensitive: ['write'], shared: ['read'] },
  'er-briefing': { core: ['read:grant'], shared: ['read'] },
  sentinel: { core: ['read'], shared: ['read'] },
  family: { core: ['read:consent'] },
  billing: { core: ['read:encounters'] },
  clinician: { core: ['read:grant', 'write'], sensitive: ['read:break-glass'], shared: ['read'] },
  pharmacist: { core: ['read', 'write', 'promote'], shared: ['read', 'write'] },
};

// Consent categories the patient speaks in, mapped to fact types.
export const CONSENT_CATEGORIES = {
  medicines: ['medication'],
  allergies: ['allergy'],
  appointments: ['appointment'],
  'hospital stays': ['encounter'],
};

export class Gatekeeper {
  constructor({ datapacks, trace, clock, patientId }) {
    this.dp = datapacks; // { core, sensitive, shared }
    this.trace = trace;
    this.clock = clock;
    this.patientId = patientId;
    this.grants = []; // { grantee, datapack, until, reason }
    this.log = [];
  }

  grant({ grantee, datapack = 'core', until, reason }) {
    const g = { grantee, datapack, until, reason, at: this.clock.now() };
    this.grants.push(g);
    this._record({ agent: 'gatekeeper', datapack, purpose: `grant to ${grantee}`, decision: 'granted', reason: `${reason}. Expires ${until}.` });
    return g;
  }

  revoke(grantee, reason) {
    const before = this.grants.length;
    this.grants = this.grants.filter((g) => g.grantee !== grantee);
    this._record({ agent: 'gatekeeper', datapack: 'core', purpose: `revoke ${grantee}`, decision: 'revoked', reason, count: before - this.grants.length });
  }

  _activeGrant(agent, datapack) {
    const now = this.clock.now();
    return this.grants.find((g) => g.grantee === agent && g.datapack === datapack && g.until > now);
  }

  _record(entry) {
    const e = { at: this.clock.now(), ...entry };
    this.log.push(e);
    this.trace.add({ agent: 'gatekeeper', action: 'access', datapack: entry.datapack, detail: `${entry.agent} → ${entry.datapack}: ${entry.decision}. ${entry.reason}`, decision: entry.decision, purpose: entry.purpose });
    return e;
  }

  _deny(agent, datapack, purpose, reason) {
    const decision = this._record({ agent, datapack, purpose, decision: 'denied', reason });
    throw new AccessDenied(decision);
  }

  /** Who the patient has named for a role (names and categories only). */
  async consentFor(role) {
    return (await this._consent()).filter((c) => c.grantee_role === role).map(({ grantee, categories, excluded }) => ({ grantee, categories, excluded }));
  }

  async _consent() {
    const rows = await this.dp.core.getAllMemories({ where: (m) => m.type === 'consent' && m.patient === this.patientId });
    return rows.map((r) => r.metadata);
  }

  /**
   * Read facts on behalf of an agent.
   * @returns {Promise<Array>} memory rows (id, text, metadata)
   */
  async read({ agent, datapack = 'core', purpose, types, grantee, breakGlassReason }) {
    const rules = POLICY[agent]?.[datapack] || [];
    const readRule = rules.find((r) => r.startsWith('read'));
    if (!readRule) return this._deny(agent, datapack, purpose, `${agent} has no read access to the ${datapack} datapack.`);

    let allowedTypes = types ? new Set(types) : null;
    let reason = 'role policy';

    if (readRule === 'read:grant') {
      const g = this._activeGrant(grantee || agent, datapack);
      if (!g) return this._deny(agent, datapack, purpose, `No active grant for ${grantee || agent}. Access is opened by an emergency activation and expires automatically.`);
      reason = `active grant: ${g.reason}, until ${g.until}`;
    }
    if (readRule === 'read:consent') {
      const consents = (await this._consent()).filter((c) => c.grantee_role === agent);
      if (!consents.length) return this._deny(agent, datapack, purpose, 'The patient has not consented to share anything with this person.');
      const ok = new Set(consents.flatMap((c) => c.categories.flatMap((cat) => CONSENT_CATEGORIES[cat] || [])));
      allowedTypes = new Set([...(allowedTypes || ok)].filter((t) => ok.has(t)));
      reason = `patient consent: ${consents.map((c) => c.categories.join(', ')).join('; ')}`;
    }
    if (readRule === 'read:encounters') {
      allowedTypes = new Set(['encounter']);
      if (types && types.some((t) => t !== 'encounter')) {
        this._record({ agent, datapack, purpose, decision: 'narrowed', reason: `Billing may read encounter records only. Requested ${types.join(', ')}; returning encounters.` });
      }
      reason = 'billing: encounter codes only';
    }
    if (readRule.startsWith('read:types:')) {
      const only = readRule.slice('read:types:'.length).split(',');
      allowedTypes = new Set(only);
      reason = `${agent} may read ${only.join(', ')} only`;
    }
    if (readRule === 'read:break-glass') {
      if (!breakGlassReason) return this._deny(agent, datapack, purpose, 'Behavioral-health notes live in a separate datapack. Opening it needs a stated emergency reason, which is logged.');
      reason = `BREAK-GLASS by ${agent}: ${breakGlassReason}`;
    }

    const store = this.dp[datapack];
    const rows = await store.getAllMemories({
      where: (m) => m.patient === this.patientId && (!allowedTypes || allowedTypes.has(m.type)),
    });
    // Verified facts live in the datapack's knowledge after promotion.
    const promoted = store.knowledge
      ? store.knowledge.filter((k) => k.metadata.patient === this.patientId && (!allowedTypes || allowedTypes.has(k.metadata.type)))
      : [];
    const all = dedupe([...rows, ...promoted]);
    this._record({ agent, datapack, purpose, decision: readRule === 'read:break-glass' ? 'break-glass' : 'granted', reason: `${reason}. ${all.length} facts${allowedTypes ? ` of type ${[...allowedTypes].join('/')}` : ''}.` });
    return all;
  }

  async write({ agent, datapack = 'core', fact, conversationId }) {
    const rules = POLICY[agent]?.[datapack] || [];
    if (!rules.includes('write')) return this._deny(agent, datapack, 'write', `${agent} cannot write to the ${datapack} datapack.`);
    const metadata = { carry: 1, patient: this.patientId, ...fact, recorded_at: this.clock.now() };
    const res = await this.dp[datapack].addMemory({ agentId: `carry:${agent}`, conversationId, text: factText(metadata), metadata });
    return { id: res.id, metadata };
  }

  async promote({ agent, ids, reason }) {
    const rules = POLICY[agent]?.core || [];
    if (!rules.includes('promote')) return this._deny(agent, 'core', 'promote', `${agent} cannot verify facts.`);
    const moved = await this.dp.core.promote(ids, { by: agent, reason });
    this._record({ agent, datapack: 'core', purpose: 'verify', decision: 'promoted', reason: `${ids.length} fact(s) verified and promoted to the datapack's shared knowledge: ${reason}` });
    return moved;
  }
}

function dedupe(rows) {
  const seen = new Set();
  return rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
}

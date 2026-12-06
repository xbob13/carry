// Wires one patient's CARRY system: three datapacks, the Gatekeeper, the
// agents, a shared clock and the trace.

import { LocalDatapack } from './memory/local.js';
import { Gatekeeper } from './gatekeeper.js';
import { Trace, Clock, estimateTokens } from './trace.js';
import { Listener } from './agents/listener.js';
import { Archivist, Sentinel, ERBriefing, FamilyAgent, BillingAgent, Reviewer } from './agents/team.js';
import { DRUGS, INTERACTIONS } from './knowledge/drugs.js';

export function createSystem({ patient, start, datapacks } = {}) {
  const clock = new Clock(start);
  const trace = new Trace({ clock });
  const dp = datapacks || {
    core: new LocalDatapack({ name: `carry-${patient.id}-core`, kind: 'core' }),
    sensitive: new LocalDatapack({ name: `carry-${patient.id}-sensitive`, kind: 'sensitive' }),
    shared: new LocalDatapack({ name: 'carry-shared-knowledge', kind: 'shared' }),
  };
  const gk = new Gatekeeper({ datapacks: dp, trace, clock, patientId: patient.id });

  // Everything written about the patient, kept to size the "stuff the whole
  // record into every prompt" baseline the token report compares against.
  const written = [];
  const origWrite = gk.write.bind(gk);
  gk.write = async (args) => {
    const res = await origWrite(args);
    written.push(JSON.stringify(res.metadata));
    return res;
  };

  const sys = {
    patient,
    clock,
    trace,
    dp,
    gk,
    fullRecordTokens: async () => estimateTokens(written.join('\n')),
  };
  sys.listener = new Listener(sys);
  sys.archivist = new Archivist(sys);
  sys.sentinel = new Sentinel(sys);
  sys.er = new ERBriefing(sys);
  sys.family = new FamilyAgent(sys);
  sys.billing = new BillingAgent(sys);
  sys.pharmacist = new Reviewer(sys, 'pharmacist');
  sys.clinician = new Reviewer(sys, 'clinician');
  return sys;
}

/** Load drug knowledge into the shared datapack (collective memory). */
export async function seedSharedKnowledge(shared) {
  for (const d of Object.values(DRUGS)) {
    const text = `${d.name}${d.brands?.length ? ` (brand names: ${d.brands.join(', ')})` : ''} is a ${d.classes.join(', ')}.${d.note ? ` ${d.note}` : ''}${d.risk ? ` ${d.risk}` : ''}`;
    await shared.addKnowledge({ text, metadata: { type: 'drug', name: d.name, brands: d.brands, classes: d.classes, origin: d.origin || [] } });
  }
  for (const ix of INTERACTIONS) {
    await shared.addKnowledge({ text: `${ix.pair.join(' + ')}: ${ix.effect} ${ix.management}`, metadata: { type: 'interaction', pair: ix.pair, severity: ix.severity, sources: ix.sources } });
  }
}

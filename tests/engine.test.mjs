import test from 'node:test';
import assert from 'node:assert/strict';
import { replayAll } from '../core/replay.js';
import { CASES } from '../cases/library.js';
import { runStory } from '../core/run.js';
import { STORY } from '../core/story/rosa.js';
import { extractClaims } from '../core/agents/listener.js';
import { resolveDrug } from '../core/knowledge/drugs.js';
import { reactionClass, allergyRelation } from '../core/facts.js';

test('brand names resolve to the hidden class', () => {
  assert.equal(resolveDrug('Zosyn 4.5 g IV').name, 'piperacillin-tazobactam');
  assert.deepEqual(resolveDrug('Tazocin').classes.slice(0, 1), ['penicillin']);
  assert.equal(resolveDrug('Augmentin 875').name, 'amoxicillin-clavulanate');
  assert.equal(resolveDrug('Amaryl').name, 'glimepiride');
  assert.equal(resolveDrug('Fragmin').origin[0], 'porcine');
});

test('reactions are graded, including Spanish', () => {
  assert.equal(reactionClass('anaphylaxis'), 'severe-immediate');
  assert.equal(reactionClass('se me cerró la garganta'), 'severe-immediate');
  assert.equal(reactionClass('DRESS'), 'severe-delayed');
  assert.equal(reactionClass('hives'), 'immediate');
  assert.equal(reactionClass('nausea'), 'intolerance');
});

test('allergy relations', () => {
  assert.equal(allergyRelation('Zosyn', 'penicillin'), 'same-class');
  assert.equal(allergyRelation('cefepime', 'penicillin'), 'cross-class');
  assert.equal(allergyRelation('cephalexin', 'cephalexin'), 'same-drug');
  assert.equal(allergyRelation('vancomycin', 'penicillin'), null);
});

test('the Listener understands Rosa in Spanish', () => {
  const c1 = extractClaims('Dejé la pastilla de la presión, la que me daba tos.', { activeMeds: ['lisinopril', 'warfarin'] });
  assert.deepEqual(c1, [{ kind: 'not_taking', drug: 'lisinopril', reason: 'a dry cough' }]);
  const c2 = extractClaims('Penicilina no. Hace años la inyección me cerró la garganta. Y se me hinchan los tobillos.', {});
  assert.equal(c2.find((c) => c.kind === 'allergy').substance, 'penicillin');
  assert.ok(c2.some((c) => c.kind === 'symptom'));
  const c3 = extractClaims('Carmen puede saber de mis medicinas, mis alergias, mis citas y si estoy en el hospital. Lo de la consejería no.', {});
  assert.deepEqual(c3[0].categories, ['medicines', 'allergies', 'appointments', 'hospital stays']);
  assert.deepEqual(c3[0].excluded, ['counseling']);
});

test('every published case is caught and every control stays quiet', async () => {
  const { score, results } = await replayAll(CASES);
  const failed = results.filter((r) => !r.pass).map((r) => `${r.id}: ${r.events.flatMap((e) => e.problems).join('; ')}`);
  assert.deepEqual(failed, []);
  assert.equal(score.caught, score.cases);
  assert.equal(score.controlsQuiet, score.controls);
  assert.equal(score.falseBlocks, 0);
});

test('the Rosa story: the catch, the gate and the handoff', async () => {
  const { results, summary } = await runStory(STORY);
  const step = (id) => results.find((r) => r.id === id);
  assert.ok(results.every((r) => !r.error), results.filter((r) => r.error).map((r) => `${r.id}: ${r.error}`).join('\n'));

  // Zosyn: hard stop, traced to the 2011 clinic chart and to what she said.
  const zosyn = step('s14').output.warnings[0];
  assert.equal(zosyn.level, 'stop');
  assert.ok(zosyn.evidence.some((e) => e.source.facility === 'San Lucio Rural Health Clinic' && e.date === '2011-03-14'));
  assert.ok(zosyn.evidence.some((e) => /garganta/.test(e.verbatim || '')));

  assert.equal(step('s15').output.warnings[0].level, 'check'); // cefepime: check first, not stop
  assert.equal(step('s16').output.warnings[0].level, 'clear'); // morphine: cleared
  assert.equal(step('s10').output.warnings[0].type, 'prescriber_clash');

  // The briefing went out before the order and already carried the allergy.
  assert.match(step('s13').output.text, /PENICILLIN/);
  assert.match(step('s13').output.text, /NOT TAKING: lisinopril/);
  assert.doesNotMatch(step('s13').output.text, /counsel/i);

  // Billing was narrowed and refused the sensitive datapack.
  assert.deepEqual(step('s19').output.map((x) => x.decision), ['narrowed', 'denied']);
  // Carmen's update is Spanish and leaves out counseling.
  assert.match(step('s18').output.message, /penicilina/);
  assert.doesNotMatch(step('s18').output.message, /consejer/i);
  // The ER grant expires.
  assert.equal(step('s22').output.decision, 'denied');

  const types = new Set(results.flatMap((r) => r.output?.warnings || []).map((w) => w.type));
  for (const t of ['hidden_allergy', 'clearance', 'prescriber_clash', 'prescribed_vs_taken', 'doesnt_fit', 'slow_drift', 'loose_end']) assert.ok(types.has(t), `story raises ${t}`);
  assert.ok(summary.tokens.carry < summary.tokens.baseline / 5);
});

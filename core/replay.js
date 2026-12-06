// Replays the case library through the real engine and scores the results.

import { createSystem, seedSharedKnowledge } from './system.js';
import { evaluate } from './warnings/engine.js';
import { LEVELS } from './facts.js';

function judge(warnings, expect) {
  const problems = [];
  if (expect.none && warnings.length) problems.push(`expected no warnings, got ${warnings.map((w) => `${w.type}/${w.level}`).join(', ')}`);
  for (const m of expect.must || []) {
    if (!warnings.some((w) => w.type === m.type && w.level === m.level)) problems.push(`missing ${m.type}/${m.level}`);
  }
  for (const n of expect.mustNot || []) {
    const bad = warnings.filter((w) => w.level === n.level && (!n.type || w.type === n.type));
    if (bad.length) problems.push(`must not raise ${n.level}: got ${bad.map((w) => w.title).join('; ')}`);
  }
  return problems;
}

export async function replayCase(c) {
  const start = c.now || '2026-12-06T12:00:00Z';
  const sys = createSystem({ patient: { id: c.id.toLowerCase(), name: `Case ${c.id}`, age: null, sex: '' }, start });
  await seedSharedKnowledge(sys.dp.shared);
  for (const f of c.setup) await sys.archivist.ingest(f);
  const events = [];
  for (const e of c.events) {
    let out;
    if (e.event.kind === 'review') {
      const facts = await sys.gk.read({ agent: 'sentinel', datapack: 'core', purpose: 'case review' });
      out = { warnings: evaluate(e.event, facts, { now: sys.clock.now() }) };
    } else {
      out = await sys.sentinel.check(e.event);
    }
    const problems = judge(out.warnings, e.expect);
    events.push({ event: e.event, expect: e.expect, warnings: out.warnings, pass: problems.length === 0, problems });
  }
  const falseBlocks = events.flatMap((ev) => ev.warnings.filter((w) => w.level === 'stop' && !(ev.expect.must || []).some((m) => m.level === 'stop')));
  return { id: c.id, title: c.title, kind: c.kind, pattern: c.pattern, source: c.source, summary: c.summary, assumptions: c.assumptions, note: c.note, events, pass: events.every((e) => e.pass), falseBlocks: falseBlocks.length, trace: sys.trace.steps };
}

export async function replayAll(cases) {
  const results = [];
  for (const c of cases) results.push(await replayCase(c));
  const real = results.filter((r) => r.kind !== 'control');
  const controls = results.filter((r) => r.kind === 'control');
  return {
    results,
    score: {
      cases: real.length,
      caught: real.filter((r) => r.pass).length,
      controls: controls.length,
      controlsQuiet: controls.filter((r) => r.pass).length,
      falseBlocks: results.reduce((n, r) => n + r.falseBlocks, 0),
      events: results.reduce((n, r) => n + r.events.length, 0),
      eventsPassed: results.reduce((n, r) => n + r.events.filter((e) => e.pass).length, 0),
      topLevelByCase: Object.fromEntries(results.map((r) => [r.id, r.events.map((e) => e.warnings[0]?.level || 'none')])),
    },
    levels: LEVELS,
  };
}

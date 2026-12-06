// Runs the story (or a case) step by step and collects what each agent did.

import { createSystem, seedSharedKnowledge } from './system.js';

export async function runStory(story, { datapacks, onStep, seed = true } = {}) {
  const sys = createSystem({ patient: story.patient, start: story.start, datapacks });
  if (seed) await seedSharedKnowledge(sys.dp.shared);
  const results = [];
  for (const step of story.steps) {
    sys.clock.set(step.at);
    const traceFrom = sys.trace.steps.length;
    const accessFrom = sys.gk.log.length;
    let output = null;
    let error = null;
    try {
      output = await step.run(sys);
    } catch (e) {
      error = e.message;
    }
    const r = {
      id: step.id,
      at: step.at,
      chapter: step.chapter,
      title: step.title,
      narrative: step.narrative,
      highlight: !!step.highlight,
      output: output ?? null,
      error,
      trace: sys.trace.steps.slice(traceFrom),
      access: sys.gk.log.slice(accessFrom),
    };
    results.push(r);
    if (onStep) await onStep(r, sys);
  }
  return { sys, results, summary: summarize(sys, results) };
}

export function summarize(sys, results) {
  const warnings = results.flatMap((r) => r.output?.warnings || []);
  const count = (lvl) => warnings.filter((w) => w.level === lvl).length;
  const tokens = sys.trace.tokenTotals();
  const memories = Object.fromEntries(
    Object.entries(sys.dp).map(([k, d]) => [k, { name: d.name, backend: d.backend, memories: d.memories?.length ?? null, knowledge: d.knowledge?.length ?? null, calls: d.calls.length }]),
  );
  return {
    steps: results.length,
    warnings: { stop: count('stop'), check: count('check'), headsup: count('headsup'), clear: count('clear') },
    types: [...new Set(warnings.map((w) => w.type))],
    access: {
      granted: sys.gk.log.filter((a) => a.decision === 'granted').length,
      denied: sys.gk.log.filter((a) => a.decision === 'denied').length,
      narrowed: sys.gk.log.filter((a) => a.decision === 'narrowed').length,
    },
    tokens,
    datapacks: memories,
    traceSteps: sys.trace.steps.length,
  };
}

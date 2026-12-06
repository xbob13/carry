// Runs the real CARRY engine in the browser (LocalDatapack) once per visit
// and shares the results with every page.
import { createContext, useContext, useEffect, useState } from 'react';
import { runStory } from '../../core/run.js';
import { replayAll } from '../../core/replay.js';
import { STORY } from '../../core/story/rosa.js';
import { CASES } from '../../cases/library.js';

const Ctx = createContext(null);

export function EngineProvider({ children }) {
  const [state, setState] = useState({ ready: false });
  useEffect(() => {
    let alive = true;
    (async () => {
      const t0 = performance.now();
      const story = await runStory(STORY);
      const replay = await replayAll(CASES);
      let live = null;
      try {
        const res = await fetch('./data/live-run.json', { cache: 'no-store' });
        if (res.ok) live = await res.json();
      } catch {
        /* no recorded Meko run yet */
      }
      if (alive) setState({ ready: true, story, replay, live, ms: Math.round(performance.now() - t0) });
    })().catch((e) => alive && setState({ ready: true, error: e.message }));
    return () => {
      alive = false;
    };
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useEngine = () => useContext(Ctx);

/** Find a fact (memory row) by id in any datapack of the story run. */
export function findFact(sys, id) {
  for (const dp of Object.values(sys.dp)) {
    const hit = dp.memories.find((m) => m.id === id) || dp.knowledge.find((k) => k.id === id);
    if (hit) return { ...hit, datapack: dp.name };
  }
  return null;
}

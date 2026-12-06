// The decision trace: every retrieval, every check and every access decision,
// in order, with the memory ids it rested on. In live mode each step is also
// posted to the agent's Meko conversation, whose id is the Meko trace id, so
// the same chain shows up in Meko's Observe view.

export const estimateTokens = (value) => Math.ceil(JSON.stringify(value ?? '').length / 4);

export class Trace {
  constructor({ clock }) {
    this.clock = clock;
    this.steps = [];
    this.seq = 0;
  }

  add(step) {
    const entry = { id: `t${String(++this.seq).padStart(3, '0')}`, at: this.clock.now(), ...step };
    this.steps.push(entry);
    return entry;
  }

  /** Steps that touched a given fact id, oldest first: "where did this come from?" */
  lineage(factId) {
    return this.steps.filter((s) => (s.retrieved || []).includes(factId) || (s.wrote || []).includes(factId));
  }

  tokenTotals() {
    return this.steps.reduce(
      (acc, s) => {
        if (s.tokens) {
          acc.baseline += s.tokens.baseline || 0;
          acc.carry += s.tokens.carry || 0;
          acc.calls += 1;
        }
        return acc;
      },
      { baseline: 0, carry: 0, calls: 0 },
    );
  }
}

export class Clock {
  constructor(start) {
    this.t = new Date(start).getTime();
  }
  now() {
    return new Date(this.t).toISOString();
  }
  set(iso) {
    this.t = new Date(iso).getTime();
  }
  today() {
    return this.now().slice(0, 10);
  }
}

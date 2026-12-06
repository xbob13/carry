// Runs the Rosa story against real Meko datapacks and records the run.
//   MEKO_API_KEY=... npm run meko:live   (datapacks are found by name, or set MEKO_DP_CORE / _SENSITIVE / _SHARED)
// Add --skip-seed when the shared knowledge datapack is already loaded.
//
// Output: public/data/live-run.json (the demo site's "Recorded on Meko" tab)
// and a per-call log of every Meko request with timings.
import './env.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { MekoClient, MekoDatapack, MEKO_DEFAULT_URL } from '../core/memory/meko.js';
import { runStory } from '../core/run.js';
import { STORY } from '../core/story/rosa.js';

const env = (k) => {
  if (!process.env[k]) {
    console.error(`Missing ${k}. Run npm run meko:check first; it prints the values.`);
    process.exit(1);
  }
  return process.env[k];
};

const client = new MekoClient({ url: process.env.MEKO_URL || MEKO_DEFAULT_URL, apiKey: env('MEKO_API_KEY') });
await client.connect();

const NIL = '00000000000000000000000000000000';
const NAMES = { core: 'carry-rosa-core', sensitive: 'carry-rosa-sensitive', shared: 'carry-shared-knowledge' };
async function resolveId(kind) {
  const envId = process.env[`MEKO_DP_${kind.toUpperCase()}`];
  if (envId) return envId;
  const data = await client.call('datapack_search', { conversation_id: NIL, query: NAMES[kind], limit: 10 });
  const rows = data?.results || data?.datapacks || (Array.isArray(data) ? data : []);
  const hit = rows.find((r) => r.name === NAMES[kind]);
  if (!hit) {
    console.error(`Datapack "${NAMES[kind]}" not found. Create it at cloud.mekodata.ai or set MEKO_DP_${kind.toUpperCase()}.`);
    process.exit(1);
  }
  return hit.id || hit.datapack_id;
}
const mk = async (kind) => {
  const id = await resolveId(kind);
  const conv = await client.call('conversation_create', { scope: 'write', agent_id: 'carry:run', title: `CARRY story run ${new Date().toISOString()}`, datapack_id: id });
  return new MekoDatapack(client, { datapackId: id, name: NAMES[kind], kind, traceConversationId: conv?.conversation_id || conv?.id });
};
const datapacks = { core: await mk('core'), sensitive: await mk('sensitive'), shared: await mk('shared') };
const seed = !process.argv.includes('--skip-seed');

const started = Date.now();
const { results, summary, sys } = await runStory(STORY, {
  datapacks,
  seed,
  onStep: (r) => console.log(`${r.id} ${r.title}${r.error ? `  ERROR ${r.error}` : ''}${(r.output?.warnings || []).map((w) => `\n    [${w.level}] ${w.title}`).join('')}`),
});

// Meko's own token accounting for a context_search the briefing would make.
let tokenSavings = null;
try {
  tokenSavings = (await datapacks.core.contextSearch({ query: 'Rosa penicillin allergy anaphylaxis', agentId: 'carry:er-briefing' })).token_savings;
} catch (e) {
  tokenSavings = { error: e.message };
}

await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../public/data/live-run.json', import.meta.url),
  JSON.stringify({
    recordedAt: new Date().toISOString(),
    backend: 'meko',
    url: client.url,
    seconds: Math.round((Date.now() - started) / 1000),
    datapacks: Object.fromEntries(Object.entries(datapacks).map(([k, d]) => [k, { id: d.id, name: d.name, traceConversationId: d.traceConversationId, calls: d.calls.length }])),
    mekoCalls: client.log,
    tokenSavings,
    summary,
    steps: results.map(({ trace, ...r }) => ({ ...r, traceCount: trace.length })),
    trace: sys.trace.steps,
  }, null, 1),
);
console.log(`\nRecorded ${client.log.length} Meko calls in ${Math.round((Date.now() - started) / 1000)}s → public/data/live-run.json`);

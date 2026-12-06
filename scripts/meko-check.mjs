// Connects to Meko and proves the wiring CARRY depends on, step by step.
//   MEKO_API_KEY=mko_tkn_... npm run meko:check
// Optional: MEKO_URL (default https://mcp.mekodata.ai/mcp)
//
// It lists the tools, finds or reports the three CARRY datapacks, then writes
// one canary fact to the core datapack and reads it back by id to confirm
// that CARRY's structured metadata survives the round trip. The canary is
// deleted afterwards.
import './env.mjs';
import { MekoClient, MEKO_DEFAULT_URL } from '../core/memory/meko.js';

const need = ['memory_add', 'memory_search', 'memory_get_all', 'memory_get_by_id', 'memory_promote', 'context_search', 'knowledgebase_search', 'conversation_create', 'conversation_add_message', 'datapack_search'];
const NAMES = { core: process.env.MEKO_DP_CORE_NAME || 'carry-rosa-core', sensitive: process.env.MEKO_DP_SENSITIVE_NAME || 'carry-rosa-sensitive', shared: process.env.MEKO_DP_SHARED_NAME || 'carry-shared-knowledge' };

const step = (n, msg) => console.log(`${n}. ${msg}`);
const client = new MekoClient({ url: process.env.MEKO_URL || MEKO_DEFAULT_URL, apiKey: process.env.MEKO_API_KEY });

const tools = await client.connect();
step(1, `Connected. ${tools.length} tools offered.`);
const missing = need.filter((t) => !tools.includes(t));
step(2, missing.length ? `MISSING tools CARRY uses: ${missing.join(', ')}` : 'Every tool CARRY uses is offered.');

const NIL = '00000000000000000000000000000000';
const ids = {};
for (const [kind, name] of Object.entries(NAMES)) {
  const data = await client.call('datapack_search', { conversation_id: NIL, query: name, limit: 10 });
  const rows = data?.results || data?.datapacks || (Array.isArray(data) ? data : []);
  const hit = rows.find((r) => r.name === name);
  ids[kind] = hit?.id || hit?.datapack_id || null;
  step(3, `${kind} datapack "${name}": ${ids[kind] || 'NOT FOUND. Create it at cloud.mekodata.ai (Datapacks → New) or set MEKO_DP_' + kind.toUpperCase() + '_NAME.'}`);
}

if (ids.core) {
  const conv = await client.call('conversation_create', { scope: 'write', agent_id: 'carry:check', title: 'carry meko:check', datapack_id: ids.core });
  const conversationId = conv?.conversation_id || conv?.id;
  const marker = `carry-canary-${Date.now()}`;
  const meta = { carry: 1, patient: 'canary', type: 'canary', marker };
  const added = await client.call('memory_add', { text: `CARRY connection test ${marker}. Safe to delete.`, agent_id: 'carry:check', conversation_id: conversationId, datapack_id: ids.core, metadata: JSON.stringify(meta) });
  const id = added?.id || added?.memory_id || added?.results?.[0]?.id;
  step(4, `memory_add → ${id || JSON.stringify(added).slice(0, 160)}`);
  if (id) {
    const back = await client.call('memory_get_by_id', { memory_id: id, conversation_id: conversationId, datapack_id: ids.core });
    const m = back?.memory || back;
    let md = m?.metadata;
    if (typeof md === 'string') md = JSON.parse(md);
    step(5, md?.marker === marker ? 'Metadata round-trips: CARRY can run on Meko as-is.' : `Metadata did NOT round-trip (got ${JSON.stringify(md).slice(0, 200)}). Run live mode with CARRY_LEDGER=1 so structured facts also go to an artifact ledger.`);
    try {
      await client.call('memory_delete_by_id', { memory_id: id, conversation_id: conversationId, datapack_id: ids.core });
      step(6, 'Canary deleted.');
    } catch (e) {
      step(6, `Canary left in place (${e.message}). It is labeled type "canary".`);
    }
  }
}
console.log('\nSet these for npm run meko:live:');
for (const [k, v] of Object.entries(ids)) console.log(`  MEKO_DP_${k.toUpperCase()}=${v || '<create it first>'}`);

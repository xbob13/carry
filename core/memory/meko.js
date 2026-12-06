// MekoDatapack: the same interface as LocalDatapack, backed by Meko's MCP
// server (https://mcp.mekodata.ai/mcp) over Streamable HTTP.
//
// Tool names and argument shapes follow Meko's own installer package
// (@yugabytedb/meko-mcp 2.6.1: its meko-mcp-tools skill and migrate client).
// Where an argument name is not pinned down there (artifacts), the adapter
// reads the tool's inputSchema from tools/list at connect time and picks the
// matching property, so it adapts instead of guessing.
//
// Node only: Meko's WAF rejects requests with no User-Agent, and browsers do
// not let pages set one. The static demo site therefore runs on LocalDatapack
// and shows recorded Meko runs; `npm run meko:live` runs this adapter.

import { sha256Hex } from './hash.js';

export const MEKO_DEFAULT_URL = 'https://mcp.mekodata.ai/mcp';
const PROTOCOL_VERSION = '2025-03-26';

function parseSse(body) {
  const lines = String(body).split(/\r?\n/);
  const data = [];
  for (const line of lines) {
    const m = /^data: ?(.*)$/.exec(line);
    if (m) data.push(m[1]);
    else if (data.length && line === '') break;
  }
  return data.length ? data.join('\n') : body;
}

export class MekoClient {
  constructor({ url = MEKO_DEFAULT_URL, apiKey, userAgent = 'carry-contextcon/0.1 (+https://github.com/xbob13/carry)', timeoutMs = 60000 } = {}) {
    if (!apiKey) throw new Error('MEKO_API_KEY is required for the Meko backend');
    this.url = url;
    this.apiKey = apiKey;
    this.userAgent = userAgent;
    this.timeoutMs = timeoutMs;
    this.sessionId = null;
    this.reqId = 1;
    this.tools = new Map();
    this.log = []; // every request, for traces and the token report
  }

  async _rpc(method, params) {
    const body = JSON.stringify({ jsonrpc: '2.0', id: this.reqId++, method, params });
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': this.userAgent,
      Authorization: `Bearer ${this.apiKey}`,
    };
    if (this.sessionId) headers['Mcp-Session-Id'] = this.sessionId;
    const started = Date.now();
    const res = await fetch(this.url, { method: 'POST', headers, body, signal: AbortSignal.timeout(this.timeoutMs) });
    const sid = res.headers.get('mcp-session-id');
    if (sid) this.sessionId = sid;
    const raw = await res.text();
    const text = (res.headers.get('content-type') || '').includes('text/event-stream') ? parseSse(raw) : raw;
    this.log.push({ method, tool: params?.name, status: res.status, ms: Date.now() - started, bytesOut: body.length, bytesIn: text.length });
    if (!res.ok) {
      const err = new Error(`Meko ${method}${params?.name ? ` ${params.name}` : ''} failed: HTTP ${res.status} ${text.slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    if (!text) return null; // notifications return 202 with no body
    const parsed = JSON.parse(text);
    if (parsed.error) throw new Error(`Meko ${method} error: ${parsed.error.message || JSON.stringify(parsed.error)}`);
    return parsed.result;
  }

  async connect() {
    await this._rpc('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'carry', version: '0.1.0' },
    });
    try {
      await this._rpc('notifications/initialized', {});
    } catch {
      /* some servers answer notifications with 202 and no body; ignore */
    }
    const list = await this._rpc('tools/list', {});
    for (const t of list?.tools || []) this.tools.set(t.name, t);
    return [...this.tools.keys()];
  }

  has(tool) {
    return this.tools.has(tool);
  }

  /** First property of the tool's input schema that matches one of the candidates. */
  argName(tool, candidates) {
    const props = this.tools.get(tool)?.inputSchema?.properties || {};
    return candidates.find((c) => c in props) || candidates[0];
  }

  async call(name, args) {
    const clean = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
    const result = await this._rpc('tools/call', { name, arguments: clean });
    const first = result?.content?.find?.((c) => c.type === 'text')?.text;
    let data = result?.structuredContent ?? null;
    if (!data && first) {
      try {
        data = JSON.parse(first);
      } catch {
        data = { text: first };
      }
    }
    if (result?.isError || (data && data.error)) {
      const err = new Error(`Meko ${name}: ${data?.error || data?.detail || first || 'error'}`);
      err.detail = data;
      throw err;
    }
    return data;
  }
}

const asObj = (m) => {
  if (!m) return {};
  if (typeof m === 'object') return m;
  try {
    return JSON.parse(m);
  } catch {
    return {};
  }
};

const rowsOf = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.results || data.memories || data.items || data.rows || [];
};

const normRow = (r) => ({
  id: r.id || r.memory_id,
  text: r.memory || r.text || r.content || '',
  metadata: asObj(r.metadata),
  score: r.score ?? r.similarity ?? null,
  agent_id: r.agent_id,
  created_at: r.created_at,
});

export class MekoDatapack {
  /**
   * @param {MekoClient} client
   * @param {{datapackId: string, name: string, kind: 'core'|'sensitive'|'shared', traceConversationId: string}} opts
   */
  constructor(client, { datapackId, name, kind, traceConversationId }) {
    this.client = client;
    this.id = datapackId;
    this.name = name;
    this.kind = kind;
    this.backend = 'meko';
    this.traceConversationId = traceConversationId;
    this.calls = [];
  }

  _log(tool, args, result) {
    this.calls.push({ tool, datapack: this.name, args, at: Date.now(), resultCount: Array.isArray(result) ? result.length : 1 });
  }

  async addMemory({ agentId, conversationId, text, metadata = {} }) {
    const data = await this.client.call('memory_add', {
      text,
      agent_id: agentId,
      conversation_id: conversationId || this.traceConversationId,
      datapack_id: this.id,
      metadata: JSON.stringify(metadata),
    });
    const id = data?.id || data?.memory_id || rowsOf(data)[0]?.id || null;
    this._log('memory_add', { agentId }, { id });
    return { id, raw: data };
  }

  async searchMemory({ query, limit = 10, where, agentId = 'carry:gatekeeper' }) {
    const data = await this.client.call('memory_search', {
      query,
      agent_id: agentId,
      conversation_id: this.traceConversationId,
      datapack_id: this.id,
      limit,
    });
    const rows = rowsOf(data).map(normRow).filter((r) => !where || where(r.metadata, r));
    this._log('memory_search', { query }, rows);
    return rows;
  }

  async getAllMemories({ where, agentId = 'carry:gatekeeper' } = {}) {
    const out = [];
    let page = 1;
    let totalPages = 1;
    do {
      const data = await this.client.call('memory_get_all', {
        agent_id: agentId,
        conversation_id: this.traceConversationId,
        datapack_id: this.id,
        page,
        page_size: 100,
      });
      out.push(...rowsOf(data).map(normRow));
      totalPages = data?.total_pages || 1;
      page++;
    } while (page <= totalPages);
    // Promoted (verified) memories are listed separately by memory_get_all.
    try {
      const promoted = await this.client.call('memory_get_all', { agent_id: agentId, conversation_id: this.traceConversationId, datapack_id: this.id, promoted: true });
      out.push(...rowsOf(promoted).map((r) => ({ ...normRow(r), promoted: true })));
    } catch {
      /* older servers: no promoted listing */
    }
    const seen = new Set();
    const rows = out.filter((r) => (seen.has(r.id) ? false : seen.add(r.id)) && (!where || where(r.metadata, r)));
    this._log('memory_get_all', {}, rows);
    return rows;
  }

  async getMemory(id) {
    const data = await this.client.call('memory_get_by_id', { memory_id: id, conversation_id: this.traceConversationId, datapack_id: this.id });
    return data ? normRow(data.memory || data) : null;
  }

  async promote(ids, { by, agentId = 'carry:pharmacist' }) {
    const data = await this.client.call('memory_promote', {
      memory_ids: ids,
      conversation_id: this.traceConversationId,
      agent_id: agentId,
      datapack_id: this.id,
    });
    this._log('memory_promote', { ids, by }, ids);
    return data;
  }

  async searchKnowledge({ query, limit = 10, where }) {
    const data = await this.client.call('knowledgebase_search', {
      query,
      agent_id: 'carry',
      conversation_id: this.traceConversationId,
      datapack_id: this.id,
      limit,
    });
    const rows = rowsOf(data).map(normRow).filter((r) => !where || where(r.metadata, r));
    this._log('knowledgebase_search', { query }, rows);
    return rows;
  }

  // Shared knowledge rows are written as memories and promoted, which is the
  // Meko path for "a verified learning becomes everyone's knowledge".
  async addKnowledge({ text, metadata = {}, agentId = 'carry:librarian' }) {
    const { id } = await this.addMemory({ agentId, text, metadata: { ...metadata, kb: true } });
    if (id) await this.promote([id], { by: 'carry-seed', agentId });
    return { id };
  }

  async contextSearch({ query, limit = 10, agentId = 'carry:gatekeeper' }) {
    const data = await this.client.call('context_search', {
      query,
      agent_id: agentId,
      conversation_id: this.traceConversationId,
      datapack_id: this.id,
      limit,
    });
    const r = data?.results || {};
    this._log('context_search', { query }, r.memory || []);
    return {
      memory: (r.memory || []).map(normRow),
      knowledge_base: (r.knowledge_base || []).map(normRow),
      token_savings: data?.token_savings || null,
    };
  }

  async createConversation({ agentId, title }) {
    const data = await this.client.call('conversation_create', {
      scope: 'write',
      agent_id: agentId,
      title,
      datapack_id: this.id,
      metadata: JSON.stringify({ app: 'carry' }),
    });
    const id = data?.conversation_id || data?.id;
    this._log('conversation_create', { agentId, title }, { id });
    return { id };
  }

  async addMessage(conversationId, { agentId, input, output = '', metadata = {} }) {
    const seed = await sha256Hex(`${conversationId}|${input}|${metadata.at || ''}`);
    const data = await this.client.call('conversation_add_message', {
      scope: 'write',
      conversation_id: conversationId,
      agent_id: agentId,
      input,
      output,
      seed: seed.slice(0, 32),
      datapack_id: this.id,
      metadata: JSON.stringify(metadata),
    });
    this._log('conversation_add_message', { conversationId }, data);
    return data;
  }

  async getConversation(conversationId, agentId) {
    return this.client.call('conversation_get', { conversation_id: conversationId, agent_id: agentId, include_messages: true });
  }

  async putArtifact({ name, content }) {
    if (!this.client.has('artifact_put')) return { id: null, content_hash: null, skipped: 'artifact_put not offered by this server' };
    const contentKey = this.client.argName('artifact_put', ['content', 'data', 'text', 'body']);
    const nameKey = this.client.argName('artifact_put', ['name', 'filename', 'key', 'path']);
    const data = await this.client.call('artifact_put', {
      [nameKey]: name,
      [contentKey]: content,
      conversation_id: this.traceConversationId,
      datapack_id: this.id,
    });
    const local = await sha256Hex(content);
    const remote = data?.content_hash || null;
    if (remote && remote !== local) throw new Error(`artifact_put hash mismatch for ${name}: local ${local} remote ${remote}`);
    this._log('artifact_put', { name }, data);
    return { id: data?.id || data?.artifact_id || null, content_hash: remote, verified: remote === local };
  }

  async getArtifact(id) {
    return this.client.call('artifact_get', { artifact_id: id, conversation_id: this.traceConversationId, datapack_id: this.id });
  }
}

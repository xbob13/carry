// LocalDatapack: an in-memory mirror of the Meko primitives CARRY uses.
//
// It exists so the demo, the replay tests and the GitHub Pages site run with
// no account and no network. Every method maps one-to-one onto a Meko MCP
// tool (named in the comment), and MekoDatapack (./meko.js) implements the
// same interface against the real service. Swap one for the other with
// CARRY_MEMORY=meko.

import { sha256Hex } from './hash.js';

let SEQ = 0;
const newId = (prefix) => `${prefix}_${(++SEQ).toString(36).padStart(5, '0')}`;

const tokenize = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

function score(query, text) {
  const q = new Set(tokenize(query));
  if (!q.size) return 0;
  const t = tokenize(text);
  let hits = 0;
  for (const w of t) if (q.has(w)) hits++;
  return hits / Math.sqrt(t.length + 1);
}

export class LocalDatapack {
  /** @param {{id?: string, name: string, kind: 'core'|'sensitive'|'shared'}} opts */
  constructor({ id, name, kind }) {
    this.id = id || newId('dp');
    this.name = name;
    this.kind = kind;
    this.backend = 'local';
    this.memories = [];
    this.knowledge = [];
    this.conversations = new Map();
    this.artifacts = new Map();
    this.calls = []; // every primitive call, for the token/trace accounting
  }

  _log(tool, args, result) {
    this.calls.push({ tool, datapack: this.name, args, at: Date.now(), resultCount: Array.isArray(result) ? result.length : 1 });
  }

  // memory_add
  async addMemory({ agentId, conversationId, text, metadata = {} }) {
    const row = { id: newId('mem'), datapack_id: this.id, agent_id: agentId, conversation_id: conversationId, text, metadata, created_at: metadata.recorded_at || new Date().toISOString(), promoted: false };
    this.memories.push(row);
    this._log('memory_add', { agentId, text: text.slice(0, 80) }, row);
    return { id: row.id };
  }

  // memory_search
  async searchMemory({ query, limit = 10, where }) {
    const pool = this.memories.filter((m) => !m.promoted && (!where || where(m.metadata, m)));
    const ranked = pool
      .map((m) => ({ ...m, score: query ? score(query, `${m.text} ${JSON.stringify(m.metadata)}`) : 1 }))
      .filter((m) => !query || m.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    this._log('memory_search', { query }, ranked);
    return ranked;
  }

  // memory_get_all (paged in Meko; one page here)
  async getAllMemories({ where } = {}) {
    const rows = this.memories.filter((m) => !where || where(m.metadata, m));
    this._log('memory_get_all', {}, rows);
    return rows;
  }

  // memory_get_by_id
  async getMemory(id) {
    const row = this.memories.find((m) => m.id === id) || this.knowledge.find((k) => k.id === id) || null;
    this._log('memory_get_by_id', { id }, row);
    return row;
  }

  // memory_promote: one-way move from working memory into the datapack's
  // shared knowledge. CARRY uses it when a pharmacist or clinician verifies a fact.
  async promote(ids, { by, reason }) {
    const moved = [];
    for (const id of ids) {
      const i = this.memories.findIndex((m) => m.id === id);
      if (i === -1) continue;
      const [row] = this.memories.splice(i, 1);
      const k = { ...row, promoted: true, promoted_by: by, promoted_reason: reason, metadata: { ...row.metadata, verified: true, verified_by: by } };
      this.knowledge.push(k);
      moved.push(k);
    }
    this._log('memory_promote', { ids, by }, moved);
    return moved;
  }

  // knowledgebase_search
  async searchKnowledge({ query, limit = 10, where }) {
    const ranked = this.knowledge
      .filter((k) => !where || where(k.metadata, k))
      .map((k) => ({ ...k, score: query ? score(query, `${k.text} ${JSON.stringify(k.metadata)}`) : 1 }))
      .filter((k) => !query || k.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    this._log('knowledgebase_search', { query }, ranked);
    return ranked;
  }

  // knowledgebase_upload_document (structured rows instead of a file here)
  async addKnowledge({ text, metadata = {} }) {
    const row = { id: newId('kb'), datapack_id: this.id, text, metadata, promoted: false, created_at: new Date().toISOString() };
    this.knowledge.push(row);
    this._log('knowledgebase_upload_document', { text: text.slice(0, 80) }, row);
    return { id: row.id };
  }

  // context_search: memory + knowledge in one call
  async contextSearch({ query, limit = 10, where }) {
    const [memory, knowledge_base] = await Promise.all([
      this.searchMemory({ query, limit, where }),
      this.searchKnowledge({ query, limit, where }),
    ]);
    return { memory, knowledge_base };
  }

  // conversation_create
  async createConversation({ agentId, title }) {
    const id = newId('conv');
    this.conversations.set(id, { id, agent_id: agentId, title, messages: [] });
    this._log('conversation_create', { agentId, title }, { id });
    return { id };
  }

  // conversation_add_message (verbatim capture)
  async addMessage(conversationId, { agentId, input, output = '', metadata = {} }) {
    const c = this.conversations.get(conversationId);
    if (!c) throw new Error(`conversation ${conversationId} not found`);
    const msg = { id: newId('msg'), agent_id: agentId, input, output, metadata, at: metadata.at || new Date().toISOString() };
    c.messages.push(msg);
    this._log('conversation_add_message', { conversationId }, msg);
    return msg;
  }

  async getConversation(conversationId) {
    return this.conversations.get(conversationId) || null;
  }

  // artifact_put: exact bytes with a content hash the caller verifies
  async putArtifact({ name, content }) {
    const content_hash = await sha256Hex(content);
    const id = newId('art');
    this.artifacts.set(id, { id, name, content, content_hash });
    this._log('artifact_put', { name }, { id });
    return { id, content_hash };
  }

  // artifact_get
  async getArtifact(id) {
    return this.artifacts.get(id) || null;
  }
}

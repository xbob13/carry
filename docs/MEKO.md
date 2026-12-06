# How CARRY uses Meko

Meko is CARRY's only memory. Every fact, every verbatim statement, every verification and every agent trace goes through Meko primitives. This document maps each one and explains the design choices.

## Where the tool contract comes from

CARRY's Meko adapter (`core/memory/meko.js`) is built from Meko's own published client code, not guesses:

- **Endpoint and transport:** `https://mcp.mekodata.ai/mcp`, MCP over Streamable HTTP, `Authorization: Bearer <key>`, `Accept: application/json, text/event-stream`, `Mcp-Session-Id` carried across calls. A `User-Agent` header is always sent, because Cloud Meko's firewall rejects requests without one.
- **Tool names and argument shapes:** from `@yugabytedb/meko-mcp` (the official installer, v2.6.1): its `meko-mcp-tools` agent skill and its migration client (`memory_add` with `text`/`metadata`, `conversation_create` with `scope`/`agent_id`/`title`, `conversation_add_message` with `input`/`output`/`seed`, `datapack_search`, `memory_get_all` paging with `page`/`page_size`/`total_pages`, `memory_promote` with `memory_ids`).
- **Where a shape is not pinned down** (artifacts), the adapter reads each tool's `inputSchema` from `tools/list` at connect time and picks the matching property name.

`npm run meko:check` proves the wiring end to end before a live run: tool list, datapack lookup, and a canary fact written with metadata and read back by id.

## Datapacks are the access boundary

Meko's guidance says two things CARRY takes literally:

1. `agent_id` attributes a write; **it is not an access boundary**.
2. Content that must not be co-discovered belongs in a **separate datapack**.

So each patient context has three datapacks:

| Datapack | Holds | Who can read |
|---|---|---|
| `carry-<patient>-core` | allergies, medicines, statements, results, vitals, consent, decisions | through the Gatekeeper, by role, consent and grant |
| `carry-<patient>-sensitive` | behavioral-health notes | nobody by default; a clinician can break glass with a stated reason, logged |
| `carry-shared-knowledge` | drug classes, brand names, origins, interactions, verified learnings | every clinical agent: collective memory |

Agents never receive a datapack handle. The **Gatekeeper** (`core/gatekeeper.js`) is the only component that holds them. It applies:

- **role policy:** e.g. billing gets encounter records only, no matter what it asks for;
- **the patient's own consent**, captured verbatim by the Listener: *"Carmen puede saber de mis medicinas, mis alergias, mis citas y si estoy en el hospital. Lo de la consejería no."*;
- **time-limited grants:** EMS activation opens the ER's access until 24 hours after discharge, then it expires;
- **break-glass** for the sensitive datapack, which requires a reason and is logged.

Every decision (granted, narrowed, denied, revoked, promoted) is written to the access log and the trace.

## Primitive by primitive

| Meko tool | CARRY use | Code |
|---|---|---|
| `memory_add` | Every fact, written as readable text (for meaning-based recall) plus structured metadata: type, source facility, date, verification level, verbatim words. | `Gatekeeper.write` |
| `conversation_create`, `conversation_add_message` | The Listener keeps each utterance verbatim with speaker and language. Each agent run has its own conversation, whose id is Meko's trace id, so the chain appears in Meko's Observe view. | `Listener.hear`, `scripts/live-meko.mjs` |
| `memory_get_all` (paged, plus `promoted=true`) | The Gatekeeper's read path; it filters by patient, type, consent and grant before returning rows. | `Gatekeeper.read` |
| `memory_search`, `context_search` | Meaning-based recall; `context_search` also returns Meko's `token_savings`, recorded in the live run. | `MekoDatapack` |
| `knowledgebase_search` | The Sentinel resolves every drug name through the shared datapack ("Zosyn" → piperacillin-tazobactam → penicillin). | `Sentinel.check` |
| `memory_promote` | A pharmacist verifies a fact. It moves into the datapack's shared knowledge as confirmed, and every later agent reads it as verified. Shared drug knowledge is seeded the same way (add, then promote). | `Reviewer.verify`, `seedSharedKnowledge` |
| `memory_get_by_id`, `memory_delete_by_id` | Canary round trip in `meko:check`. | `scripts/meko-check.mjs` |
| `artifact_put` / `artifact_get` | Exact, hash-verified storage when a byte-exact record is needed (SHA-256 compared with Meko's `content_hash`). | `MekoDatapack.putArtifact` |

## Why structured metadata and Meko's extractor both matter

Meko runs a language-model extractor on `memory_add`. That is good for recall, but a medication-safety check must not depend on a paraphrase. CARRY therefore stores the clinically exact structure in metadata, which the deterministic checks read, and lets Meko's semantic layer handle discovery and recall. `meko:check` confirms the metadata round trip; if a deployment ever dropped metadata, the adapter's artifact path keeps an exact, hash-verified ledger.

## Offline mirror

`core/memory/local.js` implements the same interface with the same semantics (per-datapack memories, knowledge, conversations, promotion, artifacts with SHA-256), so the demo site and the test suite run without an account. Swapping backends changes no agent code: `runStory(STORY, { datapacks })` takes either.

## Tokens

Without a memory layer, each agent call would carry the whole record. With CARRY's scoped retrieval, each agent gets only what the Gatekeeper allows and the check needs. Across the Rosa story that is about **19.7× fewer tokens** (estimate; see [TOKENS.md](TOKENS.md)) with identical warnings. The live Meko run also records Meko's own `token_savings` from `context_search`.

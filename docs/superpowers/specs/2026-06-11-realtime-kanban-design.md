# Realtime Collaborative Kanban Board — Design Spec

**Date:** 2026-06-11
**Status:** Approved (design phase)
**Product name:** Coboard
**Repo folder:** `realtime-board/`

## 1. Summary

A realtime, offline-first collaborative **kanban board**. Anyone with a room URL can
join and edit instantly — no login. Multiple people edit the same board
simultaneously with conflict-free merging (CRDT), live presence (avatars + cursors),
and durable server-side persistence so a board survives reconnects and server
restarts.

This is portfolio project #1. Its job is to be **public proof of senior frontend +
realtime systems work**: complex shared state, conflict resolution, optimistic UI,
WebSockets, accessibility, and an end-to-end test that proves real multiplayer.

## 2. Goals & non-goals

### Goals

- Conflict-free concurrent editing of a kanban board (columns + cards) via Yjs CRDT.
- Anonymous, shareable rooms: the URL **is** the board. Zero-friction demo.
- Offline-first: edit while disconnected, merge automatically on reconnect.
- Live presence: who's here (avatars), live cursors, "X is editing this card".
- Durable persistence: board state outlives server restarts.
- Accessible: full keyboard operation including card drag-and-drop.
- Production discipline: strict typing end-to-end, unit + E2E tests in CI, Docker
  Compose from a fresh clone, secrets scan, polished README with a capture/demo.

### Non-goals (YAGNI)

- User accounts / authentication (anonymous rooms only — identity boundary is left
  clean so auth _could_ be added later, but it is not built).
- Retro-board mode, voting, timers (kanban only).
- Multiple boards per user, dashboards, search.
- Mobile-native apps (responsive web is enough).
- Horizontal scaling of the sync server / multi-node room routing (single node with
  durable persistence is the documented scope; the persistence port keeps the door
  open).

## 3. Architecture

Clean architecture: dependencies point **inward** toward a framework-agnostic domain.
Yjs and React each live behind a boundary and never leak into the core.

```
realtime-board/                      (pnpm monorepo)
├── apps/
│   ├── web/      Next.js App Router UI  (React, dnd-kit, presence, cursors)
│   └── sync/     Node WebSocket server  (y-protocols sync + awareness, persistence)
├── packages/
│   ├── domain/      PURE core: Board/Column/Card model, operations, ordering, BoardStore port
│   ├── board-store/ Yjs adapter: YjsBoardStore implements the domain's BoardStore port
│   └── protocol/    Shared cross-package types (awareness/presence shape, room ids, colors)
└── infra: docker-compose.yml, Dockerfiles, CI workflow
```

### Layers

**1. Domain (`packages/domain`)** — pure TypeScript, no Yjs, no React, no I/O.

- Entities: `Card { id, text, columnId, order, createdAt }`,
  `Column { id, title, order }`, `Board { columns: Column[], cards: Card[] }` (read
  model assembled for the UI).
- Operations are pure functions describing _intent_, not mutation of Yjs:
  `addColumn`, `renameColumn`, `removeColumn`, `reorderColumn`,
  `addCard`, `editCard`, `removeCard`, `moveCard(cardId, toColumnId, beforeId?, afterId?)`.
- **Ordering: fractional indexing.** Each card/column carries a string `order` key.
  Insert/move computes a key _between_ two neighbors. This avoids the duplicate/loss
  anomalies of moving items within an ordered CRDT list, and is the well-known robust
  pattern for Yjs kanban ordering. Implemented with the `fractional-indexing` library
  (battle-tested) wrapped behind a tiny domain helper so the dependency is swappable.
- Invariants (e.g. a card always references an existing column) are enforced/validated
  here and unit-tested in isolation.
- **`BoardStore` port (interface)** also lives here — pure: the domain operations above
  plus `getSnapshot(): Board` and `subscribe(listener): () => void`. The domain owns the
  contract; infrastructure implements it.

**2. CRDT adapter (`packages/board-store`)** — depends on `domain` + Yjs.

- `YjsBoardStore implements BoardStore` (the port from `domain`): backed by a `Y.Doc`.
  Storage shape:
  - `cards: Y.Map<cardId, Y.Map<{ text, columnId, order, createdAt }>>`
  - `columns: Y.Map<columnId, Y.Map<{ title, order }>>`
    Deep observation rebuilds an immutable `Board` snapshot for `useSyncExternalStore`.
    **This is the only module that imports Yjs.**
- Because Yjs runs in Node, the store and convergence are fully unit-testable
  (two `Y.Doc`s + apply updates both ways → assert identical snapshots).

**3. UI (`apps/web`)** — Next.js App Router, strict TS.

- Routes:
  - `/` — create-or-join: generates a room id, links to `/b/[roomId]`.
  - `/b/[roomId]` — the board (client component tree).
- Realtime wiring (`useBoardConnection(roomId)`): builds the `Y.Doc`, attaches
  `y-websocket` (sync) + `y-indexeddb` (offline persistence) + `awareness` (presence),
  returns a `YjsBoardStore` and a connection status. `useBoard()` reads snapshots via
  `useSyncExternalStore`.
- Components: `Board`, `Column`, `Card`, `AddCardForm`, `AddColumnForm`,
  `PresenceBar` (avatars), `LiveCursors` (awareness cursor overlay),
  `ConnectionStatus` (online/offline/syncing).
- **Drag-and-drop: `@dnd-kit`** — accessible by design, supports keyboard dragging and
  screen-reader announcements. This is how the a11y bar item is met for the hardest
  interaction.
- Optimistic by construction: edits mutate the local Y.Doc immediately; the provider
  syncs in the background.

**4. Sync server (`apps/sync`)** — Node, strict TS, `ws` + `y-protocols`.

- A typed WebSocket handler implementing the Yjs **sync** protocol + **awareness**
  (presence) relay. `roomId` (from the WS URL path) selects/creates a `Room`.
- `DocPersistence` port: `load(room): Promise<Uint8Array | null>` /
  `bindRoom(room, doc): void` (persist updates). Implementation: **LevelDB** via
  `y-leveldb`, stored on a Docker volume. Durable, swappable, and needs **no separate
  database container** — keeps `docker compose up` minimal.
- Health endpoint (`GET /healthz`) for Docker/CI readiness.

**5. Shared protocol (`packages/protocol`)**

- Presence/awareness payload type `{ clientId, name, color, cursor?, editingCardId? }`.
- Room id generation + validation (URL-safe, collision-resistant), color palette.

## 4. Data flow

1. User opens `/b/abc123`. Client builds `Y.Doc`, loads any local state from
   IndexedDB, connects WebSocket to `sync` server for room `abc123`.
2. Server loads room doc from LevelDB (if present), runs the sync handshake → client
   converges to latest.
3. User adds/moves a card → domain op mutates the local `Y.Doc` → UI re-renders
   optimistically → provider broadcasts the update → server relays to peers and
   persists to LevelDB.
4. Awareness publishes the user's presence (name, color, cursor, editing target);
   peers render avatars + cursors.
5. Network drops → edits keep applying locally (and persist to IndexedDB). On
   reconnect, Yjs exchanges missing updates → conflict-free merge, no lost edits.

## 5. Error handling & edge cases

- **Connection loss:** `ConnectionStatus` reflects offline/syncing/online; auto-reconnect
  with backoff (provider default). Local edits never block.
- **Concurrent move of the same card:** fractional indexing + last-writer-wins on
  `columnId`/`order` field → deterministic convergence, no duplication.
- **Empty / malformed room id:** validated; bad ids 404 / redirect to create.
- **Persistence failure:** server logs and keeps serving in-memory; document explicit
  durability guarantees and the failure mode in the README.
- **Large boards:** snapshots are reassembled per transaction (O(n log n) full
  rebuild, exactly once per transaction). _Amended from the original "incremental
  rebuild" intent: measured comfortably fast at realistic board sizes, so the
  simpler implementation wins until profiling says otherwise._

## 6. Testing strategy

- **Unit (Vitest):** domain operations (pure); fractional-indexing helper;
  `YjsBoardStore` operations; **CRDT convergence tests** — two docs apply concurrent
  ops in different orders, assert identical final snapshots (headline correctness
  proof).
- **Component (Vitest + Testing Library):** `Card`/`Column` render & edit, add forms,
  `ConnectionStatus` states.
- **E2E (Playwright):** (a) two browser contexts join the same room → edit in one,
  assert it appears in the other (real multiplayer); (b) offline → edit → online →
  assert merge; (c) keyboard-only card move (a11y).
- **CI (GitHub Actions):** typecheck + lint + unit + Playwright on push/PR; status
  badge in README.

## 7. Tooling & conventions

- **pnpm workspaces** monorepo; **TypeScript strict** everywhere (`strict`,
  `noUncheckedIndexedAccess`, etc.).
- ESLint + Prettier; shared `tsconfig.base.json`.
- Vitest (unit/component), Playwright (E2E).
- Dockerfiles for `web` and `sync`; `docker-compose.yml` brings up both + a LevelDB
  volume; works from a fresh clone.
- Commits authored as `Leonidas Augusto Amaro <augustoamaro@proton.me>`; English only;
  no AI attribution. Secrets scan before first push.

## 8. Milestones (build order)

1. Monorepo scaffold + tooling (pnpm, TS strict, lint, Vitest, CI skeleton).
2. `packages/domain`: model + operations + fractional indexing — TDD, pure unit tests.
3. CRDT adapter `YjsBoardStore` + convergence tests.
4. `apps/sync`: WebSocket server + awareness + LevelDB persistence + `/healthz`.
5. `apps/web`: board UI, realtime wiring, presence, cursors, offline (frontend-design
   pass for polish).
6. Drag-and-drop with dnd-kit (mouse + keyboard a11y).
7. Playwright E2E (multiplayer, offline merge, keyboard move).
8. Docker Compose + CI green + README (architecture, decisions, demo capture) +
   secrets scan → public & pinned.

## 9. Key decisions (rationale)

- **Yjs over Automerge:** mature provider ecosystem (websocket, indexeddb, awareness),
  better browser performance, idiomatic for this UI.
- **Fractional indexing over Y.Array moves:** robust under concurrent moves; no
  duplicate/lost cards.
- **LevelDB over Postgres for project #1:** durable + zero extra container; persistence
  port keeps Postgres a drop-in later. (Postgres depth is covered by projects #2/#4.)
- **Anonymous rooms over auth:** zero-friction live demo; auth is out of scope but the
  identity boundary stays clean.
- **dnd-kit over react-beautiful-dnd:** maintained, accessible, keyboard support — the
  a11y bar item.

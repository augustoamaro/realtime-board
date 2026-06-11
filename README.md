# Coboard

**Realtime, offline-first collaborative kanban — share a link, edit together, no sign-up.**

[![CI](https://github.com/augustoamaro/realtime-board/actions/workflows/ci.yml/badge.svg)](https://github.com/augustoamaro/realtime-board/actions/workflows/ci.yml)
&nbsp;![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
&nbsp;![CRDT](https://img.shields.io/badge/CRDT-Yjs-1b35b8)

Open a board, send the URL to anyone, and edit the same kanban together in real
time. Changes merge without conflicts (CRDT), survive going offline, and persist
across server restarts. Live presence shows who else is here, where their cursor
is, and which card they're editing.

![Coboard board](docs/media/board.png)

---

## Highlights

- **Conflict-free collaboration** — concurrent edits merge deterministically via
  [Yjs](https://github.com/yjs/yjs). Proven by convergence tests, not hope.
- **Offline-first** — keep editing with no connection; changes persist to IndexedDB
  and merge on reconnect.
- **Live presence** — avatars, smooth remote cursors, and "X is editing" rings.
- **Durable** — each room is persisted server-side (LevelDB); boards outlive restarts.
- **Accessible** — keyboard-operable throughout, including card drag and column
  reordering; audited with axe in CI.
- **Anonymous** — the URL _is_ the board. No accounts, zero friction.

## Architecture

The codebase follows clean architecture: dependencies point inward toward a pure
domain, and each framework (Yjs, React, the WebSocket server) lives behind a
boundary it never leaks past.

```
realtime-board/                      pnpm monorepo · strict TypeScript
├── packages/
│   ├── domain/        Pure core — model, fractional ordering, the BoardStore
│   │                  port, an in-memory reference store, and a shared
│   │                  behavioural contract suite. No Yjs, no React, no I/O.
│   ├── board-store/   The Yjs CRDT adapter — the only place Yjs is used as
│   │                  the board's data model. Passes the same contract as the
│   │                  in-memory store, plus dedicated convergence tests.
│   └── protocol/      Room ids, presence/awareness types, colour palette.
├── apps/
│   ├── sync/          Node WebSocket server: Yjs sync + awareness relay, with a
│   │                  swappable persistence port (LevelDB implementation).
│   └── web/           Next.js (App Router) UI: board, presence, cursors,
│                      accessible drag-and-drop.
└── docker-compose.yml · .github/workflows/ci.yml
```

A few decisions worth calling out:

- **One contract, two stores.** The domain defines a `BoardStore` interface and a
  pure `InMemoryBoardStore`. The CRDT-backed `YjsBoardStore` implements the same
  interface and is verified against the _same_ test suite — so "the CRDT behaves
  like the model" is a checked invariant, and the UI never depends on Yjs.
- **Fractional indexing for order.** Cards and columns carry a sortable string key,
  and moves generate a key _between_ neighbours. This sidesteps the duplicate/lost
  item anomalies of moving elements inside a CRDT list. Convergence tests cover
  concurrent inserts and concurrent moves of the same card.
- **A persistence port.** The sync server depends on a `DocPersistence` interface;
  LevelDB is the injected implementation (no separate database container). Swapping
  in Postgres later is a new adapter, not a rewrite.
- **Yjs stays behind boundaries.** The domain and every React component see only
  the `BoardStore` port; transport wiring (`apps/web/lib/connection.ts`) and the
  sync server are the infrastructure edges that touch Yjs directly, and the UI
  consumes presence through a validated, protocol-owned schema.
- **Columns reorder via buttons, not drag.** Cards get full dnd-kit drag (mouse
  and keyboard); for the rarer column move, explicit ◀/▶ buttons are simpler and
  natively accessible — an a11y-first trade-off rather than nested sortables.

The full design rationale lives in
[`docs/superpowers/specs/2026-06-11-realtime-kanban-design.md`](docs/superpowers/specs/2026-06-11-realtime-kanban-design.md).

## Tech stack

| Area        | Choice                                                                        |
| ----------- | ----------------------------------------------------------------------------- |
| Language    | TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| CRDT        | Yjs · y-websocket · y-indexeddb · y-protocols                                 |
| Frontend    | Next.js (App Router) · React 19 · @dnd-kit                                    |
| Sync server | Node · `ws` · y-leveldb                                                       |
| Tests       | Vitest (unit + integration) · Playwright (E2E) · axe (a11y)                   |
| Tooling     | pnpm workspaces · ESLint · Prettier · Docker · GitHub Actions                 |

## Run it

### Docker (one command)

```bash
docker compose up --build
# → web:  http://localhost:3000
# → sync: ws://localhost:1234  (health: http://localhost:1234/healthz)
```

Open the web app, click **Create a board**, and share the URL. Open it in a second
browser (or send it to a colleague) to see realtime sync.

### Local development

```bash
pnpm install

# terminal 1 — sync server on ws://localhost:1234
pnpm --filter @board/sync dev

# terminal 2 — web app on http://localhost:3000
pnpm --filter @board/web dev
```

Configuration is via environment variables — see [`.env.example`](.env.example).

## Tests

```bash
pnpm typecheck                       # strict types across every package
pnpm lint                            # ESLint (incl. React hooks rules)
pnpm test                            # Vitest: domain, CRDT convergence, sync server
pnpm --filter @board/web test:e2e    # Playwright: multiplayer, offline merge, a11y
```

What the tests prove:

- **Domain & CRDT** — the contract suite runs against both stores; convergence
  tests assert two peers reach an identical board after concurrent edits.
- **Sync server** — two clients in a room exchange updates; rooms stay isolated;
  documents reload from LevelDB after a restart.
- **End-to-end** — two browser contexts collaborate live; an offline edit merges
  once the connection returns; the board has no serious axe violations; and both
  card drag and column reorder work with the keyboard alone.

## Accessibility

Cards expose a focusable drag handle (dnd-kit's keyboard sensor: pick up, arrow,
drop) and columns reorder via keyboard-operable controls. Inline editing, deletion,
and creation are all keyboard-reachable, status changes are announced via
`aria-live`, and a populated board passes an axe scan in CI.

## Limitations & threat model

Deliberate scope decisions, documented so they read as judgment rather than
oversight:

- **Anonymous, unauthenticated rooms.** Anyone with the URL can read and write.
  Room ids carry ~52 bits of entropy (unguessable in practice), but the URL _is_
  the credential — auth is an explicit non-goal for this project.
- **Durability guarantees.** Every update is streamed to LevelDB as it arrives.
  If a write fails (disk full, IO error), the server logs and keeps serving the
  room from memory — availability is chosen over durability for a collaborative
  board; the room re-persists on the next successful write.
- **Single sync node.** Rooms live on one server (and are evicted from memory
  when empty). Multi-node routing would slot in behind the same persistence
  port, but is out of scope.
- **Unbounded document growth.** Yjs documents retain history; very long-lived,
  high-churn boards grow. Compaction/snapshotting is a known follow-up.
- **Full snapshot rebuild per change.** The UI read model is reassembled
  (O(n log n)) on each transaction rather than patched incrementally — measured
  comfortably fast at realistic board sizes, and exactly once per transaction.
- **Relayed presence is validated, not authenticated.** The server relays
  awareness payloads verbatim (capped at 1 MiB per frame); clients validate
  every remote payload through the protocol schema before rendering.

## License

MIT — see [LICENSE](LICENSE).

# AGENTS.md — Coboard

Project-specific notes for AI coding agents. Workspace-level rules live in
`../AGENTS.md`.

## What this is

A realtime, offline-first collaborative kanban board (Yjs CRDT). pnpm monorepo,
strict TypeScript, clean architecture. See `README.md` for the overview and
`docs/superpowers/specs/2026-06-11-realtime-kanban-design.md` for the design.

## Layout

- `packages/domain` — pure core: model, fractional ordering, `BoardStore` port,
  `InMemoryBoardStore`, and the shared `boardStoreContract` suite. **No Yjs/React/IO.**
- `packages/board-store` — `YjsBoardStore`, the only place Yjs is used as the
  board's data model (transport wiring in `apps/web/lib/connection.ts` and the
  sync server are the infrastructure edges that also touch Yjs).
- `packages/protocol` — room ids, presence types, colour palette.
- `apps/sync` — Node WebSocket sync + awareness server; `DocPersistence` port with a
  LevelDB implementation.
- `apps/web` — Next.js App Router UI.

## Commands

```bash
pnpm install
pnpm typecheck                       # tsc --noEmit across all packages
pnpm lint                            # ESLint (flat config, + react-hooks for web)
pnpm test                            # Vitest (unit + integration)
pnpm build                           # build every package (tsup for sync, next build for web)

pnpm --filter @board/sync dev        # sync server, ws://localhost:1234
pnpm --filter @board/web dev         # web app, http://localhost:3000
pnpm --filter @board/web test:e2e    # Playwright (requires `pnpm build` first for next start)
```

## Conventions

- Keep Yjs inside `packages/board-store`; keep the domain pure.
- New `BoardStore` behaviour goes in `boardStoreContract` so both stores are held to it.
- Card/column ordering uses fractional indexing (`packages/domain/src/ordering.ts`);
  don't reorder by array index.
- Strict TS everywhere; prefer `import type` for type-only imports (lint enforces it).
- Commits: English, authored as `Leonidas Augusto Amaro <augustoamaro@proton.me>`,
  no AI attribution.

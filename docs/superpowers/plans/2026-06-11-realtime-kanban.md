# Realtime Collaborative Kanban Board — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a realtime, offline-first, anonymous-room collaborative kanban board (Yjs CRDT) with durable persistence, live presence, accessible drag-and-drop, and full test/CI/Docker discipline.

**Architecture:** Clean architecture, dependencies pointing inward. A pure `domain` package owns the model, ordering, the `BoardStore` port, an in-memory reference store, and a reusable contract test suite. A `board-store` package implements the port over Yjs (the only place Yjs is imported). A `sync` Node server relays Yjs sync+awareness and persists to LevelDB. A Next.js `web` app binds the store to React via `useSyncExternalStore`.

**Tech Stack:** pnpm workspaces · TypeScript (strict) · Yjs / y-websocket / y-indexeddb / y-protocols / y-leveldb · Next.js (App Router) · @dnd-kit · Vitest · Playwright · Docker Compose · GitHub Actions.

---

## File Structure (decomposition locked)

```
realtime-board/
├── package.json                      # root, pnpm workspaces, shared scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json                # strict compiler options, shared
├── .eslintrc.cjs / eslint.config.mjs
├── .prettierrc.json
├── vitest.workspace.ts               # runs every package's vitest config
├── docker-compose.yml
├── .github/workflows/ci.yml
├── packages/
│   ├── protocol/
│   │   └── src/{index.ts, room.ts, colors.ts, presence.ts} (+ *.test.ts)
│   ├── domain/
│   │   └── src/{index.ts, types.ts, ordering.ts, board-store.ts,
│   │             in-memory-board-store.ts, board-store-contract.ts} (+ *.test.ts)
│   └── board-store/
│       └── src/{index.ts, yjs-board-store.ts, yjs-keys.ts} (+ *.test.ts)
├── apps/
│   ├── sync/
│   │   └── src/{index.ts, server.ts, room.ts, persistence/{port.ts, leveldb.ts}} (+ *.test.ts)
│   └── web/
│       ├── app/{layout.tsx, page.tsx, b/[roomId]/page.tsx, globals.css}
│       ├── components/{Board,Column,Card,AddCardForm,AddColumnForm,
│       │               PresenceBar,LiveCursors,ConnectionStatus}.tsx
│       ├── lib/{connection.ts, use-board.ts, identity.ts}
│       └── e2e/{multiplayer.spec.ts, offline.spec.ts, a11y-keyboard.spec.ts}
```

Each file has one responsibility; files that change together live together.

---

## Task 0: Monorepo scaffold & tooling

**Files:**

- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.prettierrc.json`, `eslint.config.mjs`, `vitest.workspace.ts`, `.nvmrc`

- [ ] **Step 1: Root `package.json`**

```json
{
  "name": "realtime-board",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20" },
  "scripts": {
    "build": "pnpm -r build",
    "typecheck": "pnpm -r typecheck",
    "lint": "eslint .",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "vitest": "^2.1.0",
    "eslint": "^9.12.0",
    "typescript-eslint": "^8.8.0",
    "prettier": "^3.3.0",
    "@types/node": "^22.0.0"
  }
}
```

- [ ] **Step 2: `pnpm-workspace.yaml`**

```yaml
packages:
  - "packages/*"
  - "apps/*"
```

- [ ] **Step 3: `tsconfig.base.json` (strict)**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "exactOptionalPropertyTypes": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "declaration": true,
    "composite": false,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

- [ ] **Step 4: `.prettierrc.json`, `eslint.config.mjs` (flat config, ts-eslint recommended), `.nvmrc` (`20`), `vitest.workspace.ts`**

```ts
// vitest.workspace.ts
export default ["packages/*", "apps/sync"];
```

- [ ] **Step 5: Install & verify**

Run: `pnpm install`
Expected: lockfile created, no errors.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: scaffold pnpm monorepo with strict TS, eslint, prettier, vitest"
```

---

## Task 1: `packages/protocol`

**Responsibility:** URL-safe room ids, the awareness/presence payload type, and the user color palette. Pure, dependency-free.

**Files:**

- Create: `packages/protocol/package.json`, `packages/protocol/tsconfig.json`, `packages/protocol/src/{index,room,colors,presence}.ts`
- Test: `packages/protocol/src/room.test.ts`, `colors.test.ts`

- [ ] **Step 1: Package manifest & tsconfig**

`packages/protocol/package.json`:

```json
{
  "name": "@board/protocol",
  "version": "0.0.0",
  "type": "module",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "scripts": { "typecheck": "tsc --noEmit", "build": "tsc -p tsconfig.json" },
  "devDependencies": { "typescript": "^5.6.0" }
}
```

`packages/protocol/tsconfig.json`:

```json
{ "extends": "../../tsconfig.base.json", "include": ["src"] }
```

- [ ] **Step 2: Failing test for room ids** — `src/room.test.ts`

```ts
import { describe, it, expect } from "vitest";
import { createRoomId, isValidRoomId } from "./room";

describe("room id", () => {
  it("creates ids that are valid and url-safe", () => {
    for (let i = 0; i < 50; i++) {
      const id = createRoomId();
      expect(id).toMatch(/^[0-9a-z]{10}$/);
      expect(isValidRoomId(id)).toBe(true);
    }
  });
  it("rejects empty, too long, or non-url-safe ids", () => {
    expect(isValidRoomId("")).toBe(false);
    expect(isValidRoomId("UPPER")).toBe(false);
    expect(isValidRoomId("has space")).toBe(false);
    expect(isValidRoomId("a".repeat(65))).toBe(false);
    expect(isValidRoomId("ok-room_1")).toBe(true);
  });
});
```

- [ ] **Step 3: Run — expect FAIL** — `pnpm vitest run packages/protocol/src/room.test.ts` → module not found.

- [ ] **Step 4: Implement `src/room.ts`**

```ts
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const ID_LENGTH = 10;
const VALID = /^[0-9a-z_-]{1,64}$/;

export function createRoomId(): string {
  const bytes = new Uint8Array(ID_LENGTH);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

export function isValidRoomId(id: string): boolean {
  return VALID.test(id);
}
```

- [ ] **Step 5: Colors test + impl** — `src/colors.ts` exports `USER_COLORS: readonly string[]` (8 accessible hues) and `pickColor(seed: string): string` (stable hash → palette index). Test stability (same seed → same color) and membership in palette.

```ts
// src/colors.ts
export const USER_COLORS = [
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
] as const;

export function pickColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return USER_COLORS[Math.abs(h) % USER_COLORS.length] as string;
}
```

- [ ] **Step 6: `src/presence.ts` + `src/index.ts`**

```ts
// src/presence.ts
export interface Presence {
  clientId: number;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
  editingCardId?: string;
}
```

```ts
// src/index.ts
export * from "./room";
export * from "./colors";
export * from "./presence";
```

- [ ] **Step 7: Run all protocol tests — expect PASS.** Commit: `feat(protocol): room ids, color palette, presence type`.

---

## Task 2: `packages/domain` — types, ordering, port

**Responsibility:** Pure model, fractional ordering helper, and the `BoardStore` port.

**Files:**

- Create: `packages/domain/package.json`, `tsconfig.json`, `src/{types,ordering,board-store,index}.ts`
- Test: `src/ordering.test.ts`

- [ ] **Step 1: Manifest** — name `@board/domain`, depends on `fractional-indexing` (`^3.2.0`) and `@board/protocol` (`workspace:*`); scripts typecheck/build like protocol.

- [ ] **Step 2: `src/types.ts`**

```ts
export interface Card {
  readonly id: string;
  readonly columnId: string;
  readonly text: string;
  readonly order: string; // fractional index key
  readonly createdAt: number;
}
export interface Column {
  readonly id: string;
  readonly title: string;
  readonly order: string;
}
/** UI read model: columns sorted by order, each with its sorted cards. */
export interface Board {
  readonly columns: ReadonlyArray<Column & { readonly cards: ReadonlyArray<Card> }>;
}
```

- [ ] **Step 3: Failing test `src/ordering.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { orderBetween, firstOrder } from "./ordering";

describe("ordering", () => {
  it("first order is stable and sorts before a later insert", () => {
    const a = firstOrder();
    const b = orderBetween(a, null);
    expect(a < b).toBe(true);
  });
  it("orderBetween produces a key strictly between neighbours", () => {
    const a = firstOrder();
    const c = orderBetween(a, null);
    const b = orderBetween(a, c);
    expect(a < b && b < c).toBe(true);
  });
  it("supports prepend (before first)", () => {
    const a = firstOrder();
    const before = orderBetween(null, a);
    expect(before < a).toBe(true);
  });
});
```

- [ ] **Step 4: Run — expect FAIL.**

- [ ] **Step 5: Implement `src/ordering.ts`** (thin wrapper over `fractional-indexing`, so the dependency is swappable):

```ts
import { generateKeyBetween } from "fractional-indexing";

/** Order key for the first item in an empty list. */
export function firstOrder(): string {
  return generateKeyBetween(null, null);
}

/**
 * A key that sorts strictly between `before` and `after`.
 * Pass null for an open end (prepend / append).
 */
export function orderBetween(before: string | null, after: string | null): string {
  return generateKeyBetween(before, after);
}
```

- [ ] **Step 6: Run — expect PASS.**

- [ ] **Step 7: `src/board-store.ts` — the port**

```ts
import type { Board } from "./types";

export interface AddCardInput {
  columnId: string;
  text: string;
}
export interface MoveCardInput {
  cardId: string;
  toColumnId: string;
  beforeCardId?: string | undefined; // card it should land before (within target column)
  afterCardId?: string | undefined; // card it should land after
}

/** Port: a transport-agnostic kanban board the UI drives and observes. */
export interface BoardStore {
  getSnapshot(): Board;
  subscribe(listener: () => void): () => void;

  addColumn(title: string): string; // returns new column id
  renameColumn(columnId: string, title: string): void;
  removeColumn(columnId: string): void;
  moveColumn(columnId: string, beforeColumnId?: string, afterColumnId?: string): void;

  addCard(input: AddCardInput): string; // returns new card id
  editCard(cardId: string, text: string): void;
  removeCard(cardId: string): void;
  moveCard(input: MoveCardInput): void;
}
```

- [ ] **Step 8: `src/index.ts`** re-exports types, ordering, board-store. Commit: `feat(domain): model, fractional ordering, BoardStore port`.

---

## Task 3: `packages/domain` — in-memory reference store + contract suite

**Responsibility:** A pure `InMemoryBoardStore` implementing the port (reference behaviour + a fast test double), and a reusable `boardStoreContract(makeStore)` Vitest suite that any implementation must satisfy.

**Files:**

- Create: `src/in-memory-board-store.ts`, `src/board-store-contract.ts`
- Test: `src/in-memory-board-store.test.ts`

- [ ] **Step 1: Write the contract suite `src/board-store-contract.ts`** (exported function that registers `describe`/`it` blocks). It must cover: add column returns id and appears in snapshot; cards added land in their column sorted by insertion; rename/remove column; edit/remove card; **moveCard between columns reorders correctly** (before/after semantics); moving within a column; snapshot columns sorted by `order`; `subscribe` fires on mutation and unsubscribes cleanly. Use snapshot helpers, not internal state.

```ts
import { describe, it, expect, vi } from "vitest";
import type { BoardStore } from "./board-store";

export function boardStoreContract(makeStore: () => BoardStore): void {
  const ids = (s: BoardStore, col: string) =>
    s
      .getSnapshot()
      .columns.find((c) => c.id === col)
      ?.cards.map((c) => c.text) ?? [];

  describe("BoardStore contract", () => {
    it("adds columns in order", () => {
      const s = makeStore();
      const a = s.addColumn("To Do");
      const b = s.addColumn("Doing");
      const cols = s.getSnapshot().columns;
      expect(cols.map((c) => c.id)).toEqual([a, b]);
      expect(cols.map((c) => c.title)).toEqual(["To Do", "Doing"]);
    });

    it("adds cards into a column preserving insertion order", () => {
      const s = makeStore();
      const col = s.addColumn("To Do");
      s.addCard({ columnId: col, text: "first" });
      s.addCard({ columnId: col, text: "second" });
      expect(ids(s, col)).toEqual(["first", "second"]);
    });

    it("moves a card to another column, after a given card", () => {
      const s = makeStore();
      const todo = s.addColumn("To Do");
      const doing = s.addColumn("Doing");
      const c1 = s.addCard({ columnId: todo, text: "a" });
      s.addCard({ columnId: doing, text: "x" });
      const after = s.getSnapshot().columns.find((c) => c.id === doing)!.cards[0]!.id;
      s.moveCard({ cardId: c1, toColumnId: doing, afterCardId: after });
      expect(ids(s, todo)).toEqual([]);
      expect(ids(s, doing)).toEqual(["x", "a"]);
    });

    it("notifies subscribers and stops after unsubscribe", () => {
      const s = makeStore();
      const fn = vi.fn();
      const off = s.subscribe(fn);
      s.addColumn("To Do");
      expect(fn).toHaveBeenCalledTimes(1);
      off();
      s.addColumn("Doing");
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });
}
```

- [ ] **Step 2: `src/in-memory-board-store.test.ts`** runs the contract:

```ts
import { boardStoreContract } from "./board-store-contract";
import { InMemoryBoardStore } from "./in-memory-board-store";
boardStoreContract(() => new InMemoryBoardStore());
```

- [ ] **Step 3: Run — expect FAIL (no implementation).**

- [ ] **Step 4: Implement `src/in-memory-board-store.ts`** using plain `Map`s, `orderBetween`/`firstOrder`, `crypto.randomUUID()` for ids, and `assembleBoard` snapshot builder (sort columns/cards by `order`). Notify listeners after each mutation. Keep it pure (no Yjs).

- [ ] **Step 5: Run — expect PASS. Commit:** `feat(domain): in-memory reference store + shared contract suite`.

---

## Task 4: `packages/board-store` — Yjs adapter + convergence

**Responsibility:** `YjsBoardStore` implements the port over a `Y.Doc`. The only Yjs-importing package. Must pass the same contract suite **and** dedicated convergence tests.

**Files:**

- Create: `packages/board-store/package.json`, `tsconfig.json`, `src/{yjs-board-store,yjs-keys,index}.ts`
- Test: `src/yjs-board-store.test.ts`, `src/convergence.test.ts`

- [ ] **Step 1: Manifest** — name `@board/board-store`, deps: `yjs` (`^13.6`), `@board/domain` (`workspace:*`).

- [ ] **Step 2: Contract test against Yjs** — `src/yjs-board-store.test.ts`:

```ts
import * as Y from "yjs";
import { boardStoreContract } from "@board/domain/src/board-store-contract";
import { YjsBoardStore } from "./yjs-board-store";
boardStoreContract(() => new YjsBoardStore(new Y.Doc()));
```

- [ ] **Step 3: Convergence test `src/convergence.test.ts`** — the headline correctness proof:

```ts
import * as Y from "yjs";
import { describe, it, expect } from "vitest";
import { YjsBoardStore } from "./yjs-board-store";

function sync(a: Y.Doc, b: Y.Doc) {
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)));
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b, Y.encodeStateVector(a)));
}

describe("CRDT convergence", () => {
  it("two peers editing concurrently converge to the same board", () => {
    const da = new Y.Doc();
    const db = new Y.Doc();
    const A = new YjsBoardStore(da);
    const col = A.addColumn("To Do");
    sync(da, db);
    const B = new YjsBoardStore(db);

    A.addCard({ columnId: col, text: "from A" }); // concurrent...
    B.addCard({ columnId: col, text: "from B" }); // ...edits
    sync(da, db);

    const snapA = JSON.stringify(A.getSnapshot());
    const snapB = JSON.stringify(B.getSnapshot());
    expect(snapA).toEqual(snapB);
    const texts = A.getSnapshot()
      .columns[0]!.cards.map((c) => c.text)
      .sort();
    expect(texts).toEqual(["from A", "from B"]);
  });

  it("concurrent moves of the same card converge without duplication", () => {
    const da = new Y.Doc();
    const db = new Y.Doc();
    const A = new YjsBoardStore(da);
    const todo = A.addColumn("To Do");
    const doing = A.addColumn("Doing");
    const card = A.addCard({ columnId: todo, text: "x" });
    sync(da, db);
    const B = new YjsBoardStore(db);

    A.moveCard({ cardId: card, toColumnId: doing });
    B.moveCard({ cardId: card, toColumnId: doing });
    sync(da, db);

    const all = A.getSnapshot().columns.flatMap((c) => c.cards);
    expect(all).toHaveLength(1); // no duplication
    expect(JSON.stringify(A.getSnapshot())).toEqual(JSON.stringify(B.getSnapshot()));
  });
});
```

- [ ] **Step 4: Run — expect FAIL.**

- [ ] **Step 5: Implement `src/yjs-keys.ts`** (typed accessors for the doc's top-level maps: `doc.getMap("cards")`, `doc.getMap("columns")`) and `src/yjs-board-store.ts`. Each card/column is a nested `Y.Map`. Use `doc.transact()` for multi-field mutations. Observe `cardsMap`/`columnsMap` deeply, rebuild the snapshot via the domain's `assembleBoard`, and notify listeners. Reuse `orderBetween`/`firstOrder` for ordering.

- [ ] **Step 6: Run contract + convergence — expect PASS. Commit:** `feat(board-store): Yjs adapter passing contract + convergence tests`.

---

## Task 5: `apps/sync` — WebSocket server + awareness + LevelDB persistence

**Responsibility:** Relay Yjs sync + awareness per room; persist each room's doc to LevelDB; expose `/healthz`.

**Files:**

- Create: `apps/sync/package.json`, `tsconfig.json`, `src/{index,server,room}.ts`, `src/persistence/{port,leveldb}.ts`
- Test: `src/server.test.ts` (integration with two `ws` clients), `src/persistence/leveldb.test.ts`

- [ ] **Step 1: Manifest** — deps: `ws` (`^8`), `yjs`, `y-protocols`, `y-leveldb`, `lib0`, `@board/protocol`; dev: `@types/ws`. Script `dev` (tsx watch), `start` (node dist), `typecheck`, `build`.

- [ ] **Step 2: Persistence port `src/persistence/port.ts`**

```ts
import type * as Y from "yjs";
export interface DocPersistence {
  /** Hydrate the doc from storage, then persist all future updates. */
  bindRoom(room: string, doc: Y.Doc): Promise<void>;
  destroy(): Promise<void>;
}
```

- [ ] **Step 3: Integration test `src/server.test.ts`** — start the server on an ephemeral port with an in-memory persistence stub; connect two `WebSocket`s to `/room-1`; in client A apply a Yjs update; assert client B's doc receives it. (Use `y-protocols/sync` message framing or the `y-websocket` client provider against the test server.) Assert `/healthz` returns 200.

- [ ] **Step 4: Run — expect FAIL.**

- [ ] **Step 5: Implement** `src/server.ts` (`http` server + `ws` `WebSocketServer`; per-connection: parse room from URL, join/create `Room`, run sync protocol read/write + awareness relay), `src/room.ts` (`Room` holds the `Y.Doc` + `Awareness` + connection set; binds persistence on first open; broadcasts updates), `src/persistence/leveldb.ts` (`LeveldbPersistence` from `y-leveldb`, dir from `LEVELDB_DIR` env, default `./leveldb-data`), `src/index.ts` (compose: read `PORT`, build `LeveldbPersistence`, start server, graceful shutdown on SIGTERM).

- [ ] **Step 6: Persistence reload test** — write to a room, destroy, recreate persistence on same dir, assert the doc reloads with prior content. Run — expect PASS.

- [ ] **Step 7: Commit:** `feat(sync): yjs websocket server with awareness and leveldb persistence`.

---

## Task 6: `apps/web` — Next.js scaffold + create/join landing

**Files:**

- Create: `apps/web/package.json`, `next.config.mjs`, `tsconfig.json`, `app/{layout,page,globals.css}`, `app/b/[roomId]/page.tsx`, `lib/identity.ts`
- Test: `app/page.test.tsx` (landing renders + "create board" links to a valid room)

- [ ] **Step 1: Scaffold Next.js (App Router, TS)** with deps `next` (^15), `react`, `react-dom`, `yjs`, `y-websocket`, `y-indexeddb`, `@board/domain`, `@board/board-store`, `@board/protocol`; dev `@testing-library/react`, `jsdom`, `vitest`. Add `apps/web` to `vitest.workspace.ts` with a jsdom environment config.

- [ ] **Step 2: `lib/identity.ts`** — `getIdentity(): { name, color }` using a stored random animal-name + `pickColor`, persisted in `localStorage` (guard SSR). Unit test stability.

- [ ] **Step 3: Landing `app/page.tsx`** — a "Create a board" button that calls `createRoomId()` and routes to `/b/<id>`, plus a short product blurb. Test: clicking create navigates to `/b/<10-char id>` (mock router).

- [ ] **Step 4: `app/b/[roomId]/page.tsx`** — validates `roomId` (`isValidRoomId`), 404s on invalid, else renders the client `Board` shell. Commit: `feat(web): next.js scaffold, identity, create/join landing`.

---

## Task 7: `apps/web` — realtime wiring (connection + hooks + status)

**Files:**

- Create: `lib/connection.ts`, `lib/use-board.ts`, `components/ConnectionStatus.tsx`
- Test: `lib/connection.test.ts` (wiring builds a store; status transitions), `components/ConnectionStatus.test.tsx`

- [ ] **Step 1: `lib/connection.ts`** — `createBoardConnection(roomId)` builds a `Y.Doc`, attaches `WebsocketProvider` (URL from `NEXT_PUBLIC_SYNC_URL`) and `IndexeddbProvider`, wires `awareness` with the identity, returns `{ store: YjsBoardStore, awareness, status$, destroy() }`. Status derived from provider `status`/`sync` events: `connecting | online | offline`.

- [ ] **Step 2: `lib/use-board.ts`** — `useBoard(connection)` via `useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)`; `useConnectionStatus(connection)` subscribes to `status$`.

- [ ] **Step 3: `components/ConnectionStatus.tsx`** — badge reflecting status with text + color + `aria-live="polite"`. Component test for each state.

- [ ] **Step 4: Commit:** `feat(web): realtime connection wiring and board hooks`.

---

## Task 8: `apps/web` — board UI (Board/Column/Card/forms) + design pass

**Files:**

- Create: `components/{Board,Column,Card,AddCardForm,AddColumnForm}.tsx`
- Test: `components/{Card,AddCardForm}.test.tsx`

- [ ] **Step 1: TDD `Card`** — renders text; double-click → inline textarea; Enter/blur commits via `store.editCard`; Escape cancels. Delete button calls `store.removeCard`. Test these.
- [ ] **Step 2: TDD `AddCardForm`** — textarea + submit calls `store.addCard({columnId, text})`; empty text is ignored. Test.
- [ ] **Step 3: `Column`** — header (title, inline rename, delete), card list, `AddCardForm`. `AddColumnForm` at board end. `Board` lays columns horizontally and renders `PresenceBar`/`ConnectionStatus`.
- [ ] **Step 4: Design polish** — invoke `frontend-design` skill for a distinctive, accessible visual pass (layout, spacing, color, empty states, responsive). Keep logic intact.
- [ ] **Step 5: Commit:** `feat(web): board, column, card and forms`.

---

## Task 9: `apps/web` — accessible drag-and-drop (dnd-kit)

**Files:** Modify `Board.tsx`, `Column.tsx`, `Card.tsx`; add `lib/dnd.ts` (sensor + collision config).

- [ ] **Step 1:** Add `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`. Wrap `Board` in `DndContext` with `PointerSensor` + `KeyboardSensor`; columns/cards `useSortable`.
- [ ] **Step 2:** On drag end, translate the result into `store.moveCard(...)` / `store.moveColumn(...)` using the neighbour ids for before/after.
- [ ] **Step 3:** Ensure keyboard drag works (Space to pick up, arrows to move, Space to drop) with screen-reader announcements (dnd-kit `announcements`). Manual + e2e covered later.
- [ ] **Step 4: Commit:** `feat(web): accessible drag-and-drop for cards and columns`.

---

## Task 10: `apps/web` — presence bar + live cursors

**Files:** Create `components/{PresenceBar,LiveCursors}.tsx`; add `lib/use-awareness.ts`.

- [ ] **Step 1:** `use-awareness.ts` subscribes to awareness `change`, returns the list of remote `Presence`. On pointer move, throttle-publish local cursor; on card edit focus, publish `editingCardId`.
- [ ] **Step 2:** `PresenceBar` renders colored avatar initials of present users. `LiveCursors` renders an absolutely-positioned colored cursor + name per remote user with a cursor.
- [ ] **Step 3:** Card shows a colored outline when another user has it as `editingCardId`.
- [ ] **Step 4: Commit:** `feat(web): live presence avatars, cursors, and editing indicators`.

---

## Task 11: E2E (Playwright)

**Files:** Create `apps/web/playwright.config.ts`, `apps/web/e2e/{multiplayer,offline,a11y-keyboard}.spec.ts`. Config starts `sync` + `web` via `webServer`.

- [ ] **Step 1: `multiplayer.spec.ts`** — two browser contexts open the same `/b/<id>`; context A adds a card "hello"; assert it appears in context B; B moves it to another column; assert in A.
- [ ] **Step 2: `offline.spec.ts`** — context goes offline (`context.setOffline(true)`), adds a card, goes online; assert the card persists and a second context sees it (merge).
- [ ] **Step 3: `a11y-keyboard.spec.ts`** — focus a card, keyboard-drag it to the next column, assert it moved. Optional: `@axe-core/playwright` scan with no critical violations.
- [ ] **Step 4: Commit:** `test(e2e): multiplayer, offline merge, and keyboard a11y`.

---

## Task 12: Docker Compose

**Files:** Create `apps/sync/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.yml`, `.dockerignore`.

- [ ] **Step 1:** Multi-stage Dockerfiles (pnpm install → build → slim runtime). `sync` exposes its port + a named volume for `LEVELDB_DIR`. `web` built with `NEXT_PUBLIC_SYNC_URL` pointing at the sync service.
- [ ] **Step 2:** `docker-compose.yml` wires `web` ↔ `sync`, healthchecks on `/healthz`, the leveldb volume.
- [ ] **Step 3:** Verify `docker compose up` from a clean state serves a working board. Commit: `build: docker compose for web + sync with durable volume`.

---

## Task 13: CI (GitHub Actions)

**Files:** Create `.github/workflows/ci.yml`.

- [ ] **Step 1:** Jobs: install (pnpm, cache) → `typecheck` → `lint` → `test` (unit) → `e2e` (Playwright, install browsers, build, run). Run on push + PR.
- [ ] **Step 2:** Add the status badge to README. Commit: `ci: typecheck, lint, unit and e2e on push and PR`.

---

## Task 14: README, secrets scan, release polish

**Files:** Create `README.md`, `.env.example`; update root status in workspace dashboard.

- [ ] **Step 1:** Production-grade README: what it is, a GIF/screenshot capture, architecture diagram + decisions (link the spec), how to run (`docker compose up` + local dev), testing, the CI badge.
- [ ] **Step 2:** Secrets scan (`git log -p | rg -i 'secret|password|api[_-]?key|BEGIN .*PRIVATE'`, check no `.env` committed). Ensure only `.env.example` is tracked.
- [ ] **Step 3:** Update `~/Projects/lab/README.md` status cell for project #1 to 🚧/🟢 as appropriate. Final commit: `docs: production README and run instructions`.

---

## Self-Review (done by author)

- **Spec coverage:** CRDT (T2–4), anonymous rooms (T1,6), offline-first (T7 indexeddb + T11), presence/cursors (T10), durable persistence (T5), a11y DnD (T9,11), strict TS (T0), tests in CI (T11,13), Docker (T12), README/secrets (T14). All spec sections map to tasks.
- **Placeholder scan:** No TBD/TODO; tricky logic (ordering, contract, convergence, server) has concrete code; UI tasks have concrete component contracts and test scenarios.
- **Type consistency:** `BoardStore` method names (`addCard`/`moveCard`/`addColumn`/`moveColumn`…) are identical across port (T2), in-memory (T3), Yjs (T4), and UI usage (T8–10). `Presence` shape consistent across protocol (T1) and awareness (T7,10).

```

```

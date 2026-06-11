import { describe, it, expect, vi } from "vitest";
import type { AddCardInput, BoardStore } from "./board-store";
import type { Board } from "./types";

/**
 * Behavioural contract every {@link BoardStore} implementation must satisfy.
 * Run it from each implementation's test file by passing a factory:
 *
 *   boardStoreContract(() => new InMemoryBoardStore());
 *   boardStoreContract(() => new YjsBoardStore(new Y.Doc()));
 *
 * Tests assert only through the public snapshot, never internal state, so the
 * same suite proves the in-memory and CRDT stores behave identically.
 */
export function boardStoreContract(makeStore: () => BoardStore): void {
  const column = (board: Board, id: string) =>
    board.columns.find((c) => c.id === id);
  const texts = (store: BoardStore, columnId: string) =>
    column(store.getSnapshot(), columnId)?.cards.map((c) => c.text) ?? [];
  const cardIds = (store: BoardStore, columnId: string) =>
    column(store.getSnapshot(), columnId)?.cards.map((c) => c.id) ?? [];
  /** addCard against a column known to exist — narrows the nullable id. */
  const mustAddCard = (store: BoardStore, input: AddCardInput): string => {
    const id = store.addCard(input);
    expect(id).not.toBeNull();
    return id as string;
  };

  describe("BoardStore contract", () => {
    it("starts empty", () => {
      expect(makeStore().getSnapshot()).toEqual({ columns: [] });
    });

    it("adds columns in insertion order with the given titles", () => {
      const store = makeStore();
      const a = store.addColumn("To Do");
      const b = store.addColumn("Doing");
      const c = store.addColumn("Done");
      const cols = store.getSnapshot().columns;
      expect(cols.map((col) => col.id)).toEqual([a, b, c]);
      expect(cols.map((col) => col.title)).toEqual(["To Do", "Doing", "Done"]);
    });

    it("renames a column", () => {
      const store = makeStore();
      const id = store.addColumn("To Do");
      store.renameColumn(id, "Backlog");
      expect(store.getSnapshot().columns[0]?.title).toBe("Backlog");
    });

    it("removes a column and its cards", () => {
      const store = makeStore();
      const keep = store.addColumn("Keep");
      const drop = store.addColumn("Drop");
      store.addCard({ columnId: drop, text: "gone" });
      store.removeColumn(drop);
      const cols = store.getSnapshot().columns;
      expect(cols.map((c) => c.id)).toEqual([keep]);
    });

    it("reorders a column before another", () => {
      const store = makeStore();
      const a = store.addColumn("A");
      const b = store.addColumn("B");
      const c = store.addColumn("C");
      store.moveColumn({ columnId: c, beforeColumnId: a });
      expect(store.getSnapshot().columns.map((col) => col.id)).toEqual([c, a, b]);
    });

    it("adds cards into a column preserving insertion order", () => {
      const store = makeStore();
      const col = store.addColumn("To Do");
      store.addCard({ columnId: col, text: "first" });
      store.addCard({ columnId: col, text: "second" });
      store.addCard({ columnId: col, text: "third" });
      expect(texts(store, col)).toEqual(["first", "second", "third"]);
    });

    it("edits a card's text", () => {
      const store = makeStore();
      const col = store.addColumn("To Do");
      const id = mustAddCard(store, { columnId: col, text: "draft" });
      store.editCard(id, "final");
      expect(texts(store, col)).toEqual(["final"]);
    });

    it("removes a card", () => {
      const store = makeStore();
      const col = store.addColumn("To Do");
      const a = mustAddCard(store, { columnId: col, text: "a" });
      store.addCard({ columnId: col, text: "b" });
      store.removeCard(a);
      expect(texts(store, col)).toEqual(["b"]);
    });

    it("moves a card to another column, appended by default", () => {
      const store = makeStore();
      const todo = store.addColumn("To Do");
      const doing = store.addColumn("Doing");
      const card = mustAddCard(store, { columnId: todo, text: "task" });
      store.addCard({ columnId: doing, text: "existing" });
      store.moveCard({ cardId: card, toColumnId: doing });
      expect(texts(store, todo)).toEqual([]);
      expect(texts(store, doing)).toEqual(["existing", "task"]);
    });

    it("moves a card after a specific card in the target column", () => {
      const store = makeStore();
      const todo = store.addColumn("To Do");
      const doing = store.addColumn("Doing");
      const moved = mustAddCard(store, { columnId: todo, text: "moved" });
      const first = mustAddCard(store, { columnId: doing, text: "x" });
      store.addCard({ columnId: doing, text: "y" });
      store.moveCard({ cardId: moved, toColumnId: doing, afterCardId: first });
      expect(texts(store, doing)).toEqual(["x", "moved", "y"]);
    });

    it("reorders a card within its own column", () => {
      const store = makeStore();
      const col = store.addColumn("To Do");
      const a = mustAddCard(store, { columnId: col, text: "a" });
      store.addCard({ columnId: col, text: "b" });
      const c = mustAddCard(store, { columnId: col, text: "c" });
      store.moveCard({ cardId: c, toColumnId: col, beforeCardId: a });
      expect(texts(store, col)).toEqual(["c", "a", "b"]);
    });

    it("keeps card ids stable across a move", () => {
      const store = makeStore();
      const todo = store.addColumn("To Do");
      const doing = store.addColumn("Doing");
      const id = mustAddCard(store, { columnId: todo, text: "task" });
      store.moveCard({ cardId: id, toColumnId: doing });
      expect(cardIds(store, doing)).toEqual([id]);
    });

    it("notifies subscribers on mutation and stops after unsubscribe", () => {
      const store = makeStore();
      const listener = vi.fn();
      const off = store.subscribe(listener);
      store.addColumn("To Do");
      expect(listener).toHaveBeenCalledTimes(1);
      off();
      store.addColumn("Doing");
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("notifies exactly once for an operation spanning columns and cards", () => {
      const store = makeStore();
      const col = store.addColumn("Doomed");
      store.addCard({ columnId: col, text: "x" });
      store.addCard({ columnId: col, text: "y" });
      const listener = vi.fn();
      const off = store.subscribe(listener);
      store.removeColumn(col); // touches the column AND its two cards
      expect(listener).toHaveBeenCalledTimes(1);
      off();
    });

    it("ignores operations on unknown ids without throwing", () => {
      const store = makeStore();
      expect(() => store.renameColumn("nope", "x")).not.toThrow();
      expect(() => store.editCard("nope", "x")).not.toThrow();
      expect(() => store.removeCard("nope")).not.toThrow();
      expect(() => store.moveCard({ cardId: "nope", toColumnId: "nope" })).not.toThrow();
    });

    it("returns null and adds nothing when the target column does not exist", () => {
      const store = makeStore();
      expect(store.addCard({ columnId: "ghost", text: "lost" })).toBeNull();
      expect(store.getSnapshot()).toEqual({ columns: [] });
    });
  });
}

import * as Y from "yjs";
import { describe, it, expect } from "vitest";
import { YjsBoardStore } from "./yjs-board-store";

/** Exchange updates both ways so two docs reach the same state. */
function sync(a: Y.Doc, b: Y.Doc): void {
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)));
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b, Y.encodeStateVector(a)));
}

describe("CRDT convergence", () => {
  it("converges when two peers add cards concurrently", () => {
    const da = new Y.Doc();
    const db = new Y.Doc();
    const peerA = new YjsBoardStore(da);
    const col = peerA.addColumn("To Do");
    sync(da, db);
    const peerB = new YjsBoardStore(db);

    peerA.addCard({ columnId: col, text: "from A" });
    peerB.addCard({ columnId: col, text: "from B" });
    sync(da, db);

    expect(JSON.stringify(peerA.getSnapshot())).toEqual(
      JSON.stringify(peerB.getSnapshot()),
    );
    const cards = peerA.getSnapshot().columns[0]?.cards.map((c) => c.text) ?? [];
    expect([...cards].sort()).toEqual(["from A", "from B"]);
  });

  it("converges without duplication when the same card is moved concurrently", () => {
    const da = new Y.Doc();
    const db = new Y.Doc();
    const peerA = new YjsBoardStore(da);
    const todo = peerA.addColumn("To Do");
    const doing = peerA.addColumn("Doing");
    const card = peerA.addCard({ columnId: todo, text: "x" })!;
    sync(da, db);
    const peerB = new YjsBoardStore(db);

    peerA.moveCard({ cardId: card, toColumnId: doing });
    peerB.moveCard({ cardId: card, toColumnId: doing });
    sync(da, db);

    const all = peerA.getSnapshot().columns.flatMap((c) => c.cards);
    expect(all).toHaveLength(1);
    expect(JSON.stringify(peerA.getSnapshot())).toEqual(
      JSON.stringify(peerB.getSnapshot()),
    );
  });

  it("converges when peers edit text and order concurrently", () => {
    const da = new Y.Doc();
    const db = new Y.Doc();
    const peerA = new YjsBoardStore(da);
    const col = peerA.addColumn("To Do");
    const c1 = peerA.addCard({ columnId: col, text: "one" })!;
    const c2 = peerA.addCard({ columnId: col, text: "two" })!;
    sync(da, db);
    const peerB = new YjsBoardStore(db);

    peerA.editCard(c1, "ONE");
    peerB.moveCard({ cardId: c2, toColumnId: col, beforeCardId: c1 });
    sync(da, db);

    expect(JSON.stringify(peerA.getSnapshot())).toEqual(
      JSON.stringify(peerB.getSnapshot()),
    );
  });
});

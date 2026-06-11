import * as Y from "yjs";
import {
  assembleBoard,
  compareByOrder,
  firstOrder,
  placeOrder,
  type AddCardInput,
  type Board,
  type BoardStore,
  type Card,
  type Column,
  type MoveCardInput,
  type MoveColumnInput,
  type Ordered,
} from "@board/domain";
import { cardsMap, columnsMap, num, str, type Fields } from "./yjs-keys";

/**
 * CRDT-backed {@link BoardStore}: the single place Yjs is used. It mirrors the
 * in-memory reference store's behaviour (proven by the shared contract suite)
 * while gaining conflict-free merging. The board is derived from the Yjs doc
 * into the immutable {@link Board} snapshot on every change.
 */
export class YjsBoardStore implements BoardStore {
  private readonly columns: Y.Map<Fields>;
  private readonly cards: Y.Map<Fields>;
  private readonly listeners = new Set<() => void>();
  private snapshot: Board = { columns: [] };

  constructor(private readonly doc: Y.Doc) {
    this.columns = columnsMap(doc);
    this.cards = cardsMap(doc);
    this.rebuild();
    // One doc-level listener instead of observing each map: Yjs fires "update"
    // once per transaction, so an operation spanning both maps (e.g. removing
    // a column and its cards) rebuilds and notifies exactly once.
    doc.on("update", () => {
      this.rebuild();
      for (const listener of this.listeners) listener();
    });
  }

  getSnapshot(): Board {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  addColumn(title: string): string {
    const id = crypto.randomUUID();
    const order = placeOrder(this.sortedColumns(), {});
    this.doc.transact(() => {
      this.columns.set(id, fields({ title, order }));
    });
    return id;
  }

  renameColumn(columnId: string, title: string): void {
    this.doc.transact(() => {
      this.columns.get(columnId)?.set("title", title);
    });
  }

  removeColumn(columnId: string): void {
    this.doc.transact(() => {
      if (!this.columns.has(columnId)) return;
      this.columns.delete(columnId);
      for (const [id, card] of this.cards) {
        if (str(card, "columnId") === columnId) this.cards.delete(id);
      }
    });
  }

  moveColumn(input: MoveColumnInput): void {
    const target = this.columns.get(input.columnId);
    if (!target) return;
    const others = this.sortedColumns().filter((c) => c.id !== input.columnId);
    const order = placeOrder(others, {
      beforeId: input.beforeColumnId,
      afterId: input.afterColumnId,
    });
    this.doc.transact(() => target.set("order", order));
  }

  addCard(input: AddCardInput): string | null {
    if (!this.columns.has(input.columnId)) return null;
    const id = crypto.randomUUID();
    const siblings = this.sortedCards(input.columnId);
    const order = siblings.length === 0 ? firstOrder() : placeOrder(siblings, {});
    this.doc.transact(() => {
      this.cards.set(
        id,
        fields({
          columnId: input.columnId,
          text: input.text,
          order,
          createdAt: Date.now(),
        }),
      );
    });
    return id;
  }

  editCard(cardId: string, text: string): void {
    this.doc.transact(() => {
      this.cards.get(cardId)?.set("text", text);
    });
  }

  removeCard(cardId: string): void {
    this.doc.transact(() => {
      this.cards.delete(cardId);
    });
  }

  moveCard(input: MoveCardInput): void {
    const card = this.cards.get(input.cardId);
    if (!card) return;
    if (!this.columns.has(input.toColumnId)) return;
    const siblings = this.sortedCards(input.toColumnId).filter(
      (c) => c.id !== input.cardId,
    );
    const order = placeOrder(siblings, {
      beforeId: input.beforeCardId,
      afterId: input.afterCardId,
    });
    this.doc.transact(() => {
      card.set("columnId", input.toColumnId);
      card.set("order", order);
    });
  }

  private sortedColumns(): Ordered[] {
    return this.readColumns().sort(compareByOrder);
  }

  private sortedCards(columnId: string): Ordered[] {
    return this.readCards()
      .filter((c) => c.columnId === columnId)
      .sort(compareByOrder);
  }

  private readColumns(): Column[] {
    const result: Column[] = [];
    for (const [id, value] of this.columns) {
      const title = str(value, "title");
      const order = str(value, "order");
      if (title !== undefined && order !== undefined) {
        result.push({ id, title, order });
      }
    }
    return result;
  }

  private readCards(): Card[] {
    const result: Card[] = [];
    for (const [id, value] of this.cards) {
      const columnId = str(value, "columnId");
      const text = str(value, "text");
      const order = str(value, "order");
      const createdAt = num(value, "createdAt");
      if (
        columnId !== undefined &&
        text !== undefined &&
        order !== undefined &&
        createdAt !== undefined
      ) {
        result.push({ id, columnId, text, order, createdAt });
      }
    }
    return result;
  }

  private rebuild(): void {
    this.snapshot = assembleBoard(this.readColumns(), this.readCards());
  }
}

function fields(values: Record<string, string | number>): Fields {
  const map: Fields = new Y.Map<string | number>();
  for (const [key, value] of Object.entries(values)) map.set(key, value);
  return map;
}

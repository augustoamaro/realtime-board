import type {
  AddCardInput,
  BoardStore,
  MoveCardInput,
  MoveColumnInput,
} from "./board-store";
import { firstOrder } from "./ordering";
import { placeOrder, type Ordered } from "./placement";
import { assembleBoard } from "./snapshot";
import type { Board, Card, Column } from "./types";

/**
 * Pure, in-memory reference implementation of {@link BoardStore}. It is the
 * canonical definition of board behaviour (the CRDT store must match it) and a
 * fast test double for the UI. No CRDT, no I/O.
 */
export class InMemoryBoardStore implements BoardStore {
  private readonly columns = new Map<string, Column>();
  private readonly cards = new Map<string, Card>();
  private readonly listeners = new Set<() => void>();
  private snapshot: Board = { columns: [] };

  constructor() {
    this.rebuild();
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
    this.columns.set(id, { id, title, order: this.nextColumnOrder() });
    this.commit();
    return id;
  }

  renameColumn(columnId: string, title: string): void {
    const column = this.columns.get(columnId);
    if (!column) return;
    this.columns.set(columnId, { ...column, title });
    this.commit();
  }

  removeColumn(columnId: string): void {
    if (!this.columns.delete(columnId)) return;
    for (const [id, card] of this.cards) {
      if (card.columnId === columnId) this.cards.delete(id);
    }
    this.commit();
  }

  moveColumn(input: MoveColumnInput): void {
    const column = this.columns.get(input.columnId);
    if (!column) return;
    const others = this.sortedColumns().filter((c) => c.id !== input.columnId);
    const order = placeOrder(others, {
      beforeId: input.beforeColumnId,
      afterId: input.afterColumnId,
    });
    this.columns.set(column.id, { ...column, order });
    this.commit();
  }

  addCard(input: AddCardInput): string {
    if (!this.columns.has(input.columnId)) return "";
    const id = crypto.randomUUID();
    this.cards.set(id, {
      id,
      columnId: input.columnId,
      text: input.text,
      order: this.nextCardOrder(input.columnId),
      createdAt: this.now(),
    });
    this.commit();
    return id;
  }

  editCard(cardId: string, text: string): void {
    const card = this.cards.get(cardId);
    if (!card) return;
    this.cards.set(cardId, { ...card, text });
    this.commit();
  }

  removeCard(cardId: string): void {
    if (this.cards.delete(cardId)) this.commit();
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
    this.cards.set(card.id, { ...card, columnId: input.toColumnId, order });
    this.commit();
  }

  private nextColumnOrder(): string {
    const columns = this.sortedColumns();
    return placeOrder(columns, {});
  }

  private nextCardOrder(columnId: string): string {
    const cards = this.sortedCards(columnId);
    return cards.length === 0 ? firstOrder() : placeOrder(cards, {});
  }

  private sortedColumns(): Ordered[] {
    return [...this.columns.values()].sort(compareOrder);
  }

  private sortedCards(columnId: string): Ordered[] {
    return [...this.cards.values()]
      .filter((c) => c.columnId === columnId)
      .sort(compareOrder);
  }

  private now(): number {
    return Date.now();
  }

  private commit(): void {
    this.rebuild();
    for (const listener of this.listeners) listener();
  }

  private rebuild(): void {
    this.snapshot = assembleBoard([...this.columns.values()], [...this.cards.values()]);
  }
}

function compareOrder(a: Ordered, b: Ordered): number {
  if (a.order < b.order) return -1;
  if (a.order > b.order) return 1;
  return 0;
}

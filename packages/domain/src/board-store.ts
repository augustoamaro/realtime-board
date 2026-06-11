import type { Board } from "./types";

export interface AddCardInput {
  readonly columnId: string;
  readonly text: string;
}

/**
 * Where a moved card should land inside its target column. Provide the card it
 * should sit immediately before and/or after; omit both to append to the end.
 */
export interface MoveCardInput {
  readonly cardId: string;
  readonly toColumnId: string;
  readonly beforeCardId?: string | undefined;
  readonly afterCardId?: string | undefined;
}

/** Where a moved column should land relative to its siblings. */
export interface MoveColumnInput {
  readonly columnId: string;
  readonly beforeColumnId?: string | undefined;
  readonly afterColumnId?: string | undefined;
}

/**
 * Transport-agnostic kanban board the UI drives and observes. Implementations
 * may be a pure in-memory store (tests) or a CRDT-backed store (production);
 * both honour the same observable behaviour, captured by the shared contract
 * suite. Mutators that create entities return the new id.
 */
export interface BoardStore {
  getSnapshot(): Board;
  subscribe(listener: () => void): () => void;

  addColumn(title: string): string;
  renameColumn(columnId: string, title: string): void;
  removeColumn(columnId: string): void;
  moveColumn(input: MoveColumnInput): void;

  /** Returns the new card id, or null if the target column does not exist. */
  addCard(input: AddCardInput): string | null;
  editCard(cardId: string, text: string): void;
  removeCard(cardId: string): void;
  moveCard(input: MoveCardInput): void;
}

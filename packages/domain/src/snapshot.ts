import { compareByOrder } from "./placement";
import type { Board, Card, Column, ColumnWithCards } from "./types";

/**
 * Assemble the immutable {@link Board} read model from flat column and card
 * records. Columns are sorted by their order key; each column's cards are
 * sorted likewise. Cards referencing a missing column are dropped (an invariant
 * the stores maintain, but defended here so the UI never sees orphans).
 */
export function assembleBoard(
  columns: ReadonlyArray<Column>,
  cards: ReadonlyArray<Card>,
): Board {
  const cardsByColumn = new Map<string, Card[]>();
  for (const card of cards) {
    const bucket = cardsByColumn.get(card.columnId);
    if (bucket) bucket.push(card);
    else cardsByColumn.set(card.columnId, [card]);
  }

  const result: ColumnWithCards[] = [];
  for (const column of [...columns].sort(compareByOrder)) {
    const columnCards = (cardsByColumn.get(column.id) ?? []).sort(compareByOrder);
    result.push({ ...column, cards: columnCards });
  }
  return { columns: result };
}

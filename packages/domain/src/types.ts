/** A single kanban card belonging to exactly one column. */
export interface Card {
  readonly id: string;
  readonly columnId: string;
  readonly text: string;
  /** Fractional-index key used to sort within the column. */
  readonly order: string;
  readonly createdAt: number;
}

/** A column (list) of cards. */
export interface Column {
  readonly id: string;
  readonly title: string;
  /** Fractional-index key used to sort columns on the board. */
  readonly order: string;
}

/** A column together with its cards, both already sorted by order. */
export interface ColumnWithCards extends Column {
  readonly cards: ReadonlyArray<Card>;
}

/**
 * Immutable read model handed to the UI: columns sorted by order, each
 * carrying its cards sorted by order.
 */
export interface Board {
  readonly columns: ReadonlyArray<ColumnWithCards>;
}

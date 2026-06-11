/** A point in board-content coordinates, used to render a remote cursor. */
export interface CursorPosition {
  readonly x: number;
  readonly y: number;
}

/** What a single connected user broadcasts about themselves via awareness. */
export interface Presence {
  readonly clientId: number;
  readonly name: string;
  readonly color: string;
  readonly cursor?: CursorPosition;
  readonly editingCardId?: string;
}

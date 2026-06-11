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

/** Identity fields written under the `user` key of the awareness state. */
export interface AwarenessUser {
  readonly name: string;
  readonly color: string;
}

/**
 * The wire shape each client writes into Yjs awareness. This package owns the
 * schema; clients write it field-by-field and read it back exclusively through
 * {@link parsePresence}.
 */
export interface AwarenessState {
  user?: AwarenessUser;
  cursor?: CursorPosition | null;
  editingCardId?: string | null;
}

const MAX_NAME_LENGTH = 64;

/**
 * Validate a raw awareness state from a remote peer into a {@link Presence}.
 *
 * Awareness is relayed verbatim by the sync server, so a peer can broadcast
 * anything — including values that would crash every client in the room if
 * rendered (e.g. an object where a string is expected). Returns null when the
 * state has no usable identity; malformed optional fields are dropped.
 */
export function parsePresence(clientId: number, state: unknown): Presence | null {
  if (typeof state !== "object" || state === null) return null;
  const record = state as Record<string, unknown>;

  const user = record["user"];
  if (typeof user !== "object" || user === null) return null;
  const { name, color } = user as Record<string, unknown>;
  if (typeof name !== "string" || name.length === 0) return null;
  if (typeof color !== "string" || color.length === 0) return null;

  const cursor = parseCursor(record["cursor"]);
  const editingCardId = record["editingCardId"];

  return {
    clientId,
    name: name.slice(0, MAX_NAME_LENGTH),
    color,
    ...(cursor ? { cursor } : {}),
    ...(typeof editingCardId === "string" && editingCardId !== ""
      ? { editingCardId }
      : {}),
  };
}

function parseCursor(value: unknown): CursorPosition | null {
  if (typeof value !== "object" || value === null) return null;
  const { x, y } = value as Record<string, unknown>;
  if (typeof x !== "number" || !Number.isFinite(x)) return null;
  if (typeof y !== "number" || !Number.isFinite(y)) return null;
  return { x, y };
}

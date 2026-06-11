/** Path to a board room. Single source of truth for the room URL shape. */
export function boardPath(roomId: string): string {
  return `/b/${roomId}`;
}

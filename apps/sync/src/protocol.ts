import { WebSocket } from "ws";

/**
 * Wire protocol shared with the y-websocket client: every frame is a varuint
 * message type followed by a type-specific body.
 */
export const MESSAGE_SYNC = 0;
export const MESSAGE_AWARENESS = 1;

/** Send a binary frame, ignoring sockets that are not open. */
export function send(conn: WebSocket, message: Uint8Array): void {
  if (conn.readyState !== WebSocket.OPEN) return;
  try {
    conn.send(message);
  } catch {
    conn.close();
  }
}

import http from "node:http";
import { WebSocketServer, type WebSocket, type RawData } from "ws";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { readSyncMessage, writeSyncStep1 } from "y-protocols/sync";
import { applyAwarenessUpdate, encodeAwarenessUpdate } from "y-protocols/awareness";
import { isValidRoomId } from "@board/protocol";
import { Room } from "./room";
import { MESSAGE_AWARENESS, MESSAGE_SYNC, send } from "./protocol";
import type { DocPersistence } from "./persistence/port";

export interface SyncServer {
  /** Start listening; resolves with the actual port (useful with port 0). */
  listen(port: number): Promise<number>;
  /** Number of rooms currently held in memory (observability/tests). */
  roomCount(): number;
  close(): Promise<void>;
}

/**
 * Build a Yjs sync server over WebSockets. Each WebSocket path selects a room;
 * the server runs the Yjs sync handshake, relays awareness, and lazily binds
 * each room to durable persistence on first open.
 */
export function createSyncServer(persistence: DocPersistence): SyncServer {
  const rooms = new Map<string, Promise<Room>>();

  function getRoom(name: string): Promise<Room> {
    let room = rooms.get(name);
    if (!room) {
      room = (async () => {
        const created = new Room(name);
        try {
          await persistence.bindRoom(name, created.doc);
        } catch (error) {
          // Spec promise: a persistence failure degrades durability, it never
          // takes the room down — keep serving from memory.
          console.error(
            `[persistence] failed to load room "${name}", serving in-memory:`,
            error,
          );
        }
        return created;
      })();
      rooms.set(name, room);
    }
    return room;
  }

  const httpServer = http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("ok");
      return;
    }
    res.writeHead(404);
    res.end();
  });

  // Board sync frames are tiny (bytes to a few KB); ws's default cap is 100 MiB,
  // which lets a single client exhaust server memory. 1 MiB is generous headroom.
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });
  httpServer.on("upgrade", (req, socket, head) => {
    const name = roomNameFromUrl(req.url);
    if (!name) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (conn) => {
      onConnection(conn, name);
    });
  });

  function onConnection(conn: WebSocket, name: string): void {
    conn.binaryType = "arraybuffer";

    // The client starts the sync handshake immediately on open, possibly while
    // the room is still loading from persistence. `ws` does not buffer frames
    // without a listener, so attach handlers synchronously and queue anything
    // that arrives before the room is ready.
    const pending: Uint8Array[] = [];
    let room: Room | null = null;
    let closed = false;

    conn.on("message", (data: RawData) => {
      const message = toUint8Array(data);
      if (room) onMessage(conn, room, message);
      else pending.push(message);
    });
    conn.on("close", () => {
      closed = true;
      if (room) leave(name, room, conn);
    });
    // Without a listener, a websocket error (e.g. an oversized or malformed
    // frame) is an uncaught exception that brings the whole process down.
    conn.on("error", (error) => {
      console.error(`[server] connection error in room "${name}":`, error.message);
    });

    joinRoom(name)
      .then((joined) => {
        if (closed) {
          leave(name, joined, conn);
          return;
        }
        room = joined;
        joined.addConn(conn);

        // Begin the sync handshake and send the current presence snapshot.
        const syncEncoder = encoding.createEncoder();
        encoding.writeVarUint(syncEncoder, MESSAGE_SYNC);
        writeSyncStep1(syncEncoder, joined.doc);
        send(conn, encoding.toUint8Array(syncEncoder));

        const states = joined.awareness.getStates();
        if (states.size > 0) {
          const awarenessEncoder = encoding.createEncoder();
          encoding.writeVarUint(awarenessEncoder, MESSAGE_AWARENESS);
          encoding.writeVarUint8Array(
            awarenessEncoder,
            encodeAwarenessUpdate(joined.awareness, [...states.keys()]),
          );
          send(conn, encoding.toUint8Array(awarenessEncoder));
        }

        for (const message of pending.splice(0)) onMessage(conn, joined, message);
      })
      .catch((error: unknown) => {
        console.error(`[server] failed to join room "${name}":`, error);
        conn.close();
      });
  }

  /**
   * Resolve the room, retrying if it lost a race with eviction (the last
   * connection left while we were awaiting the load). Eviction removes the map
   * entry before destroying, so the retry always builds a fresh room.
   */
  async function joinRoom(name: string): Promise<Room> {
    for (;;) {
      const joined = await getRoom(name);
      if (!joined.destroyed) return joined;
    }
  }

  /** Drop the connection; destroy and evict the room once it empties. */
  function leave(name: string, room: Room, conn: WebSocket): void {
    room.removeConn(conn);
    if (room.isEmpty && !room.destroyed) {
      rooms.delete(name);
      room.destroy();
    }
  }

  function onMessage(conn: WebSocket, room: Room, message: Uint8Array): void {
    const decoder = decoding.createDecoder(message);
    const type = decoding.readVarUint(decoder);
    if (type === MESSAGE_SYNC) {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MESSAGE_SYNC);
      readSyncMessage(decoder, encoder, room.doc, conn);
      if (encoding.length(encoder) > 1) send(conn, encoding.toUint8Array(encoder));
    } else if (type === MESSAGE_AWARENESS) {
      applyAwarenessUpdate(room.awareness, decoding.readVarUint8Array(decoder), conn);
    }
  }

  return {
    listen(port) {
      return new Promise((resolve) => {
        httpServer.listen(port, () => {
          const address = httpServer.address();
          resolve(typeof address === "object" && address ? address.port : port);
        });
      });
    },
    roomCount() {
      return rooms.size;
    },
    close() {
      return new Promise((resolve, reject) => {
        wss.close();
        for (const pending of rooms.values()) {
          void pending.then((joined) => {
            if (!joined.destroyed) joined.destroy();
          });
        }
        rooms.clear();
        httpServer.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}

function roomNameFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  const path = url.split("?")[0] ?? "";
  const first = path.replace(/^\/+/, "").split("/")[0] ?? "";
  const name = decodeURIComponent(first);
  return isValidRoomId(name) ? name : null;
}

function toUint8Array(data: RawData): Uint8Array {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data));
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

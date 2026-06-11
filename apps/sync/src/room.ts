import * as Y from "yjs";
import {
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import { writeUpdate } from "y-protocols/sync";
import * as encoding from "lib0/encoding";
import type { WebSocket } from "ws";
import { MESSAGE_AWARENESS, MESSAGE_SYNC, send } from "./protocol";

interface AwarenessChange {
  added: number[];
  updated: number[];
  removed: number[];
}

/**
 * One collaborative document and the connections editing it. Owns the shared
 * `Y.Doc` and `Awareness`, fans out document and presence updates to every
 * connection, and tracks which awareness client ids each connection controls so
 * they can be cleared when it disconnects.
 */
export class Room {
  readonly doc = new Y.Doc();
  readonly awareness = new Awareness(this.doc);
  readonly conns = new Map<WebSocket, Set<number>>();

  constructor(readonly name: string) {
    this.awareness.setLocalState(null); // the server is not a participant
    this.doc.on("update", this.broadcastDocUpdate);
    this.awareness.on("update", this.broadcastAwareness);
  }

  addConn(conn: WebSocket): void {
    this.conns.set(conn, new Set());
  }

  removeConn(conn: WebSocket): void {
    const controlled = this.conns.get(conn);
    if (!controlled) return;
    this.conns.delete(conn);
    removeAwarenessStates(this.awareness, [...controlled], null);
  }

  get isEmpty(): boolean {
    return this.conns.size === 0;
  }

  /** True once destroyed; joiners holding a stale reference must re-resolve. */
  destroyed = false;

  destroy(): void {
    this.destroyed = true;
    this.awareness.destroy();
    this.doc.destroy();
  }

  private broadcastDocUpdate = (update: Uint8Array): void => {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    writeUpdate(encoder, update);
    this.broadcast(encoding.toUint8Array(encoder));
  };

  private broadcastAwareness = (change: AwarenessChange, origin: unknown): void => {
    const { added, updated, removed } = change;
    const conn = origin as WebSocket;
    const controlled = this.conns.get(conn);
    if (controlled) {
      for (const id of added) controlled.add(id);
      for (const id of removed) controlled.delete(id);
    }
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(
      encoder,
      encodeAwarenessUpdate(this.awareness, [...added, ...updated, ...removed]),
    );
    this.broadcast(encoding.toUint8Array(encoder));
  };

  private broadcast(message: Uint8Array): void {
    for (const conn of this.conns.keys()) send(conn, message);
  }
}

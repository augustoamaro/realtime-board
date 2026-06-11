import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { IndexeddbPersistence } from "y-indexeddb";
import { YjsBoardStore } from "@board/board-store";
import type { BoardStore } from "@board/domain";
import { getIdentity } from "./identity";

export type ConnectionStatus = "connecting" | "online" | "offline";

export interface BoardConnection {
  readonly store: BoardStore;
  /** Presence channel — the only provider internals consumers may touch. */
  readonly awareness: WebsocketProvider["awareness"];
  getStatus(): ConnectionStatus;
  subscribeStatus(listener: () => void): () => void;
  destroy(): void;
}

function syncUrl(): string {
  return process.env.NEXT_PUBLIC_SYNC_URL ?? "ws://localhost:1234";
}

/**
 * Wire a room into a live, offline-capable board:
 * - a `Y.Doc` shared via the websocket provider (realtime sync),
 * - mirrored to IndexedDB (offline-first; survives reloads while disconnected),
 * - presence broadcast through the provider's awareness,
 * - exposed to the UI as a transport-agnostic {@link BoardStore}.
 */
export function createBoardConnection(roomId: string): BoardConnection {
  const doc = new Y.Doc();
  const indexeddb = new IndexeddbPersistence(`board:${roomId}`, doc);
  const provider = new WebsocketProvider(syncUrl(), roomId, doc, { connect: true });

  const identity = getIdentity();
  provider.awareness.setLocalStateField("user", identity);

  const store = new YjsBoardStore(doc);

  const statusListeners = new Set<() => void>();
  let status: ConnectionStatus = "connecting";
  const setStatus = (next: ConnectionStatus) => {
    if (next === status) return;
    status = next;
    for (const listener of statusListeners) listener();
  };

  const onStatus = (event: { status: "connecting" | "connected" | "disconnected" }) => {
    setStatus(event.status === "connected" ? "online" : "offline");
  };
  const onSync = (synced: boolean) => {
    if (synced) setStatus("online");
  };
  provider.on("status", onStatus);
  provider.on("sync", onSync);

  // The browser knows about connectivity changes immediately, whereas the
  // websocket only notices a dropped link after its reconnect timeout. Reflect
  // it right away so "Offline" appears the moment the network goes down.
  const onWindowOffline = () => setStatus("offline");
  const onWindowOnline = () => setStatus("connecting");
  if (typeof window !== "undefined") {
    window.addEventListener("offline", onWindowOffline);
    window.addEventListener("online", onWindowOnline);
  }

  return {
    store,
    awareness: provider.awareness,
    getStatus: () => status,
    subscribeStatus: (listener) => {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    destroy: () => {
      provider.off("status", onStatus);
      provider.off("sync", onSync);
      if (typeof window !== "undefined") {
        window.removeEventListener("offline", onWindowOffline);
        window.removeEventListener("online", onWindowOnline);
      }
      provider.destroy();
      void indexeddb.destroy();
      doc.destroy();
    },
  };
}

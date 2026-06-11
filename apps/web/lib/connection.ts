import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { IndexeddbPersistence } from "y-indexeddb";
import { YjsBoardStore } from "@board/board-store";
import type { BoardStore } from "@board/domain";
import {
  ConnectionStatusTracker,
  type ConnectionStatus,
  type ProviderStatus,
} from "./connection-status";
import { getIdentity } from "./identity";

export type { ConnectionStatus } from "./connection-status";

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

  const tracker = new ConnectionStatusTracker();
  const onStatus = (event: { status: ProviderStatus }) =>
    tracker.onProviderStatus(event.status);
  const onSync = (synced: boolean) => tracker.onSync(synced);
  provider.on("status", onStatus);
  provider.on("sync", onSync);
  if (typeof window !== "undefined") {
    window.addEventListener("offline", tracker.onBrowserOffline);
    window.addEventListener("online", tracker.onBrowserOnline);
  }

  return {
    store,
    awareness: provider.awareness,
    getStatus: tracker.get,
    subscribeStatus: tracker.subscribe,
    destroy: () => {
      provider.off("status", onStatus);
      provider.off("sync", onSync);
      if (typeof window !== "undefined") {
        window.removeEventListener("offline", tracker.onBrowserOffline);
        window.removeEventListener("online", tracker.onBrowserOnline);
      }
      provider.destroy();
      void indexeddb.destroy();
      doc.destroy();
    },
  };
}

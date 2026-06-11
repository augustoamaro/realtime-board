import * as Y from "yjs";
import { LeveldbPersistence } from "y-leveldb";
import type { DocPersistence } from "./port";

/**
 * Durable persistence backed by LevelDB. Each room's document is stored as an
 * append-only stream of Yjs updates under `dir`, so a board survives server
 * restarts. No separate database process is required — the directory is the
 * only state (mounted as a Docker volume in production).
 */
export class LeveldbDocPersistence implements DocPersistence {
  private readonly ldb: LeveldbPersistence;

  constructor(dir: string) {
    this.ldb = new LeveldbPersistence(dir);
  }

  async bindRoom(room: string, doc: Y.Doc): Promise<void> {
    const persisted = await this.ldb.getYDoc(room);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(persisted));
    // Capture anything already in the live doc, then stream future updates.
    await this.ldb.storeUpdate(room, Y.encodeStateAsUpdate(doc));
    doc.on("update", (update: Uint8Array) => {
      // A failed write must never crash the process (unhandled rejection):
      // log it and keep serving the room from memory.
      this.ldb.storeUpdate(room, update).catch((error: unknown) => {
        console.error(`[persistence] failed to store update for room "${room}":`, error);
      });
    });
  }

  async destroy(): Promise<void> {
    await this.ldb.destroy();
  }
}

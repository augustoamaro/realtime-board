import * as Y from "yjs";
import type { DocPersistence } from "./port";

/**
 * In-memory persistence used by tests. State lives for the lifetime of the
 * instance, so reusing one instance across two server lifecycles still exercises
 * the hydrate-on-open path.
 */
export class MemoryDocPersistence implements DocPersistence {
  private readonly store = new Map<string, Uint8Array>();

  async bindRoom(room: string, doc: Y.Doc): Promise<void> {
    const existing = this.store.get(room);
    if (existing) Y.applyUpdate(doc, existing);
    this.store.set(room, Y.encodeStateAsUpdate(doc));
    doc.on("update", () => {
      this.store.set(room, Y.encodeStateAsUpdate(doc));
    });
  }

  async destroy(): Promise<void> {
    this.store.clear();
  }
}

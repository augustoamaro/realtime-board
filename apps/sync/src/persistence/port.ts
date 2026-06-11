import type * as Y from "yjs";

/**
 * Storage boundary for room documents. The server depends only on this port;
 * the LevelDB implementation (or any future Postgres/S3 one) is injected at the
 * composition root, keeping durability swappable and the server unit-testable
 * with an in-memory double.
 */
export interface DocPersistence {
  /**
   * Hydrate `doc` from storage (if a prior state exists) and persist every
   * future update to it. Called once per room when it is first opened.
   */
  bindRoom(room: string, doc: Y.Doc): Promise<void>;
  /** Release any resources (close the database). */
  destroy(): Promise<void>;
}

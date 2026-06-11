import { parsePresence, type CursorPosition, type Presence } from "@board/protocol";

/** The slice of Yjs awareness the store depends on (kept minimal for tests). */
export interface AwarenessLike {
  readonly clientID: number;
  getStates(): Map<number, unknown>;
  on(event: "change", handler: () => void): void;
  off(event: "change", handler: () => void): void;
  setLocalStateField(field: string, value: unknown): void;
}

/**
 * Presence as an external store with **category-stable snapshots**. Cursors
 * move at pointer frequency; if every awareness change produced new references
 * for everything, every subscribed component (each card, the whole board)
 * would re-render per cursor tick. Instead, consumers subscribe to the slice
 * they need:
 *
 * - `getRemote()` — changes on every awareness tick (cursors). Only the
 *   cursor overlay should read this.
 * - `getRoster()` — reference-stable until someone joins/leaves/renames.
 * - `getEditors()` — reference-stable until an editing assignment changes,
 *   so cards re-render only when *their* editor appears or leaves.
 *
 * Note: roster/editor snapshots intentionally keep the `Presence` objects from
 * the tick that last changed them, so their `cursor` field may be stale —
 * consumers of those slices only use identity fields (name/color).
 */
export class PresenceStore {
  private readonly listeners = new Set<() => void>();
  private remote: Presence[] = [];
  private roster: Presence[] = [];
  private editors: ReadonlyMap<string, Presence> = new Map();
  private rosterKey = "";
  private editorsKey = "";

  constructor(private readonly awareness: AwarenessLike) {
    this.refresh();
  }

  /** Attaches to awareness on first subscriber, detaches after the last. */
  subscribe = (listener: () => void): (() => void) => {
    if (this.listeners.size === 0) {
      this.awareness.on("change", this.onChange);
      this.refresh();
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.awareness.off("change", this.onChange);
    };
  };

  getRemote = (): Presence[] => this.remote;
  getRoster = (): Presence[] => this.roster;
  getEditors = (): ReadonlyMap<string, Presence> => this.editors;

  setCursor = (cursor: CursorPosition | null): void => {
    this.awareness.setLocalStateField("cursor", cursor);
  };

  setEditing = (cardId: string | null): void => {
    this.awareness.setLocalStateField("editingCardId", cardId);
  };

  private onChange = (): void => {
    this.refresh();
    for (const listener of this.listeners) listener();
  };

  private refresh(): void {
    const remote: Presence[] = [];
    this.awareness.getStates().forEach((raw, clientId) => {
      if (clientId === this.awareness.clientID) return;
      const presence = parsePresence(clientId, raw);
      if (presence) remote.push(presence);
    });
    remote.sort((a, b) => a.clientId - b.clientId);
    this.remote = remote;

    const rosterKey = remote
      .map((p) => `${p.clientId}:${p.name}:${p.color}`)
      .join("|");
    if (rosterKey !== this.rosterKey) {
      this.rosterKey = rosterKey;
      this.roster = remote;
    }

    const editing = remote.filter((p) => p.editingCardId !== undefined);
    const editorsKey = editing
      .map((p) => `${p.clientId}:${p.editingCardId}:${p.name}:${p.color}`)
      .join("|");
    if (editorsKey !== this.editorsKey) {
      this.editorsKey = editorsKey;
      this.editors = new Map(editing.map((p) => [p.editingCardId as string, p]));
    }
  }
}

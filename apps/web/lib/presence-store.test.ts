import { describe, it, expect, vi } from "vitest";
import { PresenceStore, type AwarenessLike } from "./presence-store";

class FakeAwareness implements AwarenessLike {
  readonly clientID = 1;
  readonly local = new Map<string, unknown>();
  private states = new Map<number, unknown>();
  private handlers = new Set<() => void>();

  on(_event: "change", handler: () => void): void {
    this.handlers.add(handler);
  }
  off(_event: "change", handler: () => void): void {
    this.handlers.delete(handler);
  }
  getStates(): Map<number, unknown> {
    return this.states;
  }
  setLocalStateField(field: string, value: unknown): void {
    this.local.set(field, value);
  }

  handlerCount(): number {
    return this.handlers.size;
  }
  emit(states: Record<number, unknown>): void {
    this.states = new Map(
      Object.entries(states).map(([id, state]) => [Number(id), state]),
    );
    for (const handler of this.handlers) handler();
  }
}

const peer = (name: string, extra: Record<string, unknown> = {}) => ({
  user: { name, color: "#ef4444" },
  ...extra,
});

function subscribed() {
  const awareness = new FakeAwareness();
  const store = new PresenceStore(awareness);
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  return { awareness, store, listener, unsubscribe };
}

describe("PresenceStore", () => {
  it("exposes parsed remote presences, excluding the local client", () => {
    const { awareness, store } = subscribed();
    awareness.emit({ 1: peer("me"), 2: peer("Remote") });
    expect(store.getRemote().map((p) => p.name)).toEqual(["Remote"]);
  });

  it("filters malformed remote states instead of propagating them", () => {
    const { awareness, store } = subscribed();
    awareness.emit({ 2: { user: { name: {}, color: "#fff" } }, 3: peer("Valid") });
    expect(store.getRemote().map((p) => p.name)).toEqual(["Valid"]);
  });

  it("keeps roster and editors references stable across cursor-only changes", () => {
    const { awareness, store } = subscribed();
    awareness.emit({
      2: peer("A", { cursor: { x: 1, y: 1 }, editingCardId: "card-1" }),
    });
    const roster = store.getRoster();
    const editors = store.getEditors();

    awareness.emit({
      2: peer("A", { cursor: { x: 50, y: 60 }, editingCardId: "card-1" }),
    });
    expect(store.getRemote()[0]?.cursor).toEqual({ x: 50, y: 60 });
    expect(store.getRoster()).toBe(roster); // same people → same reference
    expect(store.getEditors()).toBe(editors); // same editing → same reference
    expect(store.getEditors().get("card-1")?.name).toBe("A");
  });

  it("updates editors when editing assignments change", () => {
    const { awareness, store } = subscribed();
    awareness.emit({ 2: peer("A", { editingCardId: "card-1" }) });
    const before = store.getEditors();
    awareness.emit({ 2: peer("A", { editingCardId: "card-2" }) });
    expect(store.getEditors()).not.toBe(before);
    expect(store.getEditors().get("card-2")?.name).toBe("A");
    expect(store.getEditors().get("card-1")).toBeUndefined();
  });

  it("updates the roster when membership changes", () => {
    const { awareness, store } = subscribed();
    awareness.emit({ 2: peer("A") });
    const before = store.getRoster();
    awareness.emit({ 2: peer("A"), 3: peer("B") });
    expect(store.getRoster()).not.toBe(before);
    expect(store.getRoster().map((p) => p.name)).toEqual(["A", "B"]);
  });

  it("notifies subscribers and detaches from awareness when the last one leaves", () => {
    const { awareness, listener, unsubscribe } = subscribed();
    awareness.emit({ 2: peer("A") });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(awareness.handlerCount()).toBe(1);
    unsubscribe();
    expect(awareness.handlerCount()).toBe(0);
  });

  it("writes cursor and editing state through to awareness", () => {
    const { awareness, store } = subscribed();
    store.setCursor({ x: 3, y: 4 });
    store.setEditing("card-9");
    expect(awareness.local.get("cursor")).toEqual({ x: 3, y: 4 });
    expect(awareness.local.get("editingCardId")).toBe("card-9");
    store.setEditing(null);
    expect(awareness.local.get("editingCardId")).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { parsePresence } from "./presence";

describe("parsePresence", () => {
  it("parses a complete, valid state", () => {
    const presence = parsePresence(7, {
      user: { name: "Swift Otter", color: "#ef4444" },
      cursor: { x: 10, y: 20 },
      editingCardId: "card-1",
    });
    expect(presence).toEqual({
      clientId: 7,
      name: "Swift Otter",
      color: "#ef4444",
      cursor: { x: 10, y: 20 },
      editingCardId: "card-1",
    });
  });

  it("rejects states without a valid user", () => {
    expect(parsePresence(1, null)).toBeNull();
    expect(parsePresence(1, {})).toBeNull();
    expect(parsePresence(1, { user: null })).toBeNull();
    expect(parsePresence(1, { user: { name: "", color: "#fff" } })).toBeNull();
    // A malicious peer broadcasting non-string fields must not survive parsing:
    // rendering an object as a React child crashes every client in the room.
    expect(parsePresence(1, { user: { name: {}, color: "#fff" } })).toBeNull();
    expect(parsePresence(1, { user: { name: "ok", color: 42 } })).toBeNull();
  });

  it("drops a malformed cursor but keeps the presence", () => {
    const base = { user: { name: "A", color: "#fff" } };
    expect(
      parsePresence(1, { ...base, cursor: { x: "10", y: 2 } })?.cursor,
    ).toBeUndefined();
    expect(
      parsePresence(1, { ...base, cursor: { x: Infinity, y: 2 } })?.cursor,
    ).toBeUndefined();
    expect(parsePresence(1, { ...base, cursor: null })?.cursor).toBeUndefined();
    expect(parsePresence(1, { ...base })?.name).toBe("A");
  });

  it("drops a non-string editingCardId but keeps the presence", () => {
    const base = { user: { name: "A", color: "#fff" } };
    expect(
      parsePresence(1, { ...base, editingCardId: 9 })?.editingCardId,
    ).toBeUndefined();
    expect(
      parsePresence(1, { ...base, editingCardId: null })?.editingCardId,
    ).toBeUndefined();
  });

  it("truncates absurdly long names", () => {
    const presence = parsePresence(1, {
      user: { name: "x".repeat(10_000), color: "#fff" },
    });
    expect(presence?.name.length).toBeLessThanOrEqual(64);
  });
});

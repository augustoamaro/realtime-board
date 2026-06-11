import { describe, it, expect } from "vitest";
import { createRoomId, isValidRoomId } from "./room";

describe("room id", () => {
  it("creates ids that are valid and url-safe", () => {
    for (let i = 0; i < 50; i++) {
      const id = createRoomId();
      expect(id).toMatch(/^[0-9a-z]{10}$/);
      expect(isValidRoomId(id)).toBe(true);
    }
  });

  it("rejects empty, too long, or non-url-safe ids", () => {
    expect(isValidRoomId("")).toBe(false);
    expect(isValidRoomId("UPPER")).toBe(false);
    expect(isValidRoomId("has space")).toBe(false);
    expect(isValidRoomId("a".repeat(65))).toBe(false);
    expect(isValidRoomId("ok-room_1")).toBe(true);
  });
});

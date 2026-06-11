import { describe, it, expect, beforeEach } from "vitest";
import { USER_COLORS } from "@board/protocol";
import { getIdentity } from "./identity";

beforeEach(() => {
  window.localStorage.clear();
});

describe("getIdentity", () => {
  it("generates a name and a palette color", () => {
    const identity = getIdentity();
    expect(identity.name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(USER_COLORS).toContain(identity.color);
  });

  it("is stable across calls in the same browser", () => {
    const first = getIdentity();
    const second = getIdentity();
    expect(second).toEqual(first);
  });

  it("regenerates when the stored value is corrupted", () => {
    window.localStorage.setItem("board:identity", "{not json");
    const identity = getIdentity();
    expect(identity.name.length).toBeGreaterThan(0);
    // and the corrupted value was replaced with a usable one
    expect(getIdentity()).toEqual(identity);
  });
});

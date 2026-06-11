import { describe, it, expect } from "vitest";
import { USER_COLORS, pickColor } from "./colors";

describe("colors", () => {
  it("picks a color from the palette", () => {
    expect(USER_COLORS).toContain(pickColor("alice"));
  });

  it("is stable for the same seed", () => {
    expect(pickColor("alice")).toBe(pickColor("alice"));
  });

  it("spreads different seeds across the palette", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(pickColor(`seed-${i}`));
    expect(seen.size).toBeGreaterThan(1);
  });
});

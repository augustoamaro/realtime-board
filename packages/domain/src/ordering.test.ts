import { describe, it, expect } from "vitest";
import { orderBetween, firstOrder } from "./ordering";

describe("ordering", () => {
  it("first order sorts before a later append", () => {
    const a = firstOrder();
    const b = orderBetween(a, null);
    expect(a < b).toBe(true);
  });

  it("orderBetween produces a key strictly between neighbours", () => {
    const a = firstOrder();
    const c = orderBetween(a, null);
    const b = orderBetween(a, c);
    expect(a < b && b < c).toBe(true);
  });

  it("supports prepend (before first)", () => {
    const a = firstOrder();
    const before = orderBetween(null, a);
    expect(before < a).toBe(true);
  });

  it("keeps many sequential appends strictly increasing", () => {
    const keys: string[] = [firstOrder()];
    for (let i = 0; i < 100; i++) {
      keys.push(orderBetween(keys[keys.length - 1] ?? null, null));
    }
    const sorted = [...keys].sort();
    expect(keys).toEqual(sorted);
  });
});

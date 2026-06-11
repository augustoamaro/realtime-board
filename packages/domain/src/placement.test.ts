import { describe, it, expect } from "vitest";
import { compareByOrder, placeOrder, type Ordered } from "./placement";
import { firstOrder, orderBetween } from "./ordering";

function list(): Ordered[] {
  const a = firstOrder();
  const b = orderBetween(a, null);
  const c = orderBetween(b, null);
  return [
    { id: "a", order: a },
    { id: "b", order: b },
    { id: "c", order: c },
  ];
}

describe("placeOrder", () => {
  it("appends into an empty list with the canonical first key", () => {
    expect(placeOrder([], {})).toBe(firstOrder());
  });

  it("appends when no anchor is given", () => {
    const items = list();
    const key = placeOrder(items, {});
    expect(key > items[2]!.order).toBe(true);
  });

  it("places before an anchor", () => {
    const items = list();
    const key = placeOrder(items, { beforeId: "b" });
    expect(key > items[0]!.order && key < items[1]!.order).toBe(true);
  });

  it("places after an anchor", () => {
    const items = list();
    const key = placeOrder(items, { afterId: "a" });
    expect(key > items[0]!.order && key < items[1]!.order).toBe(true);
  });

  it("prepends when placing before the first item", () => {
    const items = list();
    const key = placeOrder(items, { beforeId: "a" });
    expect(key < items[0]!.order).toBe(true);
  });

  it("appends when placing after the last item", () => {
    const items = list();
    const key = placeOrder(items, { afterId: "c" });
    expect(key > items[2]!.order).toBe(true);
  });

  it("falls back to appending for unknown anchors", () => {
    const items = list();
    expect(placeOrder(items, { beforeId: "ghost" }) > items[2]!.order).toBe(true);
    expect(placeOrder(items, { afterId: "ghost" }) > items[2]!.order).toBe(true);
  });

  it("prefers beforeId when both anchors are given", () => {
    const items = list();
    const key = placeOrder(items, { beforeId: "a", afterId: "c" });
    expect(key < items[0]!.order).toBe(true);
  });
});

describe("compareByOrder", () => {
  it("orders by key, then by id for identical keys", () => {
    const key = firstOrder();
    const items: Ordered[] = [
      { id: "z", order: key },
      { id: "a", order: key },
    ];
    expect([...items].sort(compareByOrder).map((i) => i.id)).toEqual(["a", "z"]);
  });
});

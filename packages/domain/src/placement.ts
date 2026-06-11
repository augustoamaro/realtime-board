import { orderBetween } from "./ordering";

export interface Ordered {
  readonly id: string;
  readonly order: string;
}

/**
 * Total order over items by their fractional key, breaking ties by `id`.
 *
 * The tie-break matters for CRDT convergence: two peers appending concurrently
 * to the same empty list can generate the *same* fractional key. Ordering by id
 * (globally unique and identical on every peer) guarantees every peer derives
 * the exact same sequence, independent of map iteration order.
 */
export function compareByOrder(a: Ordered, b: Ordered): number {
  if (a.order < b.order) return -1;
  if (a.order > b.order) return 1;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

export interface Anchor {
  readonly beforeId?: string | undefined;
  readonly afterId?: string | undefined;
}

/**
 * Compute the order key for inserting an item into `sorted` (an order-sorted
 * list that must NOT include the item being placed).
 *
 * - `beforeId`: land immediately before that item.
 * - `afterId`: land immediately after that item.
 * - neither (or an unknown anchor): append to the end.
 */
export function placeOrder(sorted: ReadonlyArray<Ordered>, anchor: Anchor): string {
  if (anchor.beforeId !== undefined) {
    const index = sorted.findIndex((item) => item.id === anchor.beforeId);
    if (index >= 0) {
      const prev = sorted[index - 1]?.order ?? null;
      return orderBetween(prev, sorted[index]!.order);
    }
  }
  if (anchor.afterId !== undefined) {
    const index = sorted.findIndex((item) => item.id === anchor.afterId);
    if (index >= 0) {
      const next = sorted[index + 1]?.order ?? null;
      return orderBetween(sorted[index]!.order, next);
    }
  }
  const last = sorted[sorted.length - 1]?.order ?? null;
  return orderBetween(last, null);
}

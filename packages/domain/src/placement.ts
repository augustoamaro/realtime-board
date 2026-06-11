import { orderBetween } from "./ordering";

export interface Ordered {
  readonly id: string;
  readonly order: string;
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

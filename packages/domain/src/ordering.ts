import { generateKeyBetween } from "fractional-indexing";

/**
 * Fractional indexing keeps a totally-ordered list stable under concurrent
 * inserts and moves: instead of integer positions that must be renumbered, each
 * item carries a string key, and new items get a key generated *between* their
 * neighbours. Two peers inserting at the same spot produce different keys that
 * still sort deterministically, so the CRDT never has to move array elements.
 */

/** Order key for the first item in an empty list. */
export function firstOrder(): string {
  return generateKeyBetween(null, null);
}

/**
 * A key that sorts strictly between `before` and `after`.
 * Pass `null` for an open end: `orderBetween(null, x)` prepends, and
 * `orderBetween(x, null)` appends.
 */
export function orderBetween(before: string | null, after: string | null): string {
  return generateKeyBetween(before, after);
}

import type * as Y from "yjs";

/**
 * The board lives in two top-level Yjs maps, each keyed by entity id. Every
 * entity is itself a nested `Y.Map` so individual fields merge independently
 * (two peers editing different fields of the same card never clobber each
 * other). Field values are primitives (`string | number`).
 */
export type Fields = Y.Map<string | number>;

const COLUMNS_KEY = "columns";
const CARDS_KEY = "cards";

export function columnsMap(doc: Y.Doc): Y.Map<Fields> {
  return doc.getMap<Fields>(COLUMNS_KEY);
}

export function cardsMap(doc: Y.Doc): Y.Map<Fields> {
  return doc.getMap<Fields>(CARDS_KEY);
}

export function str(fields: Fields, key: string): string | undefined {
  const value = fields.get(key);
  return typeof value === "string" ? value : undefined;
}

export function num(fields: Fields, key: string): number | undefined {
  const value = fields.get(key);
  return typeof value === "number" ? value : undefined;
}

import { pickColor } from "@board/protocol";

export interface Identity {
  readonly name: string;
  readonly color: string;
}

const STORAGE_KEY = "board:identity";

const ADJECTIVES = [
  "Swift",
  "Calm",
  "Bright",
  "Bold",
  "Keen",
  "Lucid",
  "Brave",
  "Mellow",
];
const ANIMALS = [
  "Otter",
  "Falcon",
  "Lynx",
  "Heron",
  "Bison",
  "Marten",
  "Tapir",
  "Ibex",
];

function randomName(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  return `${adjective} ${animal}`;
}

/**
 * A stable, anonymous identity for this browser. Generated once and persisted
 * in localStorage so a returning user keeps the same name and color. Safe to
 * call during SSR (returns an ephemeral identity when storage is unavailable).
 */
export function getIdentity(): Identity {
  if (typeof window === "undefined") {
    const name = randomName();
    return { name, color: pickColor(name) };
  }
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as Partial<Identity>;
      if (parsed.name && parsed.color) {
        return { name: parsed.name, color: parsed.color };
      }
    } catch {
      // fall through and regenerate
    }
  }
  const name = randomName();
  const identity: Identity = { name, color: pickColor(name) };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
  return identity;
}

"use client";

import { usePresence } from "@/lib/presence";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function PresenceBar() {
  const { remote } = usePresence();
  if (remote.length === 0) return null;

  return (
    <ul className="presence" aria-label={`${remote.length} other people here`}>
      {remote.map((person) => (
        <li
          key={person.clientId}
          className="presence__avatar"
          style={{ backgroundColor: person.color }}
          title={person.name}
        >
          {initials(person.name)}
        </li>
      ))}
    </ul>
  );
}

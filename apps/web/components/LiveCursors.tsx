"use client";

import type { CursorPosition, Presence } from "@board/protocol";
import { useRemotePresences } from "@/lib/presence";

type PresenceWithCursor = Presence & { cursor: CursorPosition };

const hasCursor = (person: Presence): person is PresenceWithCursor =>
  person.cursor !== undefined;

/**
 * Remote cursors, positioned in board-content coordinates. Rendered inside the
 * scrolling board content so they track the same card/column as the user who
 * owns them, regardless of each viewer's scroll position. This is the only
 * component that subscribes to the per-tick presence snapshot.
 */
export function LiveCursors() {
  const remote = useRemotePresences();

  return (
    <div className="cursors" aria-hidden="true">
      {remote.filter(hasCursor).map((person) => (
        <div
          key={person.clientId}
          className="cursor"
          style={{
            transform: `translate(${person.cursor.x}px, ${person.cursor.y}px)`,
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path
              d="M3 2l11 5.5-4.6 1.4-1.9 4.4L3 2z"
              fill={person.color}
              stroke="white"
              strokeWidth="1"
            />
          </svg>
          <span className="cursor__name" style={{ backgroundColor: person.color }}>
            {person.name}
          </span>
        </div>
      ))}
    </div>
  );
}

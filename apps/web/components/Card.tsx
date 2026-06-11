"use client";

import { memo, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card as CardModel } from "@board/domain";
import { useBoardStore } from "@/lib/board-context";
import { useCardEditor, usePresenceActions } from "@/lib/presence";

function CardImpl({ card }: { card: CardModel }) {
  const store = useBoardStore();
  const { setEditing: announceEditing } = usePresenceActions();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.text);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: card.id,
      data: { type: "card", columnId: card.columnId },
    });

  // Subscribes per-card: re-renders only when THIS card's editor changes.
  const remoteEditor = useCardEditor(card.id);

  const startEditing = () => {
    setDraft(card.text);
    setEditing(true);
    announceEditing(card.id);
  };

  const commit = () => {
    setEditing(false);
    announceEditing(null);
    const text = draft.trim();
    if (text && text !== card.text) store.editCard(card.id, text);
  };

  const cancel = () => {
    setEditing(false);
    announceEditing(null);
    setDraft(card.text);
  };

  if (editing) {
    return (
      <textarea
        className="card__editor"
        autoFocus
        aria-label="Edit card"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            commit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancel();
          }
        }}
      />
    );
  }

  return (
    <article
      ref={setNodeRef}
      className="card"
      data-dragging={isDragging || undefined}
      data-remote-editing={remoteEditor ? true : undefined}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        ...(remoteEditor ? { boxShadow: `0 0 0 2px ${remoteEditor.color}` } : {}),
      }}
    >
      <button
        type="button"
        className="card__grip"
        aria-label={`Drag card: ${card.text}`}
        {...attributes}
        {...listeners}
      >
        <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
          <circle cx="2.5" cy="3" r="1.3" fill="currentColor" />
          <circle cx="7.5" cy="3" r="1.3" fill="currentColor" />
          <circle cx="2.5" cy="8" r="1.3" fill="currentColor" />
          <circle cx="7.5" cy="8" r="1.3" fill="currentColor" />
          <circle cx="2.5" cy="13" r="1.3" fill="currentColor" />
          <circle cx="7.5" cy="13" r="1.3" fill="currentColor" />
        </svg>
      </button>

      <button
        type="button"
        className="card__open"
        aria-label={`Edit card: ${card.text}`}
        onClick={startEditing}
        onDoubleClick={startEditing}
      >
        {card.text}
      </button>

      <button
        type="button"
        className="card__delete"
        aria-label="Delete card"
        onClick={() => store.removeCard(card.id)}
      >
        ×
      </button>

      {remoteEditor && (
        <span
          className="card__editing-tag"
          style={{ backgroundColor: remoteEditor.color }}
        >
          {remoteEditor.name} editing…
        </span>
      )}
    </article>
  );
}

/**
 * Board snapshots are rebuilt immutably on every change, so prop references
 * are always fresh; compare by value so editing one card doesn't re-render
 * every other card.
 */
export const Card = memo(
  CardImpl,
  (prev, next) =>
    prev.card.id === next.card.id &&
    prev.card.text === next.card.text &&
    prev.card.columnId === next.card.columnId &&
    prev.card.order === next.card.order,
);

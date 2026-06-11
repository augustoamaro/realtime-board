"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card as CardModel } from "@board/domain";
import { useBoardStore } from "@/lib/board-context";
import { usePresence } from "@/lib/presence";

export function Card({ card }: { card: CardModel }) {
  const store = useBoardStore();
  const { editorOf, setEditing: announceEditing } = usePresence();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.text);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: card.id,
      data: { type: "card", columnId: card.columnId },
    });

  const remoteEditor = editorOf(card.id);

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
      {...attributes}
      {...listeners}
      aria-roledescription="Draggable card"
    >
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

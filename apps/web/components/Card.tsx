"use client";

import { useState } from "react";
import type { Card as CardModel } from "@board/domain";
import { useBoardStore } from "@/lib/board-context";

export function Card({ card }: { card: CardModel }) {
  const store = useBoardStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.text);

  const startEditing = () => {
    setDraft(card.text);
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    const text = draft.trim();
    if (text && text !== card.text) store.editCard(card.id, text);
  };

  const cancel = () => {
    setEditing(false);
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
    <article className="card">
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
    </article>
  );
}

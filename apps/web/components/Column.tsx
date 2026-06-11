"use client";

import { useState } from "react";
import type { ColumnWithCards } from "@board/domain";
import { useBoardStore } from "@/lib/board-context";
import { Card } from "./Card";
import { AddCardForm } from "./AddCardForm";

export function Column({ column }: { column: ColumnWithCards }) {
  const store = useBoardStore();
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(column.title);

  const startRename = () => {
    setTitle(column.title);
    setRenaming(true);
  };

  const commitRename = () => {
    setRenaming(false);
    const next = title.trim();
    if (next && next !== column.title) store.renameColumn(column.id, next);
  };

  return (
    <section className="column" aria-label={`Column: ${column.title}`}>
      <header className="column__header">
        {renaming ? (
          <input
            className="column__title-input"
            autoFocus
            aria-label="Rename column"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitRename();
              } else if (event.key === "Escape") {
                event.preventDefault();
                setRenaming(false);
              }
            }}
          />
        ) : (
          <button type="button" className="column__title" onClick={startRename}>
            {column.title}
          </button>
        )}
        <span className="column__count">{column.cards.length}</span>
        <button
          type="button"
          className="column__delete"
          aria-label={`Delete column ${column.title}`}
          onClick={() => store.removeColumn(column.id)}
        >
          ×
        </button>
      </header>

      <div className="column__cards">
        {column.cards.map((card) => (
          <Card key={card.id} card={card} />
        ))}
      </div>

      <AddCardForm columnId={column.id} />
    </section>
  );
}

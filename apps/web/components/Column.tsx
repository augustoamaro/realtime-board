"use client";

import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { ColumnWithCards } from "@board/domain";
import { useBoardStore } from "@/lib/board-context";
import { Card } from "./Card";
import { AddCardForm } from "./AddCardForm";

export interface ColumnProps {
  column: ColumnWithCards;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}

export function Column({
  column,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
}: ColumnProps) {
  const store = useBoardStore();
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(column.title);

  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: "column", columnId: column.id },
  });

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
        <button
          type="button"
          className="column__move"
          aria-label={`Move column ${column.title} left`}
          disabled={!canMoveLeft}
          onClick={onMoveLeft}
        >
          ◀
        </button>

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
          className="column__move"
          aria-label={`Move column ${column.title} right`}
          disabled={!canMoveRight}
          onClick={onMoveRight}
        >
          ▶
        </button>

        <button
          type="button"
          className="column__delete"
          aria-label={`Delete column ${column.title}`}
          onClick={() => store.removeColumn(column.id)}
        >
          ×
        </button>
      </header>

      <div
        ref={setNodeRef}
        className="column__cards"
        data-over={isOver || undefined}
      >
        <SortableContext
          items={column.cards.map((card) => card.id)}
          strategy={verticalListSortingStrategy}
        >
          {column.cards.map((card) => (
            <Card key={card.id} card={card} />
          ))}
        </SortableContext>
      </div>

      <AddCardForm columnId={column.id} />
    </section>
  );
}

"use client";

import { useBoard } from "@/lib/board-context";
import { Column } from "./Column";
import { AddColumnForm } from "./AddColumnForm";

export function Board() {
  const board = useBoard();
  const isEmpty = board.columns.length === 0;

  return (
    <div className="board">
      {board.columns.map((column) => (
        <Column key={column.id} column={column} />
      ))}

      <div className="board__add">
        {isEmpty && (
          <p className="board__empty">
            This board is empty. Add your first column to get started.
          </p>
        )}
        <AddColumnForm />
      </div>
    </div>
  );
}

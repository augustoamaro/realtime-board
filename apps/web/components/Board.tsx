"use client";

import { useRef } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useBoard, useBoardStore } from "@/lib/board-context";
import { usePresenceActions } from "@/lib/presence";
import { Column } from "./Column";
import { AddColumnForm } from "./AddColumnForm";
import { LiveCursors } from "./LiveCursors";

const CURSOR_THROTTLE_MS = 40;

export function Board() {
  const board = useBoard();
  const store = useBoardStore();
  // Stable action handle: cursor broadcasts never re-render the board.
  const { setCursor } = usePresenceActions();
  const columns = board.columns;

  const boardRef = useRef<HTMLDivElement>(null);
  const lastCursorAt = useRef(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    if (activeData?.["type"] !== "card") return;

    const cardId = String(active.id);
    const toColumnId = String(overData?.["columnId"] ?? over.id);

    if (overData?.["type"] === "card") {
      const activeRect = active.rect.current.translated;
      const overRect = over.rect;
      const below =
        activeRect !== null &&
        activeRect.top + activeRect.height / 2 > overRect.top + overRect.height / 2;
      store.moveCard(
        below
          ? { cardId, toColumnId, afterCardId: String(over.id) }
          : { cardId, toColumnId, beforeCardId: String(over.id) },
      );
    } else {
      store.moveCard({ cardId, toColumnId });
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = boardRef.current;
    if (!element) return;
    const now = event.timeStamp;
    if (now - lastCursorAt.current < CURSOR_THROTTLE_MS) return;
    lastCursorAt.current = now;
    const rect = element.getBoundingClientRect();
    setCursor({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragEnd={handleDragEnd}
    >
      <div className="board-scroll">
        <div
          ref={boardRef}
          className="board"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setCursor(null)}
        >
          {columns.map((column, index) => (
            <Column
              key={column.id}
              column={column}
              canMoveLeft={index > 0}
              canMoveRight={index < columns.length - 1}
              onMoveLeft={() => {
                const prev = columns[index - 1];
                if (prev)
                  store.moveColumn({ columnId: column.id, beforeColumnId: prev.id });
              }}
              onMoveRight={() => {
                const next = columns[index + 1];
                if (next)
                  store.moveColumn({ columnId: column.id, afterColumnId: next.id });
              }}
            />
          ))}

          <div className="board__add">
            {columns.length === 0 && (
              <p className="board__empty">
                This board is empty. Add your first column to get started.
              </p>
            )}
            <AddColumnForm />
          </div>

          <LiveCursors />
        </div>
      </div>
    </DndContext>
  );
}

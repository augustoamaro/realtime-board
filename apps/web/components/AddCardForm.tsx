"use client";

import { useState } from "react";
import { useBoardStore } from "@/lib/board-context";

export function AddCardForm({ columnId }: { columnId: string }) {
  const store = useBoardStore();
  const [text, setText] = useState("");

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    store.addCard({ columnId, text: value });
    setText("");
  };

  return (
    <form
      className="add-card"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <textarea
        className="add-card__input"
        aria-label="New card text"
        placeholder="Add a card…"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <button type="submit" className="add-card__submit">
        Add card
      </button>
    </form>
  );
}

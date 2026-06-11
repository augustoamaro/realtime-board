"use client";

import { useState } from "react";
import { useBoardStore } from "@/lib/board-context";

export function AddColumnForm() {
  const store = useBoardStore();
  const [title, setTitle] = useState("");

  const submit = () => {
    const value = title.trim();
    if (!value) return;
    store.addColumn(value);
    setTitle("");
  };

  return (
    <form
      className="add-column"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <input
        className="add-column__input"
        aria-label="New column title"
        placeholder="Add a column…"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <button type="submit" className="add-column__submit">
        Add column
      </button>
    </form>
  );
}

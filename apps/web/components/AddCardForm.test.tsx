import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InMemoryBoardStore } from "@board/domain";
import { BoardProvider } from "@/lib/board-context";
import { AddCardForm } from "./AddCardForm";

function setup() {
  const store = new InMemoryBoardStore();
  const columnId = store.addColumn("To Do");
  render(
    <BoardProvider store={store}>
      <AddCardForm columnId={columnId} />
    </BoardProvider>,
  );
  return { store, columnId };
}

describe("AddCardForm", () => {
  it("adds a card with the trimmed text and clears the field", async () => {
    const { store, columnId } = setup();
    const add = vi.spyOn(store, "addCard");
    const input = screen.getByLabelText(/new card text/i);
    await userEvent.type(input, "  Ship it  {Enter}");
    expect(add).toHaveBeenCalledWith({ columnId, text: "Ship it" });
    expect(input).toHaveValue("");
  });

  it("ignores an empty submission", async () => {
    const { store } = setup();
    const add = vi.spyOn(store, "addCard");
    await userEvent.click(screen.getByRole("button", { name: /add card/i }));
    expect(add).not.toHaveBeenCalled();
  });
});

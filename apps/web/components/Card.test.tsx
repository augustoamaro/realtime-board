import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InMemoryBoardStore, type Card as CardModel } from "@board/domain";
import { BoardProvider } from "@/lib/board-context";
import { Card } from "./Card";

function setup() {
  const store = new InMemoryBoardStore();
  const columnId = store.addColumn("To Do");
  const cardId = store.addCard({ columnId, text: "Write the README" });
  const card = store
    .getSnapshot()
    .columns[0]!.cards.find((c) => c.id === cardId) as CardModel;
  render(
    <BoardProvider store={store}>
      <Card card={card} />
    </BoardProvider>,
  );
  return { store, card };
}

describe("Card", () => {
  it("renders the card text", () => {
    setup();
    expect(screen.getByText("Write the README")).toBeInTheDocument();
  });

  it("edits the text and commits on Enter", async () => {
    const { store, card } = setup();
    const edit = vi.spyOn(store, "editCard");
    await userEvent.click(screen.getByRole("button", { name: /edit card/i }));
    const editor = screen.getByRole("textbox", { name: /edit card/i });
    await userEvent.clear(editor);
    await userEvent.type(editor, "Polish the README{Enter}");
    expect(edit).toHaveBeenCalledWith(card.id, "Polish the README");
  });

  it("cancels editing on Escape without saving", async () => {
    const { store } = setup();
    const edit = vi.spyOn(store, "editCard");
    await userEvent.click(screen.getByRole("button", { name: /edit card/i }));
    const editor = screen.getByRole("textbox", { name: /edit card/i });
    await userEvent.type(editor, " changed{Escape}");
    expect(edit).not.toHaveBeenCalled();
    expect(screen.getByText("Write the README")).toBeInTheDocument();
  });

  it("deletes the card", async () => {
    const { store, card } = setup();
    const remove = vi.spyOn(store, "removeCard");
    await userEvent.click(screen.getByRole("button", { name: /delete card/i }));
    expect(remove).toHaveBeenCalledWith(card.id);
  });
});

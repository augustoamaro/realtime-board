import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

beforeEach(() => {
  push.mockClear();
});

describe("landing page", () => {
  it("creates a board and navigates to a valid room url", async () => {
    render(<Home />);
    await userEvent.click(screen.getByRole("button", { name: /create a board/i }));

    expect(push).toHaveBeenCalledTimes(1);
    const target = push.mock.calls[0]?.[0] as string;
    expect(target).toMatch(/^\/b\/[0-9a-z]{10}$/);
  });

  it("joins an existing board by id", async () => {
    render(<Home />);
    await userEvent.type(screen.getByLabelText(/join an existing board/i), "abcde12345");
    await userEvent.click(screen.getByRole("button", { name: /^join$/i }));

    expect(push).toHaveBeenCalledWith("/b/abcde12345");
  });

  it("ignores an invalid board id on join", async () => {
    render(<Home />);
    await userEvent.type(screen.getByLabelText(/join an existing board/i), "NOT VALID");
    await userEvent.click(screen.getByRole("button", { name: /^join$/i }));

    expect(push).not.toHaveBeenCalled();
  });
});

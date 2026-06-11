import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConnectionStatus } from "./ConnectionStatus";

describe("ConnectionStatus", () => {
  it("shows a live label when online", () => {
    render(<ConnectionStatus status="online" />);
    expect(screen.getByRole("status")).toHaveTextContent(/live/i);
  });

  it("explains that offline changes are saved locally", () => {
    render(<ConnectionStatus status="offline" />);
    expect(screen.getByRole("status")).toHaveTextContent(/saved locally/i);
  });

  it("exposes the status for styling and assistive tech", () => {
    render(<ConnectionStatus status="connecting" />);
    expect(screen.getByRole("status")).toHaveAttribute("data-status", "connecting");
  });
});

import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import ErrorPopup from "@client/components/common/ErrorPopup";

describe("ErrorPopup Component", () => {
  it("renders null initially when no error event has been dispatched", () => {
    const { container } = render(<ErrorPopup />);
    expect(container.firstChild).toBeNull();
  });

  it("opens modal and displays error details when app:error custom event is dispatched", () => {
    render(<ErrorPopup />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("app:error", {
          detail: {
            errorId: "ERR-999-ABCD",
            message: "Failed to connect to billing server",
            status: 500,
            url: "/api/bills",
          },
        })
      );
    });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Server Error Encountered")).toBeInTheDocument();
    expect(screen.getByText("Failed to connect to billing server")).toBeInTheDocument();
    expect(screen.getByText("ERR-999-ABCD")).toBeInTheDocument();
    expect(screen.getByText("Copy Code")).toBeInTheDocument();
  });

  it("ignores 4xx validation or client errors and does not open modal", () => {
    const { container } = render(<ErrorPopup />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("app:error", {
          detail: {
            errorId: "ERR-400-VALIDATION",
            message: "Validation failed",
            status: 400,
          },
        })
      );
    });

    expect(container.firstChild).toBeNull();
  });

  it("handles copy code click and closes modal on close button click for 5xx errors", async () => {
    const writeTextMock = vi.fn().mockResolvedValue();
    Object.assign(navigator, {
      clipboard: { writeText: writeTextMock },
    });

    render(<ErrorPopup />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent("app:error", {
          detail: {
            errorId: "ERR-123-EFGH",
            message: "Internal server crash",
            status: 500,
          },
        })
      );
    });

    const copyBtn = screen.getByRole("button", { name: /Copy Code/i });
    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(writeTextMock).toHaveBeenCalledWith("ERR-123-EFGH");
    expect(screen.getByText(/Copied/i)).toBeInTheDocument();

    const closeBtn = screen.getByLabelText("Close error modal");
    fireEvent.click(closeBtn);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ErrorBoundary from "@client/components/common/ErrorBoundary";

function ProblematicComponent({ shouldThrow }) {
  if (shouldThrow) {
    throw new Error("Deliberate Test Crash in Component");
  }
  return <div>Normal Functional Component</div>;
}

describe("ErrorBoundary Component", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("renders normal children when no error occurs", () => {
    render(
      <ErrorBoundary>
        <ProblematicComponent shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Normal Functional Component")).toBeInTheDocument();
  });

  it("catches error thrown by child and displays fallback UI with error ID", () => {
    render(
      <ErrorBoundary>
        <ProblematicComponent shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText("Oops! Something went wrong")).toBeInTheDocument();
    expect(screen.getByText(/Please quote the reference code below to support/i)).toBeInTheDocument();
    expect(screen.getByText("Copy")).toBeInTheDocument();
  });

  it("handles copy button click and copies errorId to clipboard", async () => {
    const writeTextMock = vi.fn().mockResolvedValue();
    Object.assign(navigator, {
      clipboard: { writeText: writeTextMock },
    });

    render(
      <ErrorBoundary>
        <ProblematicComponent shouldThrow={true} />
      </ErrorBoundary>
    );

    const copyBtn = screen.getByText("Copy");
    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(writeTextMock).toHaveBeenCalled();
    expect(screen.getByText("✓ Copied")).toBeInTheDocument();
  });
});

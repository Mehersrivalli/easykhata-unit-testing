import { render, screen, act, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ToastProvider, useToast } from "@client/context/ToastContext";

function TestToastConsumer() {
  const toast = useToast();

  return (
    <div>
      <button onClick={() => toast.success("Success Action Done!")}>
        Trigger Success
      </button>
      <button onClick={() => toast.error("Error Problem Occurred!")}>
        Trigger Error
      </button>
      <button onClick={() => toast.warning("Warning Caution Notice!")}>
        Trigger Warning
      </button>
      <button onClick={() => toast.info("Info Informational Note!")}>
        Trigger Info
      </button>
      <button onClick={() => toast.dismiss("manual-id")}>
        Dismiss Unknown
      </button>
    </div>
  );
}

describe("ToastContext & ToastProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("renders toasts when success, error, warning, and info are triggered", () => {
    render(
      <ToastProvider>
        <TestToastConsumer />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText("Trigger Success"));
    expect(screen.getByText("Success Action Done!")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Trigger Error"));
    expect(screen.getByText("Error Problem Occurred!")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Trigger Warning"));
    expect(screen.getByText("Warning Caution Notice!")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Trigger Info"));
    expect(screen.getByText("Info Informational Note!")).toBeInTheDocument();
  });

  it("automatically removes toast after specified duration", () => {
    render(
      <ToastProvider>
        <TestToastConsumer />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText("Trigger Success"));
    expect(screen.getByText("Success Action Done!")).toBeInTheDocument();

    // Fast-forward beyond default 3500ms duration
    act(() => {
      vi.advanceTimersByTime(3600);
    });

    expect(screen.queryByText("Success Action Done!")).not.toBeInTheDocument();
  });

  it("allows manual dismissal of toast by clicking close button", () => {
    render(
      <ToastProvider>
        <TestToastConsumer />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText("Trigger Warning"));
    expect(screen.getByText("Warning Caution Notice!")).toBeInTheDocument();

    // Click close/dismiss button on toast
    const closeBtn = screen.getByLabelText("Close notification");
    fireEvent.click(closeBtn);

    expect(screen.queryByText("Warning Caution Notice!")).not.toBeInTheDocument();
  });

  it("provides safe fallback methods when used outside ToastProvider", () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    function FallbackConsumer() {
      const toast = useToast();
      return (
        <div>
          <button onClick={() => toast.success("Outside Provider Success")}>
            Fallback Success
          </button>
          <button onClick={() => toast.error("Outside Provider Error")}>
            Fallback Error
          </button>
        </div>
      );
    }

    render(<FallbackConsumer />);

    fireEvent.click(screen.getByText("Fallback Success"));
    expect(consoleSpy).toHaveBeenCalledWith("[Toast Success]", "Outside Provider Success");

    fireEvent.click(screen.getByText("Fallback Error"));
    expect(errorSpy).toHaveBeenCalledWith("[Toast Error]", "Outside Provider Error");

    consoleSpy.mockRestore();
    errorSpy.mockRestore();
  });
});

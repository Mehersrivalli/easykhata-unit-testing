import { render, screen, act, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  InstallPromptProvider,
  useInstallPrompt,
} from "@client/context/InstallPromptContext";

function TestInstallConsumer() {
  const {
    showPrompt,
    isInstalled,
    isInstalling,
    canInstall,
    handleInstall,
    handleDismiss,
    triggerPromptManually,
  } = useInstallPrompt();

  return (
    <div>
      <span data-testid="show-prompt">{String(showPrompt)}</span>
      <span data-testid="is-installed">{String(isInstalled)}</span>
      <span data-testid="is-installing">{String(isInstalling)}</span>
      <span data-testid="can-install">{String(canInstall)}</span>
      <button onClick={triggerPromptManually}>Trigger Manually</button>
      <button onClick={() => handleDismiss(2)}>Dismiss 2 Hours</button>
      <button onClick={handleInstall}>Install App</button>
    </div>
  );
}

describe("InstallPromptContext & InstallPromptProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("handles beforeinstallprompt event and shows prompt after timeout", () => {
    render(
      <InstallPromptProvider>
        <TestInstallConsumer />
      </InstallPromptProvider>
    );

    const mockEvent = new Event("beforeinstallprompt");
    mockEvent.preventDefault = vi.fn();

    act(() => {
      window.dispatchEvent(mockEvent);
    });

    expect(mockEvent.preventDefault).toHaveBeenCalled();

    // Fast forward timer to 1500ms
    act(() => {
      vi.advanceTimersByTime(1600);
    });

    expect(screen.getByTestId("show-prompt").textContent).toBe("true");
  });

  it("handleDismiss hides prompt and writes dismissed-until timestamp to localStorage", () => {
    render(
      <InstallPromptProvider>
        <TestInstallConsumer />
      </InstallPromptProvider>
    );

    fireEvent.click(screen.getByText("Trigger Manually"));
    expect(screen.getByTestId("show-prompt").textContent).toBe("true");

    fireEvent.click(screen.getByText("Dismiss 2 Hours"));
    expect(screen.getByTestId("show-prompt").textContent).toBe("false");
    expect(localStorage.getItem("pwa-prompt-dismissed-until")).toBeTruthy();
  });

  it("handleInstall executes browser prompt and updates state when accepted", async () => {
    const promptMock = vi.fn().mockResolvedValue();
    const mockChoice = Promise.resolve({ outcome: "accepted" });

    render(
      <InstallPromptProvider>
        <TestInstallConsumer />
      </InstallPromptProvider>
    );

    const mockEvent = new Event("beforeinstallprompt");
    mockEvent.prompt = promptMock;
    mockEvent.userChoice = mockChoice;
    mockEvent.preventDefault = vi.fn();

    act(() => {
      window.dispatchEvent(mockEvent);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("Install App"));
    });

    expect(promptMock).toHaveBeenCalled();
    expect(screen.getByTestId("is-installed").textContent).toBe("true");
    expect(screen.getByTestId("can-install").textContent).toBe("false");
  });

  it("handles appinstalled event by marking app as installed", () => {
    render(
      <InstallPromptProvider>
        <TestInstallConsumer />
      </InstallPromptProvider>
    );

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(screen.getByTestId("is-installed").textContent).toBe("true");
    expect(screen.getByTestId("show-prompt").textContent).toBe("false");
  });

  it("useInstallPrompt provides default fallback when used outside provider", () => {
    function FallbackConsumer() {
      const prompt = useInstallPrompt();
      return <div data-testid="can-install-fallback">{String(prompt.canInstall)}</div>;
    }

    render(<FallbackConsumer />);
    expect(screen.getByTestId("can-install-fallback").textContent).toBe("true");
  });
});

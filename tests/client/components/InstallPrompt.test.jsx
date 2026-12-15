import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import InstallPrompt from "c:/Users/sriva/easy-khata/client/src/components/common/InstallPrompt.jsx";
import * as useInstallPromptModule from "c:/Users/sriva/easy-khata/client/src/hooks/useInstallPrompt";

describe("InstallPrompt Component", () => {
  const mockHandleInstall = vi.fn();
  const mockHandleDismiss = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(useInstallPromptModule, "useInstallPrompt").mockReturnValue({
      showPrompt: true,
      installPrompt: { prompt: vi.fn() },
      handleInstall: mockHandleInstall,
      handleDismiss: mockHandleDismiss,
      isIOS: false,
      isInstalling: false,
    });
  });

  it("returns null if showPrompt is false", () => {
    vi.spyOn(useInstallPromptModule, "useInstallPrompt").mockReturnValue({
      showPrompt: false,
      installPrompt: null,
      handleInstall: mockHandleInstall,
      handleDismiss: mockHandleDismiss,
      isIOS: false,
      isInstalling: false,
    });

    const { container } = render(<InstallPrompt />);
    expect(container.firstChild).toBeNull();
  });

  it("renders PWA header and direct installation steps when prompt is visible", () => {
    render(<InstallPrompt />);

    expect(screen.getByRole("heading", { name: /Install Easy Khata/i })).toBeInTheDocument();
    expect(screen.getByText(/Instant access, faster performance & works offline/i)).toBeInTheDocument();
    expect(screen.getByText(/Click "Install Now" below/i)).toBeInTheDocument();
    expect(screen.getByText(/Or look for the Install icon in your browser address bar/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirm installation in the browser prompt/i)).toBeInTheDocument();
  });

  it("handles dismissing the prompt via close icon and Maybe Later", () => {
    const { container } = render(<InstallPrompt />);

    // Click close icon
    const closeBtn = screen.getByRole("button", { name: /Close install prompt/i });
    fireEvent.click(closeBtn);
    expect(mockHandleDismiss).toHaveBeenCalledWith(2);

    // Click Maybe Later button
    const laterBtn = screen.getByRole("button", { name: /Maybe Later/i });
    fireEvent.click(laterBtn);
    expect(mockHandleDismiss).toHaveBeenCalledWith(4);

    // Click overlay backdrop
    const overlay = container.querySelector(".install-prompt-overlay");
    fireEvent.click(overlay);
    expect(mockHandleDismiss).toHaveBeenCalledWith(24);
  });

  it("displays direct steps without requiring toggle click", () => {
    render(<InstallPrompt />);

    expect(screen.getByText(/Click "Install Now" below/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirm installation in the browser prompt/i)).toBeInTheDocument();
  });

  it("displays iOS bottom sheet instructions when isIOS is true", () => {
    vi.spyOn(useInstallPromptModule, "useInstallPrompt").mockReturnValue({
      showPrompt: true,
      installPrompt: null,
      handleInstall: mockHandleInstall,
      handleDismiss: mockHandleDismiss,
      isIOS: true,
      isInstalling: false,
    });

    render(<InstallPrompt />);

    expect(screen.getByRole("heading", { name: /Install Easy Khata/i })).toBeInTheDocument();
    expect(screen.getByText(/Install on iPhone\/iPad for instant access & offline use/i)).toBeInTheDocument();
    expect(screen.getByText(/in Safari's toolbar/i)).toBeInTheDocument();
    expect(screen.getByText(/Add to Home Screen/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Got It/i })).toBeInTheDocument();
  });

  it("triggers handleInstall when Install Now button is clicked", () => {
    render(<InstallPrompt />);

    const installBtn = screen.getByRole("button", { name: /Install Now/i });
    fireEvent.click(installBtn);

    expect(mockHandleInstall).toHaveBeenCalledTimes(1);
  });

  it("disables buttons and shows installing state when isInstalling is true", () => {
    vi.spyOn(useInstallPromptModule, "useInstallPrompt").mockReturnValue({
      showPrompt: true,
      installPrompt: { prompt: vi.fn() },
      handleInstall: mockHandleInstall,
      handleDismiss: mockHandleDismiss,
      isIOS: false,
      isInstalling: true,
    });

    render(<InstallPrompt />);

    expect(screen.getByRole("button", { name: /Installing.../i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Maybe Later/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Close install prompt/i })).toBeDisabled();
  });
});

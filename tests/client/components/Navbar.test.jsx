import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Navbar from "@client/components/layout/Navbar";
import * as AuthContextModule from "@client/context/AuthContext";
import * as InstallPromptModule from "@client/hooks/useInstallPrompt";

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe("Navbar Component", () => {
  it("renders brand 'Easy Khata' and 'Admin' role badge for flty_admin", () => {
    const logoutMock = vi.fn();
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "System Admin", role: "flty_admin" },
      logout: logoutMock,
    });
    vi.spyOn(InstallPromptModule, "useInstallPrompt").mockReturnValue({
      canInstall: true,
      isInstalled: false,
      triggerPromptManually: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Navbar onMenuToggle={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Easy Khata" })).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Install/i })).toBeInTheDocument();
  });

  it("renders user name and 'Shop' badge for salesperson role", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Downtown Store", role: "salesperson" },
      logout: vi.fn(),
    });
    vi.spyOn(InstallPromptModule, "useInstallPrompt").mockReturnValue({
      canInstall: false,
      isInstalled: true,
      triggerPromptManually: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Navbar onMenuToggle={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Downtown Store" })).toBeInTheDocument();
    expect(screen.getByText("Shop")).toBeInTheDocument();
    expect(screen.queryByTitle("Install Easy Khata App")).not.toBeInTheDocument();
  });

  it("handles logout click: calls logout() and navigates to /", () => {
    const logoutMock = vi.fn();
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Accountant", role: "finance_admin" },
      logout: logoutMock,
    });
    vi.spyOn(InstallPromptModule, "useInstallPrompt").mockReturnValue({
      canInstall: false,
      isInstalled: true,
      triggerPromptManually: vi.fn(),
    });

    render(
      <MemoryRouter>
        <Navbar onMenuToggle={vi.fn()} />
      </MemoryRouter>
    );

    const logoutBtn = screen.getByRole("button", { name: "Logout" });
    fireEvent.click(logoutBtn);

    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith("/", { replace: true });
  });

  it("calls onMenuToggle when menu hamburger button is clicked", () => {
    const toggleMock = vi.fn();
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Admin", role: "flty_admin" },
      logout: vi.fn(),
    });

    const { container } = render(
      <MemoryRouter>
        <Navbar onMenuToggle={toggleMock} />
      </MemoryRouter>
    );

    const menuBtn = container.querySelector(".menu-toggle");
    fireEvent.click(menuBtn);

    expect(toggleMock).toHaveBeenCalledTimes(1);
  });
});

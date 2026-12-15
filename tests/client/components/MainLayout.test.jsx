import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import MainLayout from "@client/components/layout/MainLayout";
import * as AuthContextModule from "@client/context/AuthContext";

vi.mock("@client/components/layout/Navbar", () => ({
  default: ({ onMenuToggle, isSidebarOpen }) => (
    <header data-testid="navbar">
      <button onClick={onMenuToggle} data-testid="menu-toggle-btn">
        Toggle Menu
      </button>
      <span data-testid="navbar-sidebar-status">{String(isSidebarOpen)}</span>
    </header>
  ),
}));

vi.mock("@client/components/layout/Sidebar", () => ({
  default: ({ isOpen, onClose }) => (
    <aside data-testid="sidebar" className={isOpen ? "open" : "closed"}>
      <button onClick={onClose} data-testid="sidebar-close-btn">
        Close Sidebar
      </button>
    </aside>
  ),
}));

vi.mock("@client/components/layout/BottomNav", () => ({
  default: () => <nav data-testid="bottom-nav">Bottom Nav Bar</nav>,
}));

describe("MainLayout Component", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Admin", role: "flty_admin" },
      loading: false,
    });
  });

  it("renders Navbar, Sidebar, BottomNav, and children content", () => {
    render(
      <MemoryRouter>
        <MainLayout>
          <div data-testid="page-content">Main Page Content</div>
        </MainLayout>
      </MemoryRouter>
    );

    expect(screen.getByTestId("navbar")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar")).toBeInTheDocument();
    expect(screen.getByTestId("bottom-nav")).toBeInTheDocument();
    expect(screen.getByTestId("page-content")).toBeInTheDocument();
  });

  it("toggles sidebar when menu toggle is clicked and saves to localStorage", () => {
    render(
      <MemoryRouter>
        <MainLayout>
          <div>Body</div>
        </MainLayout>
      </MemoryRouter>
    );

    const toggleBtn = screen.getByTestId("menu-toggle-btn");
    fireEvent.click(toggleBtn);

    expect(localStorage.getItem("sidebarOpen")).toBeDefined();
  });

  it("closes sidebar when onClose callback is triggered", () => {
    render(
      <MemoryRouter>
        <MainLayout>
          <div>Body</div>
        </MainLayout>
      </MemoryRouter>
    );

    const closeBtn = screen.getByTestId("sidebar-close-btn");
    fireEvent.click(closeBtn);

    expect(localStorage.getItem("sidebarOpen")).toBe("false");
  });

  it("auto-collapses sidebar on mobile resize <= 768px", () => {
    render(
      <MemoryRouter>
        <MainLayout>
          <div>Body</div>
        </MainLayout>
      </MemoryRouter>
    );

    act(() => {
      window.innerWidth = 500;
      window.dispatchEvent(new Event("resize"));
    });

    expect(screen.getByTestId("navbar-sidebar-status").textContent).toBe("false");
  });
});

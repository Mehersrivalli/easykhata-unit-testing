import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Sidebar from "@client/components/layout/Sidebar";
import * as AuthContextModule from "@client/context/AuthContext";

describe("Sidebar Navigation Drawer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders admin navigation items, user avatar initials, and Admin badge", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Rajesh Kumar", role: "flty_admin" },
    });

    render(
      <MemoryRouter>
        <Sidebar isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText("RK")).toBeInTheDocument();
    expect(screen.getByText("Rajesh Kumar")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Dashboard|Home/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Shop$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Customers/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Products/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Orders/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Reports/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Audit Logs/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Settings/i })).toBeInTheDocument();
  });

  it("renders salesperson navigation items and Shop badge", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Express Store", role: "salesperson" },
    });

    render(
      <MemoryRouter>
        <Sidebar isOpen={true} onClose={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText("ES")).toBeInTheDocument();
    expect(screen.getByText("Express Store")).toBeInTheDocument();
    expect(screen.getByText("Shop")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Dashboard|Home/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Orders/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Shop Report/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Settings/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Audit Logs/i })).not.toBeInTheDocument();
  });

  it("calls onClose when close button ✕ or overlay is clicked", () => {
    const closeMock = vi.fn();
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Admin", role: "flty_admin" },
    });

    const { container } = render(
      <MemoryRouter>
        <Sidebar isOpen={true} onClose={closeMock} />
      </MemoryRouter>
    );

    const closeBtn = screen.getByRole("button", { name: "✕" });
    fireEvent.click(closeBtn);
    expect(closeMock).toHaveBeenCalledTimes(1);

    const overlay = container.querySelector(".sidebar-overlay");
    expect(overlay).toBeInTheDocument();
    fireEvent.click(overlay);
    expect(closeMock).toHaveBeenCalledTimes(2);
  });
});

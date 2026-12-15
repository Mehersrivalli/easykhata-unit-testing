import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import BottomNav from "@client/components/layout/BottomNav";
import { AuthProvider } from "@client/context/AuthContext";
import "@client/i18n/i18n";

// Mock useAuth to provide an admin user
vi.mock("@client/context/AuthContext", async () => {
  const actual = await vi.importActual("@client/context/AuthContext");
  return {
    ...actual,
    useAuth: () => ({
      user: { _id: "admin-1", name: "Super Admin", role: "flty_admin" },
      logout: vi.fn(),
    }),
  };
});

describe("BottomNav Component & More Menu", () => {
  it("renders 4 primary items on bottom bar and a More button", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <BottomNav />
      </MemoryRouter>
    );

    expect(screen.getByText(/Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Orders/i)).toBeInTheDocument();
    expect(screen.getByText(/Customers/i)).toBeInTheDocument();
    expect(screen.getByText(/Products/i)).toBeInTheDocument();
    expect(screen.getByText(/More/i)).toBeInTheDocument();
  });

  it("More menu contains exactly Shop, Shop Report, Reports, Audit Logs, Settings, Install App, Logout, and NO Expenses or Purchase Orders", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <BottomNav />
      </MemoryRouter>
    );

    // Open More popup
    await user.click(screen.getByText(/More/i));

    // Verify presence of expected items
    expect(screen.getByText("Shop")).toBeInTheDocument();
    expect(screen.getByText("Shop Report")).toBeInTheDocument();
    expect(screen.getByText("Reports")).toBeInTheDocument();
    expect(screen.getByText("Audit Logs")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText(/Install App/i)).toBeInTheDocument();
    expect(screen.getByText(/Logout/i)).toBeInTheDocument();

    // Verify absence of Expenses and Purchase Orders
    expect(screen.queryByText(/Expenses/i)).toBeNull();
    expect(screen.queryByText(/Purchase Orders/i)).toBeNull();
  });
});

import React from "react";
import { describe, test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Dashboard from "@client/pages/dashboard/Dashboard";

let mockUser = { id: "u1", role: "salesperson" };

vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: mockUser,
  }),
}));

vi.mock("@client/components/dashboard/SalesDashboard", () => ({
  default: ({ user }) => <div data-testid="sales-dashboard">Sales Dashboard for {user?.name || "User"}</div>,
}));

vi.mock("@client/components/dashboard/AdminDashboard", () => ({
  default: ({ user }) => <div data-testid="admin-dashboard">Admin Dashboard for {user?.name || "Admin"}</div>,
}));

describe("Dashboard Page Router Component", () => {
  test("renders SalesDashboard and footer when user role is salesperson", () => {
    mockUser = { id: "u1", name: "Ramesh", role: "salesperson" };
    render(<Dashboard />);

    expect(screen.getByTestId("sales-dashboard")).toHaveTextContent("Sales Dashboard for Ramesh");
    expect(screen.queryByTestId("admin-dashboard")).not.toBeInTheDocument();
    expect(screen.getByText(/Made with/i)).toHaveTextContent("Made with ❤️ by FLTY");
  });

  test("renders AdminDashboard when user role is flty_admin or finance_admin", () => {
    mockUser = { id: "u2", name: "Suresh Admin", role: "flty_admin" };
    render(<Dashboard />);

    expect(screen.getByTestId("admin-dashboard")).toHaveTextContent("Admin Dashboard for Suresh Admin");
    expect(screen.queryByTestId("sales-dashboard")).not.toBeInTheDocument();
  });
});

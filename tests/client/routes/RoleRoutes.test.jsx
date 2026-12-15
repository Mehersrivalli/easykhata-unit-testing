import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import RoleRoutes from "@client/routes/RoleRoutes";
import * as AuthContextModule from "@client/context/AuthContext";

describe("RoleRoutes Guard", () => {
  it("renders LoadingSpinner when loading is true", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: true,
    });

    render(
      <MemoryRouter initialEntries={["/admin-only"]}>
        <RoleRoutes allowedRoles={["flty_admin"]}>
          <div>Admin Only Section</div>
        </RoleRoutes>
      </MemoryRouter>
    );

    expect(screen.getByText("Loading permissions...")).toBeInTheDocument();
  });

  it("redirects unauthenticated user to /", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/admin-only"]}>
        <Routes>
          <Route
            path="/admin-only"
            element={
              <RoleRoutes allowedRoles={["flty_admin"]}>
                <div>Admin Content</div>
              </RoleRoutes>
            }
          />
          <Route path="/" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText("Admin Content")).not.toBeInTheDocument();
    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("renders children when user role matches allowedRoles", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Finance User", role: "finance_admin" },
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/reports"]}>
        <RoleRoutes allowedRoles={["flty_admin", "finance_admin"]}>
          <div>Revenue Reports Accessible</div>
        </RoleRoutes>
      </MemoryRouter>
    );

    expect(screen.getByText("Revenue Reports Accessible")).toBeInTheDocument();
  });

  it("redirects to /dashboard when user role is not allowed", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Shop Staff", role: "salesperson" },
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/admin-panel"]}>
        <Routes>
          <Route
            path="/admin-panel"
            element={
              <RoleRoutes allowedRoles={["flty_admin"]}>
                <div>Admin Secret Panel</div>
              </RoleRoutes>
            }
          />
          <Route path="/dashboard" element={<div>Dashboard Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText("Admin Secret Panel")).not.toBeInTheDocument();
    expect(screen.getByText("Dashboard Home")).toBeInTheDocument();
  });
});

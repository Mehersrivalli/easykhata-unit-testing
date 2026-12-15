import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PublicRoutes from "@client/routes/PublicRoutes";
import * as AuthContextModule from "@client/context/AuthContext";

describe("PublicRoutes Guard", () => {
  it("renders LoadingSpinner when loading is true", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: true,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <PublicRoutes>
          <div>Public Login Form</div>
        </PublicRoutes>
      </MemoryRouter>
    );

    expect(screen.getByText("Loading application...")).toBeInTheDocument();
  });

  it("renders children when user is not logged in", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <PublicRoutes>
          <div>Public Login Form</div>
        </PublicRoutes>
      </MemoryRouter>
    );

    expect(screen.getByText("Public Login Form")).toBeInTheDocument();
  });

  it("redirects logged-in user to /dashboard when no from state is provided", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Salesperson 1", role: "salesperson" },
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <PublicRoutes>
                <div>Public Login Form</div>
              </PublicRoutes>
            }
          />
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText("Public Login Form")).not.toBeInTheDocument();
    expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
  });

  it("redirects logged-in user to location.state.from path when supplied", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Salesperson 1", role: "salesperson" },
      loading: false,
    });

    render(
      <MemoryRouter
        initialEntries={[
          { pathname: "/", state: { from: { pathname: "/bills" } } },
        ]}
      >
        <Routes>
          <Route
            path="/"
            element={
              <PublicRoutes>
                <div>Public Login Form</div>
              </PublicRoutes>
            }
          />
          <Route path="/bills" element={<div>Bills List Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Bills List Page")).toBeInTheDocument();
  });
});

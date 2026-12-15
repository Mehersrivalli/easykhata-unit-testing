import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PrivateRoutes from "@client/routes/PrivateRoutes";
import * as AuthContextModule from "@client/context/AuthContext";

describe("PrivateRoutes Guard", () => {
  it("renders LoadingSpinner when loading is true", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: true,
    });

    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <PrivateRoutes>
          <div>Protected Content</div>
        </PrivateRoutes>
      </MemoryRouter>
    );

    expect(screen.getByText("Loading application...")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("renders children when authenticated user exists", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Test Admin", role: "flty_admin" },
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/protected"]}>
        <PrivateRoutes>
          <div>Protected Dashboard</div>
        </PrivateRoutes>
      </MemoryRouter>
    );

    expect(screen.getByText("Protected Dashboard")).toBeInTheDocument();
  });

  it("redirects unauthenticated user to / with location state", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <PrivateRoutes>
                <div>Private Area</div>
              </PrivateRoutes>
            }
          />
          <Route path="/" element={<div>Login Page Landing</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText("Private Area")).not.toBeInTheDocument();
    expect(screen.getByText("Login Page Landing")).toBeInTheDocument();
  });
});

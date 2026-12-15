import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import AppRoutes from "@client/routes/AppRoutes";
import * as AuthContextModule from "@client/context/AuthContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@client/pages/auth/Login", () => ({
  default: () => <div data-testid="login-page">Mock Login Page</div>,
}));

vi.mock("@client/pages/dashboard/Dashboard", () => ({
  default: () => <div data-testid="dashboard-page">Mock Dashboard Page</div>,
}));

vi.mock("@client/components/layout/MainLayout", () => ({
  default: ({ children }) => <div data-testid="main-layout">{children}</div>,
}));

describe("AppRoutes Component", () => {
  let queryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    window.history.pushState({}, "", "/");
  });

  it("renders PublicRoutes and Login page at root path / for unauthenticated user", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      loading: false,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AppRoutes />
      </QueryClientProvider>
    );

    expect(screen.getByTestId("login-page")).toBeInTheDocument();
  });

  it("redirects authenticated user from / to /dashboard inside MainLayout", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Admin Boss", role: "flty_admin" },
      loading: false,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AppRoutes />
      </QueryClientProvider>
    );

    expect(screen.getByTestId("main-layout")).toBeInTheDocument();
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
  });
});

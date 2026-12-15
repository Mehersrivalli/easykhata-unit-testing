import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "@client/context/AuthContext";
import api from "@client/api/client";

// Consumer component to test context hook
function TestConsumer() {
  const { user, loading, login, logout, updateProfileState } = useAuth();

  if (loading) return <div>Loading Auth...</div>;

  return (
    <div>
      <div data-testid="user-name">{user ? user.name : "Guest"}</div>
      <div data-testid="user-role">{user ? user.role : "None"}</div>
      <button
        onClick={() =>
          login("9876543210", "password123", "salesperson").catch(() => {})
        }
      >
        Trigger Login
      </button>
      <button onClick={() => logout()}>Trigger Logout</button>
      <button onClick={() => updateProfileState({ name: "Updated Name" })}>
        Update Profile
      </button>
    </div>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("restores user session from storage when valid token is present", async () => {
    localStorage.setItem("authToken", "valid_test_token_123");

    vi.spyOn(api, "get").mockImplementation((url) => {
      if (url === "/auth/verify") {
        return Promise.resolve({
          data: {
            user: { _id: "u1", name: "Restored User", role: "flty_admin" },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Restored User");
      expect(screen.getByTestId("user-role").textContent).toBe("flty_admin");
    });
  });

  it("clears stored token when /auth/verify rejects with 401", async () => {
    localStorage.setItem("authToken", "expired_token");

    vi.spyOn(api, "get").mockImplementation((url) => {
      if (url === "/auth/verify") {
        const error = new Error("Unauthorized");
        error.response = { status: 401 };
        return Promise.reject(error);
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Guest");
      expect(localStorage.getItem("authToken")).toBeNull();
    });
  });

  it("login stores authToken, loginHistoryId, updates state and exposes role", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: {} }); // for health check warmup
    vi.spyOn(api, "post").mockImplementation((url) => {
      if (url === "/auth/login") {
        return Promise.resolve({
          data: {
            token: "newly_minted_jwt_token",
            loginHistoryId: "history_rec_99",
            user: { _id: "u2", name: "Sales Star", role: "salesperson" },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    const user = userEvent.setup();

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Guest");
    });

    await user.click(screen.getByText("Trigger Login"));

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Sales Star");
      expect(screen.getByTestId("user-role").textContent).toBe("salesperson");
      expect(localStorage.getItem("authToken")).toBe("newly_minted_jwt_token");
      expect(localStorage.getItem("loginHistoryId")).toBe("history_rec_99");
    });
  });

  it("logout clears authToken, loginHistoryId and resets user to null", async () => {
    localStorage.setItem("authToken", "token_to_clear");
    localStorage.setItem("loginHistoryId", "history_to_clear");
    localStorage.setItem("loginTimestamp", "12345678");

    vi.spyOn(api, "get").mockImplementation((url) => {
      if (url === "/auth/verify") {
        return Promise.resolve({
          data: {
            user: { _id: "u1", name: "Logged In User", role: "finance_admin" },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
    vi.spyOn(api, "post").mockResolvedValue({ data: {} });

    const user = userEvent.setup();

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Logged In User");
    });

    await user.click(screen.getByText("Trigger Logout"));

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Guest");
      expect(localStorage.getItem("authToken")).toBeNull();
      expect(localStorage.getItem("loginHistoryId")).toBeNull();
      expect(localStorage.getItem("loginTimestamp")).toBeNull();
    });
  });

  it("updateProfileState updates current user details in context", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: {} });
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Guest");
    });

    await user.click(screen.getByText("Update Profile"));

    await waitFor(() => {
      expect(screen.getByTestId("user-name").textContent).toBe("Updated Name");
    });
  });
});

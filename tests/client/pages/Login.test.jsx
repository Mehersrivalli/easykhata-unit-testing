import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Login from "@client/pages/auth/Login";

const mockNavigate = vi.fn();
let mockLocation = { state: null };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  };
});

const mockLogin = vi.fn();
let mockUser = null;

vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    login: mockLogin,
    user: mockUser,
  }),
}));

describe("Login Page Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockUser = null;
    mockLocation = { state: null };
  });

  const renderComponent = () =>
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

  test("renders all login elements (logo, phone, otp, remember me, submit)", () => {
    renderComponent();

    expect(screen.getByAltText("Easy Khata Logo")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Easy Khata/i);
    expect(screen.getByLabelText(/Phone Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^OTP/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Remember me/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Login$/i })).toBeInTheDocument();
  });

  test("loads remembered phone from localStorage when present", () => {
    localStorage.setItem("flty_remembered_phone", "9876543210");
    localStorage.setItem("flty_remember_me", "true");

    renderComponent();

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    expect(phoneInput.value).toBe("9876543210");
    const rememberCheckbox = screen.getByLabelText(/Remember me/i);
    expect(rememberCheckbox.checked).toBe(true);
  });

  test("loads remembered email if flty_remembered_phone not present", () => {
    localStorage.setItem("flty_remembered_email", "8888888888");

    renderComponent();

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    expect(phoneInput.value).toBe("8888888888");
  });

  test("toggles OTP visibility when eye button is clicked", () => {
    renderComponent();

    const otpInput = screen.getByLabelText(/^OTP/i);
    const toggleBtn = screen.getByRole("button", { name: /Show OTP/i });

    expect(otpInput.type).toBe("password");
    fireEvent.click(toggleBtn);
    expect(otpInput.type).toBe("text");
    expect(screen.getByRole("button", { name: /Hide OTP/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Hide OTP/i }));
    expect(otpInput.type).toBe("password");
  });

  test("validates required fields and short OTP before calling login", async () => {
    renderComponent();

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    const otpInput = screen.getByLabelText(/^OTP/i);
    const submitBtn = screen.getByRole("button", { name: /^Login$/i });

    const form = screen.getByRole("button", { name: /^Login$/i }).closest("form");

    // Submit with empty inputs
    fireEvent.change(phoneInput, { target: { name: "phone", value: "" } });
    fireEvent.change(otpInput, { target: { name: "otp", value: "" } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText("Please fill in all fields")).toBeInTheDocument();
    });
    expect(mockLogin).not.toHaveBeenCalled();

    // Submit with short OTP (< 6 characters)
    fireEvent.change(phoneInput, { target: { name: "phone", value: "9876543210" } });
    fireEvent.change(otpInput, { target: { name: "otp", value: "123" } });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText("OTP must be at least 6 characters")).toBeInTheDocument();
    });
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test("successfully submits form, saves credentials if rememberMe is checked, and calls login", async () => {
    mockLogin.mockResolvedValueOnce({ success: true });
    renderComponent();

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    const otpInput = screen.getByLabelText(/^OTP/i);
    const rememberCheckbox = screen.getByLabelText(/Remember me/i);
    const submitBtn = screen.getByRole("button", { name: /^Login$/i });

    fireEvent.change(phoneInput, { target: { name: "phone", value: "9876543210" } });
    fireEvent.change(otpInput, { target: { name: "otp", value: "123456" } });
    fireEvent.click(rememberCheckbox);
    expect(rememberCheckbox.checked).toBe(true);

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith("9876543210", "123456");
    });

    expect(localStorage.getItem("flty_remembered_phone")).toBe("9876543210");
    expect(localStorage.getItem("flty_remember_me")).toBe("true");
  });

  test("clears remembered credentials if rememberMe is unchecked upon submission", async () => {
    localStorage.setItem("flty_remembered_phone", "9876543210");
    localStorage.setItem("flty_remember_me", "true");
    mockLogin.mockResolvedValueOnce({ success: true });

    renderComponent();

    const rememberCheckbox = screen.getByLabelText(/Remember me/i);
    fireEvent.click(rememberCheckbox); // uncheck
    expect(rememberCheckbox.checked).toBe(false);

    const otpInput = screen.getByLabelText(/^OTP/i);
    fireEvent.change(otpInput, { target: { name: "otp", value: "654321" } });

    const submitBtn = screen.getByRole("button", { name: /^Login$/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith("9876543210", "654321");
    });

    expect(localStorage.getItem("flty_remembered_phone")).toBeNull();
    expect(localStorage.getItem("flty_remember_me")).toBeNull();
  });

  test("displays error message when login fails with string or Error object", async () => {
    mockLogin.mockRejectedValueOnce(new Error("Invalid phone or OTP"));
    renderComponent();

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    const otpInput = screen.getByLabelText(/^OTP/i);
    const submitBtn = screen.getByRole("button", { name: /^Login$/i });

    fireEvent.change(phoneInput, { target: { name: "phone", value: "9876543210" } });
    fireEvent.change(otpInput, { target: { name: "otp", value: "123456" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Invalid phone or OTP")).toBeInTheDocument();
    });

    // Test rejection with string
    mockLogin.mockRejectedValueOnce("Account deactivated");
    fireEvent.click(submitBtn);
    await waitFor(() => {
      expect(screen.getByText("Account deactivated")).toBeInTheDocument();
    });
  });

  test("redirects to default /dashboard when user is already authenticated", () => {
    mockUser = { id: "u1", role: "salesperson" };
    renderComponent();

    expect(mockNavigate).toHaveBeenCalledWith("/dashboard", { replace: true });
  });

  test("redirects to location.state.from when provided", () => {
    mockUser = { id: "u1", role: "salesperson" };
    mockLocation = { state: { from: { pathname: "/bills/create" } } };
    renderComponent();

    expect(mockNavigate).toHaveBeenCalledWith("/bills/create", { replace: true });
  });
});

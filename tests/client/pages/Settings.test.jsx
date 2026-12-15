import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Settings from "c:/Users/sriva/easy-khata/client/src/pages/settings/Settings.jsx";
import { ToastProvider } from "c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx";
import api from "c:/Users/sriva/easy-khata/client/src/api/client";

let mockUser = {
  id: "u-1",
  name: "John Admin",
  email: "admin@example.com",
  phone: "9876543210",
  role: "flty_admin",
};

let mockUpdateProfileState = vi.fn();

vi.mock("c:/Users/sriva/easy-khata/client/src/context/AuthContext.jsx", () => ({
  useAuth: () => ({
    user: mockUser,
    updateProfileState: mockUpdateProfileState,
  }),
}));

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  default: {
    put: vi.fn(),
  },
}));

function renderComponent() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    </ToastProvider>
  );
}

describe("Settings Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = {
      id: "u-1",
      name: "John Admin",
      email: "admin@example.com",
      phone: "9876543210",
      role: "flty_admin",
    };
  });

  it("renders profile settings form with user data populated", () => {
    renderComponent();

    expect(screen.getByRole("heading", { name: /Settings/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Profile Information/i })).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue("John Admin");
    const emailInput = screen.getByDisplayValue("admin@example.com");
    const phoneInput = screen.getByDisplayValue("9876543210");

    expect(nameInput).toBeInTheDocument();
    expect(emailInput).toBeDisabled();
    expect(phoneInput).toBeInTheDocument();
  });

  it("submits updated profile data successfully", async () => {
    api.put.mockResolvedValueOnce({
      data: { ...mockUser, name: "John Updated", phone: "9123456789" },
    });

    renderComponent();

    const nameInput = screen.getByDisplayValue("John Admin");
    fireEvent.change(nameInput, { target: { name: "name", value: "John Updated" } });

    const phoneInput = screen.getByDisplayValue("9876543210");
    fireEvent.change(phoneInput, { target: { name: "phone", value: "9123456789" } });

    const submitBtn = screen.getByRole("button", { name: /Update Profile/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith("/profile", {
        name: "John Updated",
        phone: "9123456789",
      });
      expect(mockUpdateProfileState).toHaveBeenCalledWith(expect.objectContaining({ name: "John Updated" }));
    });
  });

  it("handles profile update failure gracefully", async () => {
    api.put.mockRejectedValueOnce({
      response: { data: { message: "Server profile update failed" } },
    });

    renderComponent();

    const submitBtn = screen.getByRole("button", { name: /Update Profile/i });
    fireEvent.click(submitBtn);

    expect((await screen.findAllByText(/Server profile update failed/i)).length).toBeGreaterThan(0);
  });

  it("switches to Password tab and validates password mismatch", async () => {
    const { container } = renderComponent();

    const passwordTab = screen.getByRole("button", { name: /OTP|Password/i });
    fireEvent.click(passwordTab);

    const currentPass = container.querySelector('input[name="currentPassword"]');
    const newPass = container.querySelector('input[name="newPassword"]');
    const confirmPass = container.querySelector('input[name="confirmPassword"]');

    fireEvent.change(currentPass, { target: { name: "currentPassword", value: "old123" } });
    fireEvent.change(newPass, { target: { name: "newPassword", value: "new12345" } });
    fireEvent.change(confirmPass, { target: { name: "confirmPassword", value: "different" } });

    const form = currentPass.closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/New OTPs do not match/i)).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("validates password minimum length requirement", async () => {
    const { container } = renderComponent();

    fireEvent.click(screen.getByRole("button", { name: /OTP|Password/i }));

    const currentPass = container.querySelector('input[name="currentPassword"]');
    const newPass = container.querySelector('input[name="newPassword"]');
    const confirmPass = container.querySelector('input[name="confirmPassword"]');

    fireEvent.change(currentPass, { target: { name: "currentPassword", value: "old123" } });
    fireEvent.change(newPass, { target: { name: "newPassword", value: "123" } });
    fireEvent.change(confirmPass, { target: { name: "confirmPassword", value: "123" } });

    const form = currentPass.closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/OTP must be at least 6 characters/i)).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("submits password change successfully", async () => {
    api.put.mockResolvedValueOnce({ data: { message: "Success" } });

    const { container } = renderComponent();

    fireEvent.click(screen.getByRole("button", { name: /OTP|Password/i }));

    const currentPass = container.querySelector('input[name="currentPassword"]');
    const newPass = container.querySelector('input[name="newPassword"]');
    const confirmPass = container.querySelector('input[name="confirmPassword"]');

    fireEvent.change(currentPass, { target: { name: "currentPassword", value: "old12345" } });
    fireEvent.change(newPass, { target: { name: "newPassword", value: "new12345" } });
    fireEvent.change(confirmPass, { target: { name: "confirmPassword", value: "new12345" } });

    const form = currentPass.closest("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith("/profile/password", {
        currentPassword: "old12345",
        newPassword: "new12345",
        currentOtp: "old12345",
        newOtp: "new12345",
      });
    });
  });

  it("switches to Language tab and allows language selection", () => {
    renderComponent();

    const langTab = screen.getByRole("button", { name: /Language/i });
    fireEvent.click(langTab);

    expect(screen.getByRole("heading", { name: /Language Preferences/i })).toBeInTheDocument();

    const teluguCard = screen.getByText("తెలుగు");
    fireEvent.click(teluguCard);

    expect(localStorage.getItem("flty_language")).toBe("te");
  });
});

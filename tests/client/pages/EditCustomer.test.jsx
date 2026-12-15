import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditCustomer from "c:/Users/sriva/easy-khata/client/src/pages/customers/EditCustomer.jsx";
import { ToastProvider } from "c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx";
import { customerAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  customerAPI: {
    update: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
let mockLocationState = null;
let mockParams = { id: "cust-123" };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => mockParams,
    useLocation: () => ({ state: mockLocationState, pathname: `/customers/${mockParams.id}/edit` }),
  };
});

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <EditCustomer />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe("EditCustomer Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocationState = null;
  });

  it("shows loading state while customer data is being fetched", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/Loading customer details/i)).toBeInTheDocument();
  });

  it("shows error if fetching customer fails", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error("Network error"),
    });

    renderComponent();
    expect(screen.getByText(/Failed to load customer details or order history\./i)).toBeInTheDocument();
  });

  it("populates the form with existing customer details", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: {
        _id: "cust-123",
        name: "Existing Customer",
        phone: "9876543210",
        address: "742 Evergreen Terrace",
        city: "Springfield",
      },
      isLoading: false,
      error: null,
    });

    renderComponent();

    expect(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i).value).toBe("Existing Customer");
    expect(screen.getByPlaceholderText(/10-digit mobile number/i).value).toBe("9876543210");
    expect(screen.getByPlaceholderText(/Flat\/House No/i).value).toBe("742 Evergreen Terrace");
    expect(screen.getByPlaceholderText(/Pedapadu, Bengaluru/i).value).toBe("Springfield");
  });

  it("validates required fields on submission", async () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: {
        _id: "cust-123",
        name: "Existing Customer",
        phone: "9876543210",
        address: "",
        city: "",
      },
      isLoading: false,
      error: null,
    });

    renderComponent();

    const nameInput = screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i);
    fireEvent.change(nameInput, { target: { name: "name", value: "   " } });

    fireEvent.submit(screen.getByRole("button", { name: /Save Changes/i }).closest("form"));

    expect(await screen.findByText(/Please fill in required fields/i)).toBeInTheDocument();
    expect(customerAPI.update).not.toHaveBeenCalled();
  });

  it("validates phone number length on submission", async () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: {
        _id: "cust-123",
        name: "Existing Customer",
        phone: "9876543210",
        address: "",
        city: "",
      },
      isLoading: false,
      error: null,
    });

    renderComponent();

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);
    fireEvent.change(phoneInput, { target: { name: "phone", value: "12345" } });

    fireEvent.submit(screen.getByRole("button", { name: /Save Changes/i }).closest("form"));

    expect(await screen.findByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument();
    expect(customerAPI.update).not.toHaveBeenCalled();
  });

  it("updates customer successfully and navigates back to customer details", async () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: {
        _id: "cust-123",
        name: "Original Name",
        phone: "9876543210",
        address: "Old Address",
        city: "Old City",
      },
      isLoading: false,
      error: null,
    });

    customerAPI.update.mockResolvedValueOnce({
      data: { _id: "cust-123", name: "Updated Name" },
    });

    renderComponent();

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i), {
      target: { name: "name", value: "Updated Name" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Flat\/House No/i), {
      target: { name: "address", value: "New Address" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Pedapadu, Bengaluru/i), {
      target: { name: "city", value: "New City" },
    });

    fireEvent.submit(screen.getByRole("button", { name: /Save Changes/i }).closest("form"));

    await waitFor(() => {
      expect(customerAPI.update).toHaveBeenCalledWith("cust-123", {
        name: "Updated Name",
        phone: "9876543210",
        address: "New Address",
        city: "New City",
        street: "New Address",
      });
      expect(mockNavigate).toHaveBeenCalledWith("/customers/cust-123", { replace: true });
    });
  });

  it("handles update API errors gracefully", async () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: {
        _id: "cust-123",
        name: "Original Name",
        phone: "9876543210",
      },
      isLoading: false,
      error: null,
    });

    customerAPI.update.mockRejectedValueOnce({
      response: { data: { message: "Server error updating customer" } },
    });

    renderComponent();

    fireEvent.submit(screen.getByRole("button", { name: /Save Changes/i }).closest("form"));

    const errorElements = await screen.findAllByText(/Server error updating customer/i);
    expect(errorElements.length).toBeGreaterThan(0);
  });

  it("handles cancel and back navigation properly", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: {
        _id: "cust-123",
        name: "Original Name",
        phone: "9876543210",
      },
      isLoading: false,
      error: null,
    });

    mockLocationState = { from: "/custom-return-path" };
    renderComponent();

    fireEvent.click(screen.getByRole("button", { name: /Back/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/custom-return-path");

    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/custom-return-path");
  });
});

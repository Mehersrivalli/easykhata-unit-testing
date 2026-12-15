import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CreateCustomer from "c:/Users/sriva/easy-khata/client/src/pages/customers/CreateCustomer.jsx";
import { ToastProvider } from "c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx";
import { customerAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  customerAPI: {
    create: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
let mockLocationState = null;

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => ({ state: mockLocationState, pathname: "/customers/create" }),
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
          <CreateCustomer />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe("CreateCustomer Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocationState = null;
  });

  it("renders the create customer form fields properly", () => {
    renderComponent();

    expect(screen.getByRole("heading", { name: /Add New Customer/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/10-digit mobile number/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Flat\/House No/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Pedapadu, Bengaluru/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save Customer/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cancel/i })).toBeInTheDocument();
  });

  it("strips non-digits from phone number and limits to 10 digits", () => {
    renderComponent();

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);
    fireEvent.change(phoneInput, { target: { name: "phone", value: "987-abc-654-321099" } });

    expect(phoneInput.value).toBe("9876543210");
  });

  it("validates that name and phone are required", async () => {
    renderComponent();

    const form = screen.getByRole("button", { name: /Save Customer/i }).closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/Please fill in required fields/i)).toBeInTheDocument();
    expect(customerAPI.create).not.toHaveBeenCalled();
  });

  it("validates that phone number must be exactly 10 digits", async () => {
    renderComponent();

    const nameInput = screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i);
    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);

    fireEvent.change(nameInput, { target: { name: "name", value: "Test Customer" } });
    fireEvent.change(phoneInput, { target: { name: "phone", value: "98765" } });

    const form = screen.getByRole("button", { name: /Save Customer/i }).closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument();
    expect(customerAPI.create).not.toHaveBeenCalled();
  });

  it("submits valid customer data and navigates to default /customers", async () => {
    customerAPI.create.mockResolvedValueOnce({ data: { _id: "cust-1", name: "Acme Corp" } });

    renderComponent();

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i), {
      target: { name: "name", value: "Acme Corp" },
    });
    fireEvent.change(screen.getByPlaceholderText(/10-digit mobile number/i), {
      target: { name: "phone", value: "9876543210" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Flat\/House No/i), {
      target: { name: "address", value: "123 Main St" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Pedapadu, Bengaluru/i), {
      target: { name: "city", value: "Metropolis" },
    });

    fireEvent.submit(screen.getByRole("button", { name: /Save Customer/i }).closest("form"));

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith({
        name: "Acme Corp",
        phone: "9876543210",
        address: "123 Main St",
        city: "Metropolis",
        street: "123 Main St",
      });
      expect(mockNavigate).toHaveBeenCalledWith("/customers");
    });
  });

  it("defaults address to 'Local' if address and city are blank", async () => {
    customerAPI.create.mockResolvedValueOnce({ data: { _id: "cust-2", name: "No Address Customer" } });

    renderComponent();

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i), {
      target: { name: "name", value: "No Address Customer" },
    });
    fireEvent.change(screen.getByPlaceholderText(/10-digit mobile number/i), {
      target: { name: "phone", value: "9123456789" },
    });

    fireEvent.submit(screen.getByRole("button", { name: /Save Customer/i }).closest("form"));

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith({
        name: "No Address Customer",
        phone: "9123456789",
        address: "Local",
        city: "",
        street: "",
      });
      expect(mockNavigate).toHaveBeenCalledWith("/customers");
    });
  });

  it("navigates to location.state.from after successful creation if provided", async () => {
    mockLocationState = { from: "/bills/create" };
    customerAPI.create.mockResolvedValueOnce({ data: { _id: "cust-3", name: "Quick Customer" } });

    renderComponent();

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i), {
      target: { name: "name", value: "Quick Customer" },
    });
    fireEvent.change(screen.getByPlaceholderText(/10-digit mobile number/i), {
      target: { name: "phone", value: "9876543210" },
    });

    fireEvent.submit(screen.getByRole("button", { name: /Save Customer/i }).closest("form"));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/bills/create");
    });
  });

  it("handles API error gracefully and displays error message", async () => {
    customerAPI.create.mockRejectedValueOnce({
      response: { data: { message: "Phone number already exists" } },
    });

    renderComponent();

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i), {
      target: { name: "name", value: "Duplicate Customer" },
    });
    fireEvent.change(screen.getByPlaceholderText(/10-digit mobile number/i), {
      target: { name: "phone", value: "9876543210" },
    });

    fireEvent.submit(screen.getByRole("button", { name: /Save Customer/i }).closest("form"));

    const errorElements = await screen.findAllByText(/Phone number already exists/i);
    expect(errorElements.length).toBeGreaterThan(0);
  });

  it("handles back/cancel navigation correctly", () => {
    mockLocationState = { from: "/previous-page" };
    renderComponent();

    const backButton = screen.getByRole("button", { name: /Back/i });
    fireEvent.click(backButton);

    expect(mockNavigate).toHaveBeenCalledWith("/previous-page");

    const cancelButton = screen.getByRole("button", { name: /Cancel/i });
    fireEvent.click(cancelButton);
    expect(mockNavigate).toHaveBeenCalledWith("/previous-page");
  });
});

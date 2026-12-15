
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DueCustomersList from "@client/components/dashboard/DueCustomersList";
import "@client/i18n/i18n";

// Helper to wrap with required QueryClientProvider and MemoryRouter
function renderWithProviders(ui) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("DueCustomersList Component", () => {
  it("renders empty state when there are no due customers", () => {
    renderWithProviders(<DueCustomersList customers={[]} bills={[]} />);

    expect(screen.getByText(/No customers with outstanding due/i)).toBeInTheDocument();
  });

  it("sorts customers by due amount in descending order and excludes zero-due customers", () => {
    const customers = [
      { id: "c1", name: "Alice Low Due", phone: "9876543201" },
      { id: "c2", name: "Bob Zero Due", phone: "9876543202" },
      { id: "c3", name: "Charlie High Due", phone: "9876543203" },
    ];

    const bills = [
      // Alice: 500 due
      { customerId: "c1", status: "Due", dueAmount: 500, totalAmount: 1000 },
      // Bob: completed, 0 due
      { customerId: "c2", status: "Completed", dueAmount: 0, totalAmount: 1500 },
      // Charlie: 2000 due
      { customerId: "c3", status: "Due", dueAmount: 2000, totalAmount: 2500 },
    ];

    renderWithProviders(<DueCustomersList customers={customers} bills={bills} />);

    // Bob should be excluded because due is 0
    expect(screen.queryByText("Bob Zero Due")).toBeNull();

    // Alice and Charlie should be present
    expect(screen.getByText("Charlie High Due")).toBeInTheDocument();
    expect(screen.getByText("Alice Low Due")).toBeInTheDocument();

    // Verify ordering: Charlie (2000) should appear before Alice (500)
    const tiles = screen.getAllByText(/High Due|Low Due/i);
    expect(tiles[0].textContent).toBe("Charlie High Due");
    expect(tiles[1].textContent).toBe("Alice Low Due");
  });
});

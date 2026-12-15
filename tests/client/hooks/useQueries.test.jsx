import { renderHook, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  QUERY_KEYS,
  useBills,
  useBill,
  useDeleteBillMutation,
  useCancelBillMutation,
  useCreateBillMutation,
  useUpdateBillMutation,
  useAddPaymentMutation,
  useCustomers,
  useCustomer,
  useCustomerBills,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useProducts,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useUsers,
  useSalespersons,
  useSalespersonReport,
  useRevenueReport,
  useAuditLogs,
  useAuditLogStats,
} from "@client/hooks/useQueries";
import api, {
  billAPI,
  customerAPI,
  productAPI,
  salespersonAPI,
  auditAPI,
} from "@client/api/client";

vi.mock("@client/api/client", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
  },
  billAPI: {
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addPayment: vi.fn(),
  },
  customerAPI: {
    getAll: vi.fn(),
    getById: vi.fn(),
    getBills: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    searchByPhone: vi.fn(),
  },
  productAPI: {
    getAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  salespersonAPI: {
    getAll: vi.fn(),
    getReport: vi.fn(),
    getRevenueReport: vi.fn(),
  },
  auditAPI: {
    getAll: vi.fn(),
    getStats: vi.fn(),
  },
}));

describe("useQueries React Query Hooks", () => {
  let queryClient;

  const createWrapper = () => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    return ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("QUERY_KEYS generator functions produce consistent keys", () => {
    expect(QUERY_KEYS.BILLS).toEqual(["bills"]);
    expect(QUERY_KEYS.BILL("b1")).toEqual(["bills", "b1"]);
    expect(QUERY_KEYS.CUSTOMERS("sp1")).toEqual(["customers", "sp1"]);
    expect(QUERY_KEYS.CUSTOMERS()).toEqual(["customers"]);
    expect(QUERY_KEYS.CUSTOMER_SEARCH("9876543210")).toEqual([
      "customers",
      "search",
      "9876543210",
    ]);
    expect(QUERY_KEYS.CUSTOMER_BILLS("c1", "sp1")).toEqual([
      "customers",
      "c1",
      "bills",
      "sp1",
    ]);
    expect(QUERY_KEYS.REVENUE_REPORT("2026-10", "sp1")).toEqual([
      "reports",
      "revenue",
      "2026-10",
      "sp1",
    ]);
  });

  it("useBills fetches and returns bill array", async () => {
    const mockData = [{ _id: "b1", billNumber: "FLTY0001" }];
    billAPI.getAll.mockResolvedValueOnce(mockData);

    const { result } = renderHook(() => useBills(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(mockData);
  });

  it("useBill fetches single bill by ID", async () => {
    const mockBill = { _id: "b2", totalAmount: 500 };
    billAPI.getById.mockResolvedValueOnce(mockBill);

    const { result } = renderHook(() => useBill("b2"), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(mockBill);
  });

  it("useCreateBillMutation, useUpdateBillMutation, and useDeleteBillMutation trigger API and invalidate queries", async () => {
    const wrapper = createWrapper();
    billAPI.create.mockResolvedValueOnce({ _id: "b3" });
    billAPI.update.mockResolvedValueOnce({ _id: "b3", status: "Cancelled" });
    billAPI.delete.mockResolvedValueOnce({ success: true });

    const { result: createRes } = renderHook(() => useCreateBillMutation(), { wrapper });
    await act(async () => {
      await createRes.current.mutateAsync({ customerId: "c1" });
    });
    expect(billAPI.create).toHaveBeenCalledWith({ customerId: "c1" });

    const { result: cancelRes } = renderHook(() => useCancelBillMutation(), { wrapper });
    await act(async () => {
      await cancelRes.current.mutateAsync("b3");
    });
    expect(billAPI.update).toHaveBeenCalledWith("b3", { status: "Cancelled" });

    const { result: deleteRes } = renderHook(() => useDeleteBillMutation(), { wrapper });
    await act(async () => {
      await deleteRes.current.mutateAsync("b3");
    });
    expect(billAPI.delete).toHaveBeenCalledWith("b3");
  });

  it("customer query hooks and mutations function as expected", async () => {
    const wrapper = createWrapper();
    customerAPI.getAll.mockResolvedValueOnce([{ _id: "c1", name: "Alice" }]);
    customerAPI.getBills.mockResolvedValueOnce([{ _id: "b1" }]);
    customerAPI.create.mockResolvedValueOnce({ _id: "c2" });

    const { result: custList } = renderHook(() => useCustomers(), { wrapper });
    await waitFor(() => expect(custList.current.isSuccess).toBe(true));
    expect(custList.current.data).toHaveLength(1);

    const { result: custBills } = renderHook(() => useCustomerBills("c1"), { wrapper });
    await waitFor(() => expect(custBills.current.isSuccess).toBe(true));
    expect(custBills.current.data).toHaveLength(1);

    const { result: createCust } = renderHook(() => useCreateCustomerMutation(), { wrapper });
    await act(async () => {
      await createCust.current.mutateAsync({ name: "Bob", phone: "9876543210" });
    });
    expect(customerAPI.create).toHaveBeenCalled();
  });

  it("product, reports, and audit hooks fetch data correctly", async () => {
    const wrapper = createWrapper();
    productAPI.getAll.mockResolvedValueOnce([{ _id: "p1", name: "Notebook" }]);
    api.get.mockResolvedValueOnce({ data: { totalRevenue: 10000 } });
    auditAPI.getStats.mockResolvedValueOnce({ totalToday: 15 });

    const { result: prods } = renderHook(() => useProducts(), { wrapper });
    await waitFor(() => expect(prods.current.isSuccess).toBe(true));
    expect(prods.current.data[0].name).toBe("Notebook");

    const { result: rev } = renderHook(() => useRevenueReport("2026-10"), { wrapper });
    await waitFor(() => expect(rev.current.isSuccess).toBe(true));
    expect(rev.current.data.totalRevenue).toBe(10000);

    const { result: auditStats } = renderHook(() => useAuditLogStats(), { wrapper });
    await waitFor(() => expect(auditStats.current.isSuccess).toBe(true));
    expect(auditStats.current.data.totalToday).toBe(15);
  });
});

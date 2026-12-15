import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import api, { clearAPICache } from "@client/api/client";
import { queryClient } from "@client/api/queryClient";

describe("Axios API Client Interceptors", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("request interceptor attaches Bearer token from localStorage", async () => {
    localStorage.setItem("authToken", "jwt_token_sample_123");

    // Capture request config passed into interceptor handlers
    const requestHandler = api.interceptors.request.handlers[0].fulfilled;
    const config = { headers: {} };
    const modified = requestHandler(config);

    expect(modified.headers.Authorization).toBe("Bearer jwt_token_sample_123");
  });

  it("request interceptor leaves Authorization empty when no token is stored", async () => {
    const requestHandler = api.interceptors.request.handlers[0].fulfilled;
    const config = { headers: {} };
    const modified = requestHandler(config);

    expect(modified.headers.Authorization).toBeUndefined();
  });

  it("response interceptor clears token on 401 response", async () => {
    vi.useFakeTimers();
    localStorage.setItem("authToken", "stale_token");
    const errorHandler = api.interceptors.response.handlers[0].rejected;

    const error = {
      response: {
        status: 401,
        data: { message: "Unauthorized token" },
      },
    };

    try {
      await errorHandler(error);
    } catch (e) {
      // Expected rejection
    }

    expect(localStorage.getItem("authToken")).toBeNull();
    vi.runAllTimers();
    vi.useRealTimers();
  });

  it("response interceptor attaches errorId to error object", async () => {
    const errorHandler = api.interceptors.response.handlers[0].rejected;

    const error = {
      response: {
        status: 500,
        headers: { "x-error-id": "ERR-ABC-123" },
        data: { message: "Internal server error" },
      },
      config: { silentError: true },
    };

    let caughtError;
    try {
      await errorHandler(error);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError.errorId).toBe("ERR-ABC-123");
  });

  it("clearAPICache resets React Query client", () => {
    const clearSpy = vi.spyOn(queryClient, "clear");
    clearAPICache();
    expect(clearSpy).toHaveBeenCalled();
  });

  describe("API Resource Modules", () => {
    it("customerAPI delegates to axios methods", async () => {
      const getSpy = vi.spyOn(api, "get").mockResolvedValue({ data: [{ id: 1 }] });
      const postSpy = vi.spyOn(api, "post").mockResolvedValue({ data: { id: 2 } });
      const putSpy = vi.spyOn(api, "put").mockResolvedValue({ data: { id: 2, updated: true } });
      const deleteSpy = vi.spyOn(api, "delete").mockResolvedValue({ data: { success: true } });

      const { customerAPI } = await import("@client/api/client");

      await customerAPI.getAll({ search: "test" });
      expect(getSpy).toHaveBeenCalled();

      await customerAPI.searchByPhone("9876543210");
      expect(getSpy).toHaveBeenCalled();

      await customerAPI.getByPhone("9876543210");
      expect(getSpy).toHaveBeenCalled();

      await customerAPI.getById("c1");
      expect(getSpy).toHaveBeenCalled();

      await customerAPI.getBills("c1", "sp1");
      expect(getSpy).toHaveBeenCalled();

      await customerAPI.create({ name: "Customer 1" });
      expect(postSpy).toHaveBeenCalled();

      await customerAPI.update("c1", { name: "Customer Updated" });
      expect(putSpy).toHaveBeenCalled();

      await customerAPI.delete("c1");
      expect(deleteSpy).toHaveBeenCalled();
    });

    it("billAPI delegates to axios methods", async () => {
      const getSpy = vi.spyOn(api, "get").mockResolvedValue({ data: [{ id: "b1" }] });
      const postSpy = vi.spyOn(api, "post").mockResolvedValue({ data: { id: "b1" } });
      const putSpy = vi.spyOn(api, "put").mockResolvedValue({ data: { id: "b1" } });
      const deleteSpy = vi.spyOn(api, "delete").mockResolvedValue({ data: { success: true } });

      const { billAPI } = await import("@client/api/client");

      await billAPI.getAll();
      await billAPI.getNextBillNumber();
      await billAPI.getById("b1");
      expect(getSpy).toHaveBeenCalled();

      await billAPI.create({ total: 100 });
      await billAPI.addPayment("b1", { amount: 50 });
      await billAPI.recordCustomerPayment({ amount: 100 });
      expect(postSpy).toHaveBeenCalled();

      await billAPI.update("b1", { status: "Completed" });
      expect(putSpy).toHaveBeenCalled();

      await billAPI.delete("b1");
      await billAPI.deletePayment("b1", "p1");
      expect(deleteSpy).toHaveBeenCalled();
    });

    it("productAPI, salespersonAPI, reportAPI, and auditAPI delegate properly", async () => {
      const getSpy = vi.spyOn(api, "get").mockResolvedValue({ data: [] });
      const postSpy = vi.spyOn(api, "post").mockResolvedValue({ data: {} });
      const putSpy = vi.spyOn(api, "put").mockResolvedValue({ data: {} });
      const deleteSpy = vi.spyOn(api, "delete").mockResolvedValue({ data: {} });

      const { productAPI, salespersonAPI, reportAPI, auditAPI } = await import("@client/api/client");

      await productAPI.getAll();
      await productAPI.create({ name: "P1" });
      await productAPI.update("p1", { name: "P2" });
      await productAPI.delete("p1");
      await productAPI.exportExcel();
      await productAPI.importExcel(new FormData());

      await salespersonAPI.getAll();
      await salespersonAPI.getById("sp1");
      await salespersonAPI.getCustomers("sp1");
      await salespersonAPI.getBills("sp1");
      await salespersonAPI.getLoginHistory("sp1");
      await salespersonAPI.getAssignedProducts("sp1");
      await salespersonAPI.updateAssignedProducts("sp1", ["p1"]);
      await salespersonAPI.bulkAssignProducts({ shopIds: ["sp1"], productIds: ["p1"] });

      await reportAPI.getRevenueReport({ month: "2026-10" });
      await reportAPI.getPerformanceReport({});
      await reportAPI.getOutstandingReport({});

      await auditAPI.getLogs();
      await auditAPI.getStats();
      await auditAPI.exportLogs();

      expect(getSpy).toHaveBeenCalled();
      expect(postSpy).toHaveBeenCalled();
      expect(putSpy).toHaveBeenCalled();
      expect(deleteSpy).toHaveBeenCalled();
    });
  });
});


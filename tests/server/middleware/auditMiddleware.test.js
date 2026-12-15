jest.mock("@server/utils/auditLogger", () => ({
  logAudit: jest.fn().mockImplementation(() => Promise.resolve()),
  sanitizeData: jest.fn((data) => data),
}));

const auditMiddleware = require("@server/middleware/auditMiddleware");
const auditLogger = require("@server/utils/auditLogger");

describe("Audit Middleware", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  test("skips non-mutating HTTP methods (GET, HEAD, OPTIONS)", () => {
    ["GET", "HEAD", "OPTIONS"].forEach((method) => {
      const req = { method, path: "/api/bills" };
      const res = { on: jest.fn() };
      const next = jest.fn();

      auditMiddleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.on).not.toHaveBeenCalled();
    });
  });

  test("skips noise endpoints (/api/logs, /api/health)", () => {
    const req = { method: "POST", path: "/api/health" };
    const res = { on: jest.fn() };
    const next = jest.fn();

    auditMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.on).not.toHaveBeenCalled();
  });

  test("hooks res.on('finish') for mutating requests and calls logAudit with correct categorization", () => {
    const handlers = {};
    const req = {
      method: "POST",
      path: "/api/bills",
      originalUrl: "/api/bills",
      user: { _id: "user-123", name: "Sales User", role: "salesperson" },
      body: { billNumber: "INV-99" },
      params: { id: "INV-99" },
      ip: "127.0.0.1",
    };
    const res = {
      statusCode: 201,
      on: jest.fn((event, cb) => {
        handlers[event] = cb;
      }),
    };
    const next = jest.fn();

    auditMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.on).toHaveBeenCalledWith("finish", expect.any(Function));

    // Simulate response finish
    handlers["finish"]();

    expect(auditLogger.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "BILLING",
        action: "ORDER_CREATE",
        operationType: "CREATE",
      })
    );
  });

  test("handles error in logAudit gracefully without throwing", () => {
    const errPromise = Promise.reject(new Error("Audit DB down"));
    errPromise.catch(() => {});
    auditLogger.logAudit.mockReturnValueOnce(errPromise);

    const handlers = {};
    const req = {
      method: "DELETE",
      path: "/api/products/123",
      originalUrl: "/api/products/123",
      params: { id: "123" },
      user: { _id: "user-1" },
    };
    const res = {
      statusCode: 200,
      on: jest.fn((event, cb) => {
        handlers[event] = cb;
      }),
    };
    const next = jest.fn();

    auditMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();

    expect(() => handlers["finish"]()).not.toThrow();
    expect(auditLogger.logAudit).toHaveBeenCalled();
  });
});

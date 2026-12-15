const {
  sanitizeData,
  computeDiff,
  extractClientInfo,
  logAudit,
} = require("@server/utils/auditLogger");
const AuditLog = require("@server/models/AuditLog");
const logger = require("@server/utils/logger");

jest.mock("@server/models/AuditLog", () => ({
  create: jest.fn(),
}));

describe("auditLogger utility", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("sanitizeData", () => {
    it("returns primitives as-is", () => {
      expect(sanitizeData("hello")).toBe("hello");
      expect(sanitizeData(123)).toBe(123);
      expect(sanitizeData(null)).toBeNull();
      expect(sanitizeData(undefined)).toBeUndefined();
    });

    it("redacts sensitive fields recursively", () => {
      const input = {
        username: "john",
        password: "secret123Password",
        token: "eyJhbGciOi...",
        jwtSecret: "supersecret",
        authorization: "Bearer xyz",
        profile: {
          bio: "Engineer",
          userPass: "nestedPass",
          credentialInfo: "privateKey",
        },
      };

      const result = sanitizeData(input);
      expect(result.username).toBe("john");
      expect(result.password).toBe("[REDACTED]");
      expect(result.token).toBe("[REDACTED]");
      expect(result.jwtSecret).toBe("[REDACTED]");
      expect(result.authorization).toBe("[REDACTED]");
      expect(result.profile.bio).toBe("Engineer");
      expect(result.profile.userPass).toBe("[REDACTED]");
      expect(result.profile.credentialInfo).toBe("[REDACTED]");
    });

    it("sanitizes arrays of objects and preserves Date instances", () => {
      const date = new Date("2026-10-31T00:00:00.000Z");
      const list = [
        { name: "item1", secretKey: "abc" },
        { created: date },
      ];

      const result = sanitizeData(list);
      expect(result[0].secretKey).toBe("[REDACTED]");
      expect(result[1].created).toBe(date);
    });
  });

  describe("computeDiff", () => {
    it("returns null if before or after is missing", () => {
      expect(computeDiff(null, { a: 1 })).toBeNull();
      expect(computeDiff({ a: 1 }, null)).toBeNull();
    });

    it("returns null if no non-ignored fields differ", () => {
      const before = { _id: "1", name: "Alpha", updatedAt: new Date() };
      const after = { _id: "1", name: "Alpha", updatedAt: new Date(Date.now() + 1000) };
      expect(computeDiff(before, after)).toBeNull();
    });

    it("computes field differences and handles mongoose toObject()", () => {
      const before = {
        toObject: () => ({ name: "Old Name", price: 100, password: "old" }),
      };
      const after = {
        toObject: () => ({ name: "New Name", price: 150, password: "new" }),
      };

      const diff = computeDiff(before, after);
      expect(diff).toEqual({
        name: { from: "Old Name", to: "New Name" },
        price: { from: 100, to: 150 },
      });
      // password should be in IGNORED_DIFF_FIELDS
      expect(diff.password).toBeUndefined();
    });

    it("computes date differences correctly", () => {
      const d1 = new Date("2026-10-01T00:00:00.000Z");
      const d2 = new Date("2026-10-02T00:00:00.000Z");

      const diff = computeDiff({ expiry: d1 }, { expiry: d2 });
      expect(diff).toEqual({
        expiry: { from: d1, to: d2 },
      });

      // Same date should not produce diff
      const sameDiff = computeDiff({ expiry: d1 }, { expiry: new Date("2026-10-01T00:00:00.000Z") });
      expect(sameDiff).toBeNull();
    });
  });

  describe("extractClientInfo", () => {
    it("returns empty strings when req is null", () => {
      expect(extractClientInfo(null)).toEqual({ ipAddress: "", userAgent: "" });
    });

    it("extracts ipAddress from x-forwarded-for header", () => {
      const req = {
        headers: {
          "x-forwarded-for": "203.0.113.195, 70.41.3.18",
          "user-agent": "Mozilla/5.0",
        },
      };
      const info = extractClientInfo(req);
      expect(info.ipAddress).toBe("203.0.113.195");
      expect(info.userAgent).toBe("Mozilla/5.0");
    });

    it("falls back to remoteAddress or ip", () => {
      const req = {
        headers: {},
        connection: { remoteAddress: "127.0.0.1" },
      };
      expect(extractClientInfo(req).ipAddress).toBe("127.0.0.1");

      const req2 = {
        headers: {},
        ip: "10.0.0.1",
      };
      expect(extractClientInfo(req2).ipAddress).toBe("10.0.0.1");
    });
  });

  describe("logAudit", () => {
    it("creates audit record resolving actor from req.user", async () => {
      const req = {
        user: { _id: "u-1", name: "Alice", email: "alice@test.com", role: "flty_admin" },
        headers: { "user-agent": "TestBrowser" },
        originalUrl: "/api/bills/123",
        method: "PUT",
      };

      await logAudit({
        req,
        operationType: "EDIT",
        action: "BILL_UPDATE",
        category: "BILLING",
        target: { resourceType: "Order", resourceId: "123", identifier: "INV-100" },
        changes: {
          diff: { status: { from: "Due", to: "Completed" } },
        },
        notes: "Payment reconciled",
      });

      expect(AuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: {
            userId: "u-1",
            name: "Alice",
            email: "alice@test.com",
            role: "flty_admin",
          },
          operationType: "EDIT",
          action: "BILL_UPDATE",
          category: "BILLING",
          severity: "INFO",
          target: {
            resourceType: "Order",
            resourceId: "123",
            identifier: "INV-100",
          },
          notes: "Payment reconciled",
        })
      );
    });

    it("escalates DELETE operation with INFO severity to CRITICAL", async () => {
      await logAudit({
        operationType: "DELETE",
        action: "CUSTOMER_DELETE",
        category: "CUSTOMERS",
        severity: "INFO",
        changes: {
          deletedSnapshot: { name: "Dead Account", password: "rawSecret" },
        },
      });

      expect(AuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          operationType: "DELETE",
          severity: "CRITICAL",
          actor: { name: "System", role: "system" },
          changes: expect.objectContaining({
            deletedSnapshot: expect.objectContaining({
              name: "Dead Account",
              password: "[REDACTED]",
            }),
          }),
        })
      );
    });

    it("catches errors silently and calls logger.error without throwing", async () => {
      AuditLog.create.mockRejectedValueOnce(new Error("Mongo connection dropped"));
      const loggerErrorSpy = jest.spyOn(logger, "error").mockImplementation(() => {});

      await expect(
        logAudit({
          operationType: "CREATE",
          action: "ORDER_CREATE",
        })
      ).resolves.not.toThrow();

      expect(loggerErrorSpy).toHaveBeenCalledWith(
        "Audit logging error (non-fatal):",
        expect.any(Error)
      );
    });
  });
});

const { getAuditLogs, getAuditLogStats, exportAuditLogs } = require("@server/controllers/auditLogController");
const AuditLog = require("@server/models/AuditLog");
const XLSX = require("xlsx");
const mongoose = require("mongoose");

describe("auditLogController Unit Tests", () => {
  let req, res;

  beforeEach(async () => {
    req = {
      body: {},
      headers: {},
      query: {},
      params: {},
      user: null,
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    await AuditLog.deleteMany({});
  });

  describe("getAuditLogs", () => {
    test("returns paginated logs with multi-filters (operationType, action aliases, category, severity, date range)", async () => {
      // 1. Order create log
      await AuditLog.create({
        operationType: "CREATE",
        action: "BILL_CREATE",
        category: "BILLING",
        severity: "INFO",
        actor: { name: "Alice", role: "salesperson" },
        target: { resourceType: "Bill", identifier: "BILL-001" },
        notes: "Created order BILL-001",
        createdAt: new Date("2026-10-15T10:00:00.000Z"),
      });

      // 2. Order update log
      await AuditLog.create({
        operationType: "EDIT",
        action: "ORDER_UPDATE",
        category: "BILLING",
        severity: "WARNING",
        actor: { name: "Bob", role: "finance_admin" },
        target: { resourceType: "Bill", identifier: "BILL-001" },
        notes: "Updated order payment",
        createdAt: new Date("2026-10-16T10:00:00.000Z"),
      });

      // 3. User delete log (CRITICAL)
      await AuditLog.create({
        operationType: "DELETE",
        action: "USER_DELETE",
        category: "USERS",
        severity: "CRITICAL",
        actor: { name: "SuperAdmin", role: "flty_admin" },
        target: { resourceType: "User", identifier: "Charlie" },
        notes: "Deleted user Charlie",
        createdAt: new Date("2026-10-20T10:00:00.000Z"),
      });

      // Query with action alias "ORDER_CREATE" -> matches "BILL_CREATE"
      req.query = { action: "ORDER_CREATE" };
      await getAuditLogs(req, res);

      expect(res.json).toHaveBeenCalled();
      let data = res.json.mock.calls[0][0];
      expect(data.success).toBe(true);
      expect(data.logs.length).toBe(1);
      expect(data.logs[0].target.identifier).toBe("BILL-001");

      // Query with severity "CRITICAL"
      req.query = { severity: "CRITICAL" };
      res.json.mockClear();
      await getAuditLogs(req, res);
      data = res.json.mock.calls[0][0];
      expect(data.logs.length).toBe(1);
      expect(data.logs[0].action).toBe("USER_DELETE");

      // Test other action aliases (ORDER_DELETE, PO_CREATE, PO_UPDATE, LOGIN, LOGOUT)
      for (const alias of ["ORDER_DELETE", "PO_CREATE", "PO_UPDATE", "LOGIN", "LOGOUT"]) {
        req.query = { action: alias };
        res.json.mockClear();
        await getAuditLogs(req, res);
        expect(res.json).toHaveBeenCalled();
      }

      // Query with category and operationType
      req.query = { operationType: "EDIT", category: "BILLING" };
      res.json.mockClear();
      await getAuditLogs(req, res);
      data = res.json.mock.calls[0][0];
      expect(data.logs.length).toBe(1);

      // Query with date range (start 2026-10-15 to end 2026-10-18)
      req.query = { startDate: "2026-10-15", endDate: "2026-10-18" };
      res.json.mockClear();
      await getAuditLogs(req, res);
      data = res.json.mock.calls[0][0];
      expect(data.logs.length).toBe(2); // Entries on 15th and 16th; 20th is excluded

      // Query with search term
      req.query = { search: "Charlie" };
      res.json.mockClear();
      await getAuditLogs(req, res);
      data = res.json.mock.calls[0][0];
      expect(data.logs.length).toBe(1);
      expect(data.logs[0].notes).toContain("Charlie");
    });

    test("handles errors gracefully with 500 status", async () => {
      // Pass invalid limit to cause query error or simulate error
      jest.spyOn(AuditLog, "find").mockImplementationOnce(() => {
        throw new Error("Database timeout");
      });

      await getAuditLogs(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: "Failed to fetch audit logs",
        })
      );
    });
  });

  describe("getAuditLogStats", () => {
    test("computes KPI metrics: totalToday, totalDeletions, totalEdits, totalCreates, criticalEvents, byCategory", async () => {
      await AuditLog.create({
        actor: { name: "Admin", role: "flty_admin" },
        operationType: "DELETE",
        action: "USER_DELETE",
        category: "USERS",
        severity: "CRITICAL",
        target: { resourceType: "User", identifier: "USER-1" },
        createdAt: new Date(),
      });

      await AuditLog.create({
        actor: { name: "Finance", role: "finance_admin" },
        operationType: "EDIT",
        action: "BILL_UPDATE",
        category: "BILLING",
        severity: "INFO",
        target: { resourceType: "Bill", identifier: "BILL-1" },
        createdAt: new Date(),
      });

      await AuditLog.create({
        actor: { name: "Sales", role: "salesperson" },
        operationType: "CREATE",
        action: "BILL_CREATE",
        category: "BILLING",
        severity: "INFO",
        target: { resourceType: "Bill", identifier: "BILL-2" },
        createdAt: new Date(),
      });

      await getAuditLogStats(req, res);

      expect(res.json).toHaveBeenCalled();
      const stats = res.json.mock.calls[0][0].stats;
      expect(stats.totalToday).toBe(3);
      expect(stats.totalDeletions).toBe(1);
      expect(stats.totalEdits).toBe(1);
      expect(stats.totalCreates).toBe(1);
      expect(stats.criticalEvents).toBe(1);
      expect(stats.byCategory.USERS).toBe(1);
      expect(stats.byCategory.BILLING).toBe(2);
    });
  });

  describe("exportAuditLogs", () => {
    test("generates and sends an XLSX file buffer with appropriate headers", async () => {
      await AuditLog.create({
        operationType: "EDIT",
        action: "ORDER_UPDATE",
        category: "BILLING",
        severity: "INFO",
        actor: { name: "Alice", role: "salesperson", email: "alice@test.com" },
        target: { resourceType: "Bill", identifier: "BILL-2026-001" },
        notes: "Updated discount on order",
        createdAt: new Date("2026-10-15T10:00:00.000Z"),
      });

      req.query = { category: "BILLING" };
      await exportAuditLogs(req, res);

      expect(res.setHeader).toHaveBeenCalledWith(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        "Content-Disposition",
        expect.stringMatching(/attachment; filename="audit-logs-.*\.xlsx"/)
      );
      expect(res.send).toHaveBeenCalled();
      const buffer = res.send.mock.calls[0][0];
      expect(Buffer.isBuffer(buffer)).toBe(true);

      // Parse the buffer using xlsx to verify workbook structure
      const workbook = XLSX.read(buffer, { type: "buffer" });
      expect(workbook.SheetNames).toContain("Audit Logs");
      const sheet = workbook.Sheets["Audit Logs"];
      const jsonRows = XLSX.utils.sheet_to_json(sheet);
      expect(jsonRows.length).toBe(1);
      expect(jsonRows[0]["Actor Name"]).toBe("Alice");
      expect(jsonRows[0]["Target Identifier"]).toBe("BILL-2026-001");
    });
  });
});

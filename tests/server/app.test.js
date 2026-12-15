const request = require("supertest");
const mongoose = require("mongoose");

jest.mock("@server/db", () => jest.fn().mockResolvedValue());

const app = require("@server/app");
const connectDB = require("@server/db");

describe("App Server Core (/app.js)", () => {
  describe("Root & System Endpoints", () => {
    test("GET / returns 'Billing API Running'", async () => {
      const res = await request(app).get("/");
      expect(res.status).toBe(200);
      expect(res.text).toBe("Billing API Running");
    });

    test("GET /api/health returns status 200 and OK without requiring DB readyState", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.text).toBe("OK");
    });

    test("GET /api/version returns version and name", async () => {
      const res = await request(app).get("/api/version");
      expect(res.status).toBe(200);
      expect(res.body.version).toBeDefined();
      expect(res.body.name).toBeDefined();
    });
  });

  describe("CORS Handling", () => {
    test("allows localhost origins", async () => {
      const res = await request(app)
        .get("/api/health")
        .set("Origin", "http://localhost:5173");

      expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
      expect(res.headers["access-control-allow-credentials"]).toBe("true");
    });
  });

  describe("Error Interceptor & Error IDs", () => {
    test("attaches X-Error-Id header and errorId in response for 4xx errors", async () => {
      const res = await request(app).get("/api/bills/non-existent-id");
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.headers["x-error-id"]).toMatch(/^ERR-[a-z0-9]+-[a-z0-9]+$/i);
      expect(res.body.errorId).toBe(res.headers["x-error-id"]);
    });
  });

  describe("Database Disconnected Middleware", () => {
    test("returns 503 when database is disconnected and reconnect fails", async () => {
      const originalReadyState = mongoose.connection.readyState;
      mongoose.connection.readyState = 0;
      connectDB.mockRejectedValueOnce(new Error("Connection Timeout"));

      const res = await request(app).get("/api/customers");
      expect(res.status).toBe(503);
      expect(res.body.message).toContain("Database connection failed");

      mongoose.connection.readyState = originalReadyState;
    });
  });
});

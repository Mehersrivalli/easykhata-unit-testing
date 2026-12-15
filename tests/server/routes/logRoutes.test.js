const request = require("supertest");
const express = require("express");
const logRoutes = require("@server/routes/logRoutes");
const logger = require("@server/utils/logger");

describe("Log Routes (/api/logs)", () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use("/api/logs", logRoutes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("POST /api/logs/client logs error message with generated errorId", async () => {
    const errorSpy = jest.spyOn(logger, "error");

    const res = await request(app)
      .post("/api/logs/client")
      .send({
        message: "Render crashed",
        stack: "Error: at Component...",
        type: "error",
        url: "/dashboard",
        info: { component: "DashboardSummary" },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.errorId).toMatch(/^ERR-[a-z0-9]+-[a-z0-9]+$/i);
    expect(errorSpy).toHaveBeenCalled();
  });

  test("POST /api/logs/client logs warning message with custom errorId", async () => {
    const warnSpy = jest.spyOn(logger, "warn");

    const res = await request(app)
      .post("/api/logs/client")
      .send({
        message: "Slow request detected",
        type: "warn",
        url: "/bills",
        errorId: "ERR-CUSTOM-1234",
      });

    expect(res.status).toBe(200);
    expect(res.body.errorId).toBe("ERR-CUSTOM-1234");
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("[CLIENT WARN] Slow request detected"),
      expect.objectContaining({ errorId: "ERR-CUSTOM-1234" })
    );
  });

  test("POST /api/logs/client logs info message for default/info types", async () => {
    const infoSpy = jest.spyOn(logger, "info");

    const res = await request(app)
      .post("/api/logs/client")
      .send({
        message: "User navigated to settings",
        type: "info",
        url: "/settings",
      });

    expect(res.status).toBe(200);
    expect(infoSpy).toHaveBeenCalled();
  });
});

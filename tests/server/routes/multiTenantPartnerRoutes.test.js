const request = require("supertest");
const express = require("express");
const multiTenantPartnerRoutes = require("@server/routes/multiTenantPartnerRoutes");
const Customer = require("@server/models/Customer");
const odooApiClient = require("@server/utils/odooApiClient");

jest.mock("@server/utils/odooApiClient", () => ({
  createPartner: jest.fn(),
  editPartner: jest.fn(),
  searchPartners: jest.fn(),
  getPartnerByPhone: jest.fn(),
  getPartnerById: jest.fn(),
  getAllPartners: jest.fn(),
}));

describe("Multi-Tenant Partner Routes (/api/multi_tenant/partner)", () => {
  let app;
  const VALID_KEY = "test-odoo-api-key-12345";

  beforeAll(() => {
    process.env.ODOO_API_KEY = VALID_KEY;
    app = express();
    app.use(express.json());
    app.use("/api/multi_tenant/partner", multiTenantPartnerRoutes);
  });

  beforeEach(async () => {
    await Customer.deleteMany({});
    jest.clearAllMocks();
  });

  describe("API Key Authentication", () => {
    test("rejects request missing X-API-KEY header with 403", async () => {
      const res = await request(app).get("/api/multi_tenant/partner/all");
      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: "Forbidden: Invalid API key" });
    });

    test("rejects request with invalid X-API-KEY with 403", async () => {
      const res = await request(app)
        .get("/api/multi_tenant/partner/all")
        .set("X-API-KEY", "wrong-key");
      expect(res.status).toBe(403);
    });
  });

  describe("POST /create and /add", () => {
    test("returns 400 when mandatory fields are missing", async () => {
      const res = await request(app)
        .post("/api/multi_tenant/partner/create")
        .set("X-API-KEY", VALID_KEY)
        .send({ name: "Partner" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Mandatory fields missing");
    });

    test("returns 502 when Odoo fails to create partner", async () => {
      odooApiClient.createPartner.mockRejectedValueOnce(new Error("Odoo Service Unavailable"));

      const res = await request(app)
        .post("/api/multi_tenant/partner/create")
        .set("X-API-KEY", VALID_KEY)
        .send({
          name: "Test Partner",
          phone: "9870011223",
          city: "Bengaluru",
          shop_id: "SHOP_1",
        });

      expect(res.status).toBe(502);
      expect(res.body.error).toContain("Odoo Service Unavailable");
    });

    test("creates partner in Odoo and syncs to local MongoDB Customer collection", async () => {
      odooApiClient.createPartner.mockResolvedValueOnce({
        partner_id: 8888,
        name: "Sync Partner",
      });

      const res = await request(app)
        .post("/api/multi_tenant/partner/create")
        .set("X-API-KEY", VALID_KEY)
        .send({
          name: "Sync Partner",
          phone: "9870011224",
          city: "Bengaluru",
          street: "1st Main",
          shop_id: "SHOP_1",
        });

      expect(res.status).toBe(201);
      expect(res.body.partner_id).toBe(8888);

      const saved = await Customer.findOne({ phone: "9870011224" });
      expect(saved).not.toBeNull();
      expect(saved.odooId).toBe("8888");
      expect(saved.shop_id).toBe("SHOP_1");
    });

    test("updates existing customer when phone already in MongoDB", async () => {
      await Customer.create({
        name: "Old Name",
        phone: "9870011225",
        address: "Old Address",
      });

      odooApiClient.createPartner.mockResolvedValueOnce({
        partner_id: 8889,
        name: "New Name",
      });

      const res = await request(app)
        .post("/api/multi_tenant/partner/add")
        .set("X-API-KEY", VALID_KEY)
        .send({
          name: "New Name",
          phone: "9870011225",
          city: "Mysuru",
          shop_id: "SHOP_2",
        });

      expect(res.status).toBe(201);

      const updated = await Customer.findOne({ phone: "9870011225" });
      expect(updated.name).toBe("New Name");
      expect(updated.odooId).toBe("8889");
    });
  });

  describe("POST /edit and PUT /edit", () => {
    test("returns 400 when partner ID is missing", async () => {
      const res = await request(app)
        .post("/api/multi_tenant/partner/edit")
        .set("X-API-KEY", VALID_KEY)
        .send({ name: "No ID" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Partner ID (id) is required");
    });

    test("returns 400 when attempting to modify shop_id", async () => {
      const res = await request(app)
        .put("/api/multi_tenant/partner/edit")
        .set("X-API-KEY", VALID_KEY)
        .send({ id: 1234, shop_id: "SHOP_NEW" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("shop_id cannot be modified");
    });

    test("updates partner and syncs to local MongoDB Customer", async () => {
      await Customer.create({
        name: "Before Edit",
        phone: "9870011226",
        address: "123 Main St",
        odooId: "9999",
      });

      odooApiClient.editPartner.mockResolvedValueOnce({ id: 9999, success: true });

      const res = await request(app)
        .post("/api/multi_tenant/partner/edit")
        .set("X-API-KEY", VALID_KEY)
        .send({
          id: 9999,
          name: "After Edit",
          city: "Bengaluru",
          phone: "9870011226",
        });

      expect(res.status).toBe(200);
      const synced = await Customer.findOne({ odooId: "9999" });
      expect(synced.name).toBe("After Edit");
    });
  });

  describe("GET and POST /search", () => {
    test("forwards query and returns partner results", async () => {
      odooApiClient.searchPartners.mockResolvedValueOnce([{ id: 1, name: "Search Result" }]);

      const res = await request(app)
        .get("/api/multi_tenant/partner/search?q=Search&shop_id=SHOP_1")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([{ id: 1, name: "Search Result" }]);
      expect(odooApiClient.searchPartners).toHaveBeenCalledWith("Search", "SHOP_1", 20, VALID_KEY);
    });
  });

  describe("GET /get_partner_by_phone", () => {
    test("returns 400 if phone query is missing", async () => {
      const res = await request(app)
        .get("/api/multi_tenant/partner/get_partner_by_phone")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(400);
    });

    test("returns 404 if partner not found", async () => {
      odooApiClient.getPartnerByPhone.mockResolvedValueOnce(null);

      const res = await request(app)
        .get("/api/multi_tenant/partner/get_partner_by_phone?phone=9870000000")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(404);
    });

    test("returns 200 with partner data", async () => {
      odooApiClient.getPartnerByPhone.mockResolvedValueOnce({ id: 101, name: "Found Partner" });

      const res = await request(app)
        .get("/api/multi_tenant/partner/get_partner_by_phone?phone=9870000000")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Found Partner");
    });
  });

  describe("GET /get_partner_by_id", () => {
    test("returns 400 if id query is missing", async () => {
      const res = await request(app)
        .get("/api/multi_tenant/partner/get_partner_by_id")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(400);
    });

    test("returns 404 if partner not found", async () => {
      odooApiClient.getPartnerById.mockResolvedValueOnce(null);

      const res = await request(app)
        .get("/api/multi_tenant/partner/get_partner_by_id?id=999")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(404);
    });

    test("returns 200 with partner data", async () => {
      odooApiClient.getPartnerById.mockResolvedValueOnce({ id: 999, name: "Found Partner By Id" });

      const res = await request(app)
        .get("/api/multi_tenant/partner/get_partner_by_id?id=999")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Found Partner By Id");
    });
  });

  describe("GET /all", () => {
    test("returns list of partners from Odoo", async () => {
      odooApiClient.getAllPartners.mockResolvedValueOnce([{ id: 1 }, { id: 2 }]);

      const res = await request(app)
        .get("/api/multi_tenant/partner/all?shop_id=SHOP_1")
        .set("X-API-KEY", VALID_KEY);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(odooApiClient.getAllPartners).toHaveBeenCalledWith("SHOP_1", 1, 50, VALID_KEY);
    });
  });
});

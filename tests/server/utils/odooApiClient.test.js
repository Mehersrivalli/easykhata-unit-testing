const odooApiClient = require("@server/utils/odooApiClient");

describe("Odoo API Client", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      ODOO_API_BASE_URL: "https://odoo.example.com",
      ODOO_API_KEY: "test_odoo_key",
    };
    jest.restoreAllMocks();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("createPartner: posts partner payload and returns response", async () => {
    const mockResData = { success: true, partner_id: 1234 };
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(mockResData),
    });

    const partnerData = {
      name: "Acme Corp",
      phone: "9876543210",
      city: "Bengaluru",
      shop_id: "SHOP_01",
    };

    const result = await odooApiClient.createPartner(partnerData);

    expect(global.fetch).toHaveBeenCalledWith(
      "https://odoo.example.com/api/multi_tenant/partner/create",
      expect.objectContaining({
        method: "POST",
        signal: expect.any(Object),
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-API-KEY": "test_odoo_key",
        }),
        body: JSON.stringify({
          name: "Acme Corp",
          phone: "9876543210",
          city: "Bengaluru",
          shop_id: "SHOP_01",
          street: "",
          street2: "",
          zip: "",
          state: "",
        }),
      })
    );
    expect(result).toEqual(mockResData);
  });

  test("editPartner: sends update payload with id", async () => {
    const mockResData = { success: true };
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(mockResData),
    });

    const editData = {
      id: "1234",
      name: "Acme Corp Updated",
      phone: "9876543210",
    };

    const result = await odooApiClient.editPartner(editData);

    expect(global.fetch).toHaveBeenCalledWith(
      "https://odoo.example.com/api/multi_tenant/partner/edit",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"id":1234'),
      })
    );
    expect(result).toEqual(mockResData);
  });

  test("handles HTTP 4xx / 5xx error responses properly", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      json: jest.fn().mockResolvedValue({ error: "Invalid phone number format" }),
    });

    await expect(
      odooApiClient.createPartner({ name: "Fail Partner", phone: "invalid" })
    ).rejects.toThrow("Invalid phone number format");
  });

  test("handles network timeout / connection errors gracefully", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("ETIMEDOUT: Connection timed out"));

    await expect(
      odooApiClient.createPartner({ name: "Timeout Partner", phone: "9876543210" })
    ).rejects.toThrow("ETIMEDOUT: Connection timed out");
  });

  test("getPartnerByPhone: returns null when 404 (not found)", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
    });

    const result = await odooApiClient.getPartnerByPhone("9999999999");
    expect(result).toBeNull();
  });

  test("searchPartners: returns empty array when 404", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
    });

    const result = await odooApiClient.searchPartners("NonExistent", "SHOP_1");
    expect(result).toEqual([]);
  });

  test("getPartnerById: returns partner on 200 and null on 404", async () => {
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({ id: 555, name: "Partner 555" }),
    });

    const partner = await odooApiClient.getPartnerById(555, "SHOP_1");
    expect(partner).toEqual({ id: 555, name: "Partner 555" });

    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: "Not Found",
    });
    const notFound = await odooApiClient.getPartnerById(999);
    expect(notFound).toBeNull();
  });

  test("getAllPartners: returns partner list on 200 and throws on error", async () => {
    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue([{ id: 1 }, { id: 2 }]),
    });

    const list = await odooApiClient.getAllPartners("SHOP_1", 1, 20);
    expect(list).toHaveLength(2);

    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal Error",
      json: jest.fn().mockResolvedValue({ error: "Odoo DB failure" }),
    });

    await expect(odooApiClient.getAllPartners("SHOP_1")).rejects.toThrow("Odoo DB failure");
  });

  test("sends Cookie and fallback API key when configured", async () => {
    delete process.env.ODOO_API_KEY;
    process.env.NODE_ENV = "production";
    process.env.ODOO_PROD_API_KEY = "prod-key-777";
    process.env.ODOO_COOKIE = "session_id=abcdef";

    jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue([]),
    });

    await odooApiClient.searchPartners("test");

    expect(global.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-API-KEY": "prod-key-777",
          Cookie: "session_id=abcdef",
        }),
      })
    );
  });
});

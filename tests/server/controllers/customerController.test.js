const {
  getAll,
  getById,
  create,
  update,
  delete: deleteCustomer,
  getBills,
  searchByPhone,
  getByPhone,
} = require("@server/controllers/customerController");
const Customer = require("@server/models/Customer");
const Bill = require("@server/models/Bill");
const User = require("@server/models/User");
const AuditLog = require("@server/models/AuditLog");
const odooApiClient = require("@server/utils/odooApiClient");
const mongoose = require("mongoose");

jest.mock("@server/utils/odooApiClient", () => ({
  createPartner: jest.fn(),
  editPartner: jest.fn(),
  getPartnerByPhone: jest.fn(),
  getPartnerById: jest.fn(),
  searchPartners: jest.fn(),
  getAllPartners: jest.fn(),
}));

describe("customerController Unit Tests", () => {
  let req, res;
  let adminUser, salespersonUser;

  beforeEach(async () => {
    req = {
      body: {},
      headers: {},
      query: {},
      params: {},
      user: null,
      ip: "127.0.0.1",
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    await Customer.deleteMany({});
    await Bill.deleteMany({});
    await User.deleteMany({});
    await AuditLog.deleteMany({});
    jest.clearAllMocks();

    adminUser = await User.create({
      name: "Admin User",
      phone: "9876543201",
      password: "password123",
      role: "flty_admin",
    });

    salespersonUser = await User.create({
      name: "Salesperson One",
      phone: "9876543202",
      password: "password123",
      role: "salesperson",
      referenceNumber: "SHOP_01",
    });
  });

  describe("getAll", () => {
    test("returns all customers with metadata for admin", async () => {
      req.user = adminUser;

      const cust = await Customer.create({
        name: "Alice Smith",
        phone: "9800000001",
        address: "Bengaluru",
        createdBy: adminUser._id,
      });

      await Bill.create({
        billNumber: "FLTY000101",
        customer: { id: cust._id, name: cust.name, phone: cust.phone, address: cust.address },
        salesperson: salespersonUser._id,
        items: [{ name: "Item 1", quantity: 1, rate: 200, amount: 200 }],
        totalAmount: 200,
        paidAmount: 50,
        dueAmount: 150,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      await getAll(req, res);
      expect(res.json).toHaveBeenCalled();
      const customers = res.json.mock.calls[0][0];
      expect(customers).toHaveLength(1);
      expect(customers[0].name).toBe("Alice Smith");
      expect(customers[0].dueAmount).toBe(150);
      expect(customers[0].bills).toBe(1);
    });

    test("scopes customers for salesperson role", async () => {
      const spCustomer = await Customer.create({
        name: "Shop Customer",
        phone: "9800000002",
        address: "Shop Loc",
        createdBy: salespersonUser._id,
      });

      const otherCustomer = await Customer.create({
        name: "Other Customer",
        phone: "9800000003",
        address: "Other Loc",
        createdBy: adminUser._id,
      });

      req.user = salespersonUser;
      await getAll(req, res);

      const customers = res.json.mock.calls[0][0];
      expect(customers.some((c) => c.name === "Shop Customer")).toBe(true);
      expect(customers.some((c) => c.name === "Other Customer")).toBe(false);
    });

    test("handles errors with 500 status", async () => {
      req.user = adminUser;
      jest.spyOn(Customer, "find").mockImplementationOnce(() => {
        throw new Error("DB Error");
      });

      await getAll(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "Server error" }));
      Customer.find.mockRestore();
    });
  });

  describe("getById", () => {
    test("returns 404 if customer not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      await getById(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer not found" });
    });

    test("returns customer by ID with bills metadata", async () => {
      const cust = await Customer.create({
        name: "Bob Jones",
        phone: "9800000004",
        address: "MG Road",
      });

      req.user = adminUser;
      req.params.id = cust._id;

      await getById(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.name).toBe("Bob Jones");
      expect(result.phone).toBe("9800000004");
    });

    test("falls back to local bill for legacy numeric customer ID", async () => {
      await Bill.create({
        billNumber: "FLTY000102",
        customer: { id: "legacy-99", name: "Legacy Customer", phone: "9800000005", address: "Old City" },
        salesperson: adminUser._id,
        items: [{ name: "Item", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 100,
        payments: [{ amount: 100, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = "legacy-99";

      await getById(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.name).toBe("Legacy Customer");
      expect(result.phone).toBe("9800000005");
    });
  });

  describe("create", () => {
    test("returns 400 when name or phone missing", async () => {
      req.user = adminUser;
      req.body = { name: "Incomplete" };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer Name and Phone Number are required" });
    });

    test("returns 400 when customer with same phone already exists", async () => {
      await Customer.create({
        name: "Existing Person",
        phone: "9800000010",
        address: "Some address",
      });

      req.user = adminUser;
      req.body = { name: "Duplicate Person", phone: "9800000010", address: "Other address" };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer with this phone number already exists." });
    });

    test("creates customer successfully, syncs with Odoo, and logs audit", async () => {
      process.env.ODOO_API_BASE_URL = "http://mock-odoo.internal";
      odooApiClient.getPartnerByPhone.mockResolvedValueOnce(null);
      odooApiClient.createPartner.mockResolvedValueOnce({ partner_id: 12345 });

      req.user = adminUser;
      req.body = {
        name: "New Client",
        phone: "9800000011",
        address: "Outer Ring Road",
        city: "Bengaluru",
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = res.json.mock.calls[0][0];
      expect(created.name).toBe("New Client");

      await new Promise((r) => setTimeout(r, 60));
      const updatedInDb = await Customer.findById(created._id);
      expect(updatedInDb.odooId).toBe("12345");

      const log = await AuditLog.findOne({ action: "CUSTOMER_CREATE" });
      expect(log).not.toBeNull();
      expect(log.category).toBe("CUSTOMERS");
      delete process.env.ODOO_API_BASE_URL;
    });

    test("handles Odoo failure gracefully and still creates customer", async () => {
      process.env.ODOO_API_BASE_URL = "http://mock-odoo.internal";
      odooApiClient.getPartnerByPhone.mockRejectedValueOnce(new Error("Odoo Network Timeout"));

      req.user = adminUser;
      req.body = {
        name: "Offline Client",
        phone: "9800000012",
        address: "Indiranagar",
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = res.json.mock.calls[0][0];
      expect(created.name).toBe("Offline Client");
      await new Promise((r) => setTimeout(r, 60));
      delete process.env.ODOO_API_BASE_URL;
    });
  });

  describe("update", () => {
    test("returns 400 when name or phone missing", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();
      req.body = { name: "" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer Name and Phone Number are required" });
    });

    test("returns 404 when customer not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();
      req.body = { name: "Missing Cust", phone: "9800000099" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer not found" });
    });

    test("updates customer and updates matching bills, syncs with Odoo editPartner, and logs audit", async () => {
      const cust = await Customer.create({
        name: "Charlie Old",
        phone: "9800000013",
        address: "Koramangala",
        odooId: "777",
      });

      await Bill.create({
        billNumber: "FLTY000103",
        customer: { id: cust._id, name: cust.name, phone: cust.phone, address: cust.address },
        salesperson: adminUser._id,
        items: [{ name: "Product A", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 100,
        payments: [{ amount: 100, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      odooApiClient.editPartner.mockResolvedValueOnce({ success: true });

      req.user = adminUser;
      req.params.id = cust._id;
      req.body = {
        name: "Charlie Updated",
        phone: "9800000013",
        address: "HSR Layout",
      };

      await update(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.name).toBe("Charlie Updated");
      expect(result.address).toBe("HSR Layout");

      // Verify bills updated
      const updatedBill = await Bill.findOne({ "customer.id": cust._id });
      expect(updatedBill.customer.name).toBe("Charlie Updated");

      // Verify audit log
      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "CUSTOMER_UPDATE" });
      expect(log).not.toBeNull();
    });
  });

  describe("delete", () => {
    test("returns 400 when customer has existing bills", async () => {
      const cust = await Customer.create({
        name: "David With Bills",
        phone: "9800000014",
        address: "Whitefield",
      });

      await Bill.create({
        billNumber: "FLTY000104",
        customer: { id: cust._id, name: cust.name, phone: cust.phone, address: cust.address },
        salesperson: adminUser._id,
        items: [{ name: "Product A", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 100,
        payments: [{ amount: 100, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = cust._id;

      await deleteCustomer(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Cannot delete customer with existing bills" });
    });

    test("returns 404 when customer not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      await deleteCustomer(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer not found" });
    });

    test("deletes customer without bills and logs CRITICAL audit", async () => {
      const cust = await Customer.create({
        name: "Clean Customer",
        phone: "9800000015",
        address: "Jayanagar",
      });

      req.user = adminUser;
      req.params.id = cust._id;

      await deleteCustomer(req, res);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer removed" });

      const check = await Customer.findById(cust._id);
      expect(check).toBeNull();

      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "CUSTOMER_DELETE" });
      expect(log).not.toBeNull();
      expect(log.severity).toBe("CRITICAL");
    });
  });

  describe("getBills", () => {
    test("fetches all bills for customer", async () => {
      const cust = await Customer.create({
        name: "Edward",
        phone: "9800000016",
        address: "Malleshwaram",
      });

      await Bill.create({
        billNumber: "FLTY000105",
        customer: { id: cust._id, name: cust.name, phone: cust.phone, address: cust.address },
        salesperson: adminUser._id,
        items: [{ name: "Item", quantity: 1, rate: 50, amount: 50 }],
        totalAmount: 50,
        paidAmount: 50,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = cust._id;

      await getBills(req, res);
      expect(res.json).toHaveBeenCalled();
      const bills = res.json.mock.calls[0][0];
      expect(bills).toHaveLength(1);
      expect(bills[0].billNumber).toBe("FLTY000105");
    });
  });

  describe("searchByPhone", () => {
    test("returns 400 when phone parameter is missing", async () => {
      req.user = adminUser;
      req.query = {};

      await searchByPhone(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Phone query parameter is required" });
    });

    test("searches customers by partial phone or name", async () => {
      await Customer.create({
        name: "Frank Phone",
        phone: "9811223344",
        address: "Shivajinagar",
      });

      req.user = adminUser;
      req.query = { phone: "9811" };

      await searchByPhone(req, res);
      expect(res.json).toHaveBeenCalled();
      const results = res.json.mock.calls[0][0];
      expect(results.some((c) => c.phone === "9811223344")).toBe(true);
    });
  });

  describe("getByPhone", () => {
    test("returns 400 if phone param missing", async () => {
      req.user = adminUser;
      req.params = {};

      await getByPhone(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Phone parameter is required" });
    });

    test("returns customer by exact phone match", async () => {
      await Customer.create({
        name: "George Match",
        phone: "9870001111",
        address: "BTM",
      });

      req.user = adminUser;
      req.params = { phone: "9870001111" };

      await getByPhone(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.name).toBe("George Match");
    });

    test("returns 404 if not found in DB, bills, or Odoo", async () => {
      odooApiClient.getPartnerByPhone.mockResolvedValueOnce(null);

      req.user = adminUser;
      req.params = { phone: "9899999999" };

      await getByPhone(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer not found" });
    });

    test("getByPhone: falls back to local bills when not in Customer collection", async () => {
      await Bill.create({
        billNumber: "FLTY000109",
        customer: { id: "cust-bill-only", name: "Bill Only Cust", phone: "9870002222", address: "Kengeri" },
        salesperson: adminUser._id,
        items: [{ name: "Soap", quantity: 1, rate: 20, amount: 20 }],
        totalAmount: 20,
        paidAmount: 20,
        payments: [{ amount: 20, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params = { phone: "9870002222" };

      await getByPhone(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.name).toBe("Bill Only Cust");
    });

    test("getByPhone: auto-creates customer when found in Odoo", async () => {
      odooApiClient.getPartnerByPhone.mockResolvedValueOnce({
        partner_id: 4567,
        name: "Odoo Found",
        phone: "9870003333",
        city: "Bengaluru",
      });

      req.user = adminUser;
      req.params = { phone: "9870003333" };

      await getByPhone(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.name).toBe("Odoo Found");

      // Verify created in DB
      const dbCust = await Customer.findOne({ phone: "9870003333" });
      expect(dbCust).not.toBeNull();
      expect(dbCust.odooId).toBe("4567");
    });
  });

  describe("Additional Branch & Error Paths", () => {
    test("handles 500 in getById, create, update, delete, getBills, searchByPhone, and getByPhone", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      jest.spyOn(Customer, "findById").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await getById(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      req.body = { name: "Crash", phone: "9870004444" };
      jest.spyOn(Customer, "findOne").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Customer, "findById").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Bill, "countDocuments").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await deleteCustomer(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Bill, "find").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await getBills(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      req.query = { phone: "9870004444" };
      jest.spyOn(Customer, "find").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await searchByPhone(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      req.params = { phone: "9870004444" };
      jest.spyOn(Customer, "findOne").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await getByPhone(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      Customer.findById.mockRestore();
      Customer.findOne.mockRestore();
      Customer.find.mockRestore();
      Bill.countDocuments.mockRestore();
      Bill.find.mockRestore();
    });

    test("create: resolves address from object format and fallback to 'Local'", async () => {
      req.user = adminUser;
      req.body = {
        name: "Obj Addr Cust",
        phone: "9870005555",
        address: { city: "Bengaluru City" },
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = res.json.mock.calls[0][0];
      expect(created.address).toBe("Bengaluru City");

      req.body = {
        name: "No Addr Cust",
        phone: "9870006666",
        address: null,
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created2 = res.json.mock.calls[1][0];
      expect(created2.address).toBe("Local");
    });
  });
});

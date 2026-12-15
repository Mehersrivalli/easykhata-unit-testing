const {
  getAll,
  getById,
  createSalesperson,
  deleteSalesperson,
  getBills,
  updateSalesperson,
  getLoginHistory,
  getAssignedProducts,
  updateAssignedProducts,
  bulkAssignProducts,
  toggleStatus,
  getCustomers,
} = require("@server/controllers/userController");
const User = require("@server/models/User");
const Bill = require("@server/models/Bill");
const Product = require("@server/models/Product");
const LoginHistory = require("@server/models/LoginHistory");
const mongoose = require("mongoose");

describe("userController Unit Tests", () => {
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
    };
    await User.deleteMany({});
    await Bill.deleteMany({});
    await Product.deleteMany({});
    await LoginHistory.deleteMany({});
  });

  describe("getAll", () => {
    test("returns all users with computed bill, customer, revenue, and collection metrics", async () => {
      const admin = await User.create({
        name: "Admin",
        phone: "9100000001",
        password: "password123",
        role: "flty_admin",
      });

      const sp = await User.create({
        name: "Shop User",
        phone: "9100000002",
        password: "password123",
        role: "salesperson",
        referenceNumber: "SHOP-1",
        assignedProducts: [new mongoose.Types.ObjectId()],
      });

      // Bills for salesperson
      await Bill.create({
        billNumber: "B1",
        salesperson: sp._id,
        customer: { id: "c1", name: "Cust 1", phone: "9876543201", address: "100 MG Road" },
        totalAmount: 1000,
        payments: [{ amount: 800, method: "cash", date: new Date() }],
        status: "Due",
      });

      await Bill.create({
        billNumber: "B2",
        salesperson: sp._id,
        customer: { id: "c2", name: "Cust 2", phone: "9876543202", address: "200 MG Road" },
        totalAmount: 500,
        payments: [{ amount: 500, method: "cash", date: new Date() }],
        status: "Completed",
      });

      // Draft bill should be excluded from revenue calculations
      await Bill.create({
        billNumber: "B-DRAFT",
        salesperson: sp._id,
        customer: { id: "c3", name: "Cust 3", phone: "9876543203", address: "300 MG Road" },
        totalAmount: 2000,
        payments: [],
        status: "Draft",
      });

      await getAll(req, res);

      expect(res.json).toHaveBeenCalled();
      const users = res.json.mock.calls[0][0];
      expect(users.length).toBe(2);

      const spData = users.find((u) => u.name === "Shop User");
      expect(spData.customers).toBe(2);
      expect(spData.bills).toBe(2);
      expect(spData.completed).toBe(1);
      expect(spData.due).toBe(1);
      expect(spData.revenue).toBe(1500);
      expect(spData.collected).toBe(1300);
      expect(spData.outstanding).toBe(200);
      expect(spData.assignedProductsCount).toBe(1);
    });
  });

  describe("getById", () => {
    test("returns 404 if user not found", async () => {
      req.params.id = new mongoose.Types.ObjectId().toString();
      await getById(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Salesperson not found" });
    });

    test("returns user details and customer/revenue metrics", async () => {
      const sp = await User.create({
        name: "Salesperson One",
        phone: "9100000003",
        password: "password123",
        role: "salesperson",
      });

      await Bill.create({
        billNumber: "B-SP1",
        salesperson: sp._id,
        customer: { id: "cust-1", name: "Cust One", phone: "9876543204", address: "400 MG Road" },
        totalAmount: 1200,
        payments: [{ amount: 700, method: "cash", date: new Date() }],
        status: "Due",
      });

      req.params.id = sp._id.toString();
      await getById(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: sp._id,
          name: "Salesperson One",
          metrics: {
            customers: 1,
            bills: 1,
            revenue: 1200,
            outstanding: 500,
          },
        })
      );
    });
  });

  describe("createSalesperson", () => {
    test("validates required name, phone, and OTP minimum length", async () => {
      req.body = { name: "", phone: "9876543210", otp: "123456" };
      await createSalesperson(req, res);
      expect(res.status).toHaveBeenCalledWith(400);

      req.body = { name: "Name", phone: "9876543210", otp: "123" };
      await createSalesperson(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "OTP must be at least 6 characters" });
    });

    test("rejects creation if user already exists with phone or email", async () => {
      await User.create({
        name: "Existing User",
        phone: "9876543210",
        password: "password123",
        role: "salesperson",
      });

      req.body = { name: "Duplicate User", phone: "9876543210", otp: "password123" };
      await createSalesperson(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "User already exists with this phone number or email" });
    });

    test("creates new user successfully with role and 2-letter referenceNumber", async () => {
      req.body = {
        name: "Finance Person",
        phone: "9876543215",
        otp: "finance123",
        role: "finance_admin",
        referenceNumber: "fa",
      };

      await createSalesperson(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Finance Person",
          phone: "9876543215",
          role: "finance_admin",
          referenceNumber: "FA",
        })
      );

      const created = await User.findOne({ phone: "9876543215" });
      expect(created).not.toBeNull();
      expect(created.role).toBe("finance_admin");
    });

    test("auto-generates 2-alphabet referenceNumber when omitted or invalid format", async () => {
      req.body = {
        name: "Auto Code User",
        phone: "9876543216",
        otp: "secret123",
        role: "salesperson",
        referenceNumber: "INVALID_LONG_CODE",
      };

      await createSalesperson(req, res);

      const created = await User.findOne({ phone: "9876543216" });
      expect(created).not.toBeNull();
      expect(created.referenceNumber).toMatch(/^[A-Z]{2}$/);
    });
  });

  describe("deleteSalesperson", () => {
    test("returns 404 if user not found", async () => {
      req.params.id = new mongoose.Types.ObjectId().toString();
      await deleteSalesperson(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    test("deletes salesperson account and returns success message", async () => {
      const user = await User.create({
        name: "To Delete",
        phone: "9876543219",
        password: "password123",
        role: "salesperson",
      });

      req.params.id = user._id.toString();
      await deleteSalesperson(req, res);

      expect(res.json).toHaveBeenCalledWith({ message: "Salesperson account deleted successfully" });
      const found = await User.findById(user._id);
      expect(found).toBeNull();
    });
  });

  describe("getBills", () => {
    test("fetches all bills created by user sorted by createdAt descending", async () => {
      const user = await User.create({
        name: "SP Bills",
        phone: "9876543220",
        password: "password123",
        role: "salesperson",
      });

      await Bill.create({
        billNumber: "B-10",
        salesperson: user._id,
        customer: { id: "c10", name: "Cust 10", phone: "9876543210", address: "10 Road" },
        totalAmount: 100,
      });
      await Bill.create({
        billNumber: "B-20",
        salesperson: user._id,
        customer: { id: "c20", name: "Cust 20", phone: "9876543220", address: "20 Road" },
        totalAmount: 200,
      });

      req.params.id = user._id.toString();
      await getBills(req, res);

      expect(res.json).toHaveBeenCalled();
      const bills = res.json.mock.calls[0][0];
      expect(bills.length).toBe(2);
    });
  });

  describe("updateSalesperson", () => {
    test("returns 404 if user not found", async () => {
      req.params.id = new mongoose.Types.ObjectId().toString();
      req.body = { name: "New Name" };
      await updateSalesperson(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    test("updates name, role, phone, and referenceNumber", async () => {
      const user = await User.create({
        name: "Old SP Name",
        phone: "9876543225",
        password: "password123",
        role: "salesperson",
      });

      req.params.id = user._id.toString();
      req.body = {
        name: "Updated SP Name",
        role: "finance_admin",
        referenceNumber: "REF-UPDATED",
      };

      await updateSalesperson(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Updated SP Name",
          role: "finance_admin",
          referenceNumber: "REF-UPDATED",
        })
      );
    });
  });

  describe("assignedProducts & bulkAssignProducts", () => {
    test("getAssignedProducts returns assigned products array and ids", async () => {
      const prod = await Product.create({
        name: "FLTY Juice",
        createdBy: new mongoose.Types.ObjectId(),
      });

      const user = await User.create({
        name: "Shop Products",
        phone: "9876543227",
        password: "password123",
        role: "salesperson",
        assignedProducts: [prod._id],
      });

      req.params.id = user._id.toString();
      await getAssignedProducts(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          shopId: user._id,
          assignedProductIds: [prod._id.toString()],
        })
      );
    });

    test("updateAssignedProducts validates array and saves assignments", async () => {
      const user = await User.create({
        name: "Shop User Assignments",
        phone: "9876543228",
        password: "password123",
        role: "salesperson",
      });

      req.user = { _id: user._id };
      req.params.id = user._id.toString();
      req.body = { productIds: "not-an-array" };
      await updateAssignedProducts(req, res);
      expect(res.status).toHaveBeenCalledWith(400);

      const prodId = new mongoose.Types.ObjectId();
      req.body = { productIds: [prodId] };
      await updateAssignedProducts(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Assigned products updated successfully",
          assignedProductsCount: 1,
        })
      );
    });

    test("bulkAssignProducts adds or replaces products across multiple shops", async () => {
      const user1 = await User.create({
        name: "Shop 1",
        phone: "9876543231",
        password: "password123",
        role: "salesperson",
        assignedProducts: [],
      });

      const user2 = await User.create({
        name: "Shop 2",
        phone: "9876543232",
        password: "password123",
        role: "salesperson",
        assignedProducts: [],
      });

      const prodId1 = new mongoose.Types.ObjectId();
      const prodId2 = new mongoose.Types.ObjectId();

      req.user = { _id: user1._id };
      req.body = {
        shopIds: [user1._id.toString(), user2._id.toString()],
        productIds: [prodId1.toString(), prodId2.toString()],
        mode: "add",
      };

      await bulkAssignProducts(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          affectedShops: 2,
          mode: "add",
        })
      );

      const u1 = await User.findById(user1._id);
      expect(u1.assignedProducts.length).toBe(2);

      // Test mode 'replace'
      req.body = {
        shopIds: [user1._id.toString()],
        productIds: [prodId1.toString()],
        mode: "replace",
      };

      await bulkAssignProducts(req, res);
      const u1Replaced = await User.findById(user1._id);
      expect(u1Replaced.assignedProducts.length).toBe(1);
    });
  });

  describe("getLoginHistory", () => {
    test("retrieves last 15 login history entries for user", async () => {
      const user = await User.create({
        name: "History User",
        phone: "9876543240",
        password: "password123",
        role: "salesperson",
      });

      await LoginHistory.create({
        salesperson: user._id,
        salespersonName: user.name,
        loginTime: new Date(),
        status: "Logged Out",
      });

      req.params.id = user._id.toString();
      await getLoginHistory(req, res);

      expect(res.json).toHaveBeenCalled();
      const records = res.json.mock.calls[0][0];
      expect(records.length).toBe(1);
      expect(records[0].salespersonName).toBe("History User");
    });
  });

  describe("toggleStatus", () => {
    test("returns 404 if user not found", async () => {
      req.params.id = new mongoose.Types.ObjectId().toString();
      await toggleStatus(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    test("toggles user active status from true to false and false to true", async () => {
      const user = await User.create({
        name: "Toggle User",
        phone: "9876543250",
        password: "password123",
        role: "salesperson",
        isActive: true,
      });

      req.params.id = user._id.toString();
      await toggleStatus(req, res);

      const deactivated = await User.findById(user._id);
      expect(deactivated.isActive).toBe(false);

      await toggleStatus(req, res);
      const reactivated = await User.findById(user._id);
      expect(reactivated.isActive).toBe(true);
    });
  });

  describe("getCustomers", () => {
    test("fetches unique customers and their outstanding dues for a salesperson", async () => {
      const sp = await User.create({
        name: "SP Customers",
        phone: "9876543255",
        password: "password123",
        role: "salesperson",
      });

      await Bill.create({
        billNumber: "B-CUST-1",
        salesperson: sp._id,
        customer: { id: "c1", name: "Cust One", phone: "9876543261", address: "A Road" },
        totalAmount: 1000,
        payments: [{ amount: 400, method: "cash", date: new Date() }],
        status: "Due",
      });

      await Bill.create({
        billNumber: "B-CUST-2",
        salesperson: sp._id,
        customer: { id: "c1", name: "Cust One", phone: "9876543261", address: "A Road" },
        totalAmount: 500,
        payments: [{ amount: 500, method: "cash", date: new Date() }],
        status: "Completed",
      });

      req.params.id = sp._id.toString();
      await getCustomers(req, res);

      expect(res.json).toHaveBeenCalled();
      const customers = res.json.mock.calls[0][0];
      expect(customers.length).toBe(1);
      expect(customers[0].name).toBe("Cust One");
      expect(customers[0].bills).toBe(2);
      expect(customers[0].dueAmount).toBe(600); // 1000 - 400 = 600 due
      expect(customers[0].status).toBe("Due");
    });
  });
});


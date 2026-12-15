const {
  getAll,
  getById,
  getNextBillNumber,
  create,
  update,
  delete: deleteBill,
  addPayment,
  deletePayment,
  recordCustomerPayment,
} = require("@server/controllers/billController");
const Bill = require("@server/models/Bill");
const Customer = require("@server/models/Customer");
const User = require("@server/models/User");
const Product = require("@server/models/Product");
const AuditLog = require("@server/models/AuditLog");
const mongoose = require("mongoose");

describe("billController Unit Tests", () => {
  let req, res;
  let adminUser, salespersonUser, testCustomer, testProduct;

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

    await Bill.deleteMany({});
    await Customer.deleteMany({});
    await User.deleteMany({});
    await Product.deleteMany({});
    await AuditLog.deleteMany({});

    adminUser = await User.create({
      name: "Admin User",
      phone: "9876543210",
      password: "password123",
      role: "flty_admin",
    });

    testProduct = await Product.create({
      name: "Test Shampoo",
      rate: 150,
      createdBy: adminUser._id,
    });

    salespersonUser = await User.create({
      name: "Shop Salesperson",
      phone: "9876543211",
      password: "password123",
      role: "salesperson",
      assignedProducts: [testProduct._id],
    });

    testCustomer = await Customer.create({
      name: "John Doe",
      phone: "9876543222",
      address: "123 Main Street",
      city: "Bengaluru",
      createdBy: adminUser._id,
    });
  });

  describe("getAll", () => {
    test("returns all bills for admin user", async () => {
      req.user = adminUser;

      await Bill.create({
        billNumber: "FLTY000001",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: salespersonUser._id,
        items: [{ name: "Test Shampoo", quantity: 2, rate: 150, amount: 300 }],
        totalAmount: 300,
        paidAmount: 100,
        dueAmount: 200,
        payments: [{ amount: 100, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      await getAll(req, res);

      expect(res.json).toHaveBeenCalled();
      const bills = res.json.mock.calls[0][0];
      expect(bills).toHaveLength(1);
      expect(bills[0].billNumber).toBe("FLTY000001");
      expect(bills[0].customerName).toBe("John Doe");
      expect(bills[0].paidAmount).toBe(100);
      expect(bills[0].dueAmount).toBe(200);
    });

    test("filters bills by salesperson for salesperson role", async () => {
      const otherSalesperson = await User.create({
        name: "Other Salesperson",
        phone: "9876543212",
        password: "password123",
        role: "salesperson",
      });

      await Bill.create({
        billNumber: "FLTY000001",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: salespersonUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      await Bill.create({
        billNumber: "FLTY000002",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: otherSalesperson._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 0,
        status: "Due",
      });

      req.user = salespersonUser;
      await getAll(req, res);

      const bills = res.json.mock.calls[0][0];
      expect(bills).toHaveLength(1);
      expect(bills[0].billNumber).toBe("FLTY000001");
    });

    test("handles deleted customer gracefully with 'Deleted Customer' fallback", async () => {
      req.user = adminUser;
      await Bill.collection.insertOne({
        billNumber: "FLTY000003",
        salesperson: salespersonUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
        billDate: new Date(),
        customer: null,
      });

      await getAll(req, res);
      const bills = res.json.mock.calls[0][0];
      expect(bills[0].customerName).toBe("Deleted Customer");
    });

    test("returns 500 when Bill.find throws error", async () => {
      req.user = adminUser;
      jest.spyOn(Bill, "find").mockImplementationOnce(() => {
        throw new Error("DB Error");
      });

      await getAll(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "Server error" }));
      Bill.find.mockRestore();
    });
  });

  describe("getById", () => {
    test("returns 404 when bill does not exist", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      await getById(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Bill not found" });
    });

    test("returns 403 when salesperson tries to access another salesperson's bill", async () => {
      const otherSalesperson = await User.create({
        name: "Other Salesperson",
        phone: "9876543299",
        password: "password123",
        role: "salesperson",
      });

      const bill = await Bill.create({
        billNumber: "FLTY000010",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: otherSalesperson._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = salespersonUser;
      req.params.id = bill._id;

      await getById(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ message: "Not authorized to view this bill" });
    });

    test("returns mapped bill for authorized user", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000011",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: salespersonUser._id,
        items: [{ name: "Test Shampoo", quantity: 2, rate: 150, amount: 300 }],
        totalAmount: 300,
        paidAmount: 300,
        payments: [{ amount: 300, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = salespersonUser;
      req.params.id = bill._id;

      await getById(req, res);
      expect(res.json).toHaveBeenCalled();
      const mapped = res.json.mock.calls[0][0];
      expect(mapped.billNumber).toBe("FLTY000011");
      expect(mapped.customerName).toBe("John Doe");
    });
  });

  describe("getNextBillNumber", () => {
    test("returns FLTY000001 when no bills exist for admin", async () => {
      req.user = adminUser;
      await getNextBillNumber(req, res);
      expect(res.json).toHaveBeenCalledWith({
        nextBillNumber: "FLTY000001",
        orderNo: "000001",
        displayOrderNumber: "FLTY000001",
      });
    });

    test("increments max existing number for admin", async () => {
      req.user = adminUser;
      await Bill.create({
        billNumber: "FLTY000042",
        orderNo: "000042",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      await getNextBillNumber(req, res);
      expect(res.json).toHaveBeenCalledWith({
        nextBillNumber: "FLTY000043",
        orderNo: "000043",
        displayOrderNumber: "FLTY000043",
      });
    });

    test("uses shop 2-letter referenceNumber prefix for salesperson", async () => {
      const shopUser = await User.create({
        name: "Shop AA",
        phone: "9876543299",
        password: "password123",
        role: "salesperson",
        referenceNumber: "AA",
      });

      req.user = shopUser;
      await getNextBillNumber(req, res);
      expect(res.json).toHaveBeenCalledWith({
        nextBillNumber: "AA000001",
        orderNo: "000001",
        displayOrderNumber: "000001",
      });
    });
  });

  describe("create", () => {
    test("returns 400 when customerId or items missing", async () => {
      req.user = adminUser;
      req.body = { items: [] };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Please provide customer and items" });
    });

    test("returns 404 when customer cannot be found", async () => {
      req.user = adminUser;
      req.body = {
        customerId: new mongoose.Types.ObjectId(),
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150 }],
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer not found" });
    });

    test("returns 400 if selected salesperson does not exist (admin creating for salesperson)", async () => {
      req.user = adminUser;
      req.body = {
        customerId: testCustomer._id,
        salespersonId: new mongoose.Types.ObjectId(),
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150 }],
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Selected salesperson not found" });
    });

    test("returns 400 if shop has no assigned products", async () => {
      const emptyShop = await User.create({
        name: "Empty Shop",
        phone: "9876543999",
        password: "password123",
        role: "salesperson",
        assignedProducts: [],
      });

      req.user = emptyShop;
      req.body = {
        customerId: testCustomer._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150 }],
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("does not have any assigned products") })
      );
    });

    test("returns 400 if shop orders product not assigned to it", async () => {
      const unassignedProduct = await Product.create({
        name: "Unassigned Soap",
        rate: 50,
        createdBy: adminUser._id,
      });

      req.user = salespersonUser; // only has testProduct assigned
      req.body = {
        customerId: testCustomer._id,
        items: [{ productId: unassignedProduct._id, name: unassignedProduct.name, quantity: 1, rate: 50 }],
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("is not assigned to this shop") })
      );
    });

    test("creates bill successfully and logs audit event", async () => {
      req.user = salespersonUser;
      req.body = {
        customerId: testCustomer._id,
        items: [
          { productId: testProduct._id, name: testProduct.name, quantity: 3, rate: 150, discount: 50 },
        ],
        notes: "Urgent order",
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = res.json.mock.calls[0][0];
      expect(created.billNumber).toMatch(/^FLTY\d+$/);
      expect(created.customerName).toBe("John Doe");
      expect(created.totalAmount).toBe(450);
      expect(created.dueAmount).toBe(450);
      expect(created.status).toBe("Due");

      // Verify audit log
      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "ORDER_CREATE" });
      expect(log).not.toBeNull();
      expect(log.category).toBe("BILLING");
    });

    test("falls back to existing bill customer when customerId is legacy", async () => {
      await Bill.create({
        billNumber: "FLTY000009",
        customer: { id: "legacy-101", name: "Legacy Customer", phone: "9876543000", address: "Legacy Lane" },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.body = {
        customerId: "legacy-101",
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150 }],
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = res.json.mock.calls[0][0];
      expect(created.customerName).toBe("Legacy Customer");
    });
  });

  describe("update", () => {
    test("returns 404 when bill does not exist", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();
      req.body = { notes: "Updated" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Bill not found" });
    });

    test("returns 403 when salesperson updates another salesperson's bill", async () => {
      const otherSalesperson = await User.create({
        name: "Other Salesperson",
        phone: "9876543888",
        password: "password123",
        role: "salesperson",
      });

      const bill = await Bill.create({
        billNumber: "FLTY000020",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: otherSalesperson._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = salespersonUser;
      req.params.id = bill._id;
      req.body = { notes: "Hacked notes" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ message: "Not authorized to update this bill" });
    });

    test("returns 400 when updating to an already existing billNumber", async () => {
      await Bill.create({
        billNumber: "FLTY000021",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      const billToUpdate = await Bill.create({
        billNumber: "FLTY000022",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = billToUpdate._id;
      req.body = { billNumber: "FLTY000021" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Bill number FLTY000021 already exists" });
    });

    test("returns 400 when invalid status is provided", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000023",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.body = { status: "InvalidStatus" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Invalid bill status" });
    });

    test("returns 403 when salesperson tries to change bill salesperson", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000024",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: salespersonUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = salespersonUser;
      req.params.id = bill._id;
      req.body = { salespersonId: adminUser._id };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ message: "Only administrators can change the salesperson of a bill" });
    });

    test("updates bill successfully, transitions status to Cancelled and logs ORDER_CANCEL audit", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000025",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 0,
        status: "Due",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.body = { status: "Cancelled", notes: "Order was cancelled by customer" };

      await update(req, res);
      expect(res.json).toHaveBeenCalled();
      const updated = res.json.mock.calls[0][0];
      expect(updated.status).toBe("Cancelled");
      expect(updated.notes).toBe("Order was cancelled by customer");

      await new Promise((r) => setTimeout(r, 60));
      const cancelAudit = await AuditLog.findOne({ action: "ORDER_CANCEL" });
      expect(cancelAudit).not.toBeNull();
      expect(cancelAudit.severity).toBe("WARNING");
    });
  });

  describe("delete", () => {
    test("returns 404 when bill not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      await deleteBill(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Bill not found" });
    });

    test("deletes bill and logs CRITICAL ORDER_DELETE audit", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000026",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = bill._id;

      await deleteBill(req, res);
      expect(res.json).toHaveBeenCalledWith({ message: "Bill deleted successfully" });

      const check = await Bill.findById(bill._id);
      expect(check).toBeNull();

      // logAudit is called without await in deleteBill, yield event loop so AuditLog.create resolves
      await new Promise((r) => setTimeout(r, 50));

      const deleteAudit = await AuditLog.findOne({ action: "ORDER_DELETE" });
      expect(deleteAudit).not.toBeNull();
      expect(deleteAudit.severity).toBe("CRITICAL");
    });
  });

  describe("addPayment", () => {
    test("returns 404 when bill not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();
      req.body = { amount: 100 };

      await addPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Bill not found" });
    });

    test("returns 400 when order is in Completed status", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000027",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.body = { amount: 50 };

      await addPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Cannot record payments for an order in Completed status" });
    });

    test("returns 400 when payment amount exceeds dueAmount", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000028",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 50,
        dueAmount: 100,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.body = { amount: 200 };

      await addPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("exceeds outstanding due") })
      );
    });

    test("adds payment successfully, updates bill status and logs PAYMENT_CREATE audit", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000029",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 50,
        dueAmount: 100,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.body = { amount: 100, paymentMethod: "UPI", notes: "Settled" };

      await addPayment(req, res);
      expect(res.json).toHaveBeenCalled();
      const updated = res.json.mock.calls[0][0];
      expect(updated.paidAmount).toBe(150);
      expect(updated.dueAmount).toBe(0);
      expect(updated.status).toBe("Completed");

      const paymentAudit = await AuditLog.findOne({ action: "PAYMENT_CREATE" });
      expect(paymentAudit).not.toBeNull();
    });
  });

  describe("deletePayment", () => {
    test("returns 404 when paymentId does not exist on bill", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000030",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 50,
        dueAmount: 100,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.params.paymentId = new mongoose.Types.ObjectId();

      await deletePayment(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Payment transaction not found" });
    });

    test("deletes payment successfully and recalculates bill amounts", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000031",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 150,
        payments: [{ amount: 150, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      const paymentId = bill.payments[0]._id;

      req.user = adminUser;
      req.params.id = bill._id;
      req.params.paymentId = paymentId.toString();

      await deletePayment(req, res);
      expect(res.json).toHaveBeenCalled();
      const updated = res.json.mock.calls[0][0];
      expect(updated.payments).toHaveLength(0);
      expect(updated.paidAmount).toBe(0);
      expect(updated.dueAmount).toBe(150);
      expect(updated.status).toBe("Due");

      const delAudit = await AuditLog.findOne({ action: "PAYMENT_DELETE" });
      expect(delAudit).not.toBeNull();
      expect(delAudit.severity).toBe("WARNING");
    });
  });

  describe("recordCustomerPayment", () => {
    test("returns 400 when amount is invalid or <= 0", async () => {
      req.user = adminUser;
      req.body = { amount: 0, customerId: testCustomer._id };

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Please provide a valid payment amount greater than 0" });
    });

    test("returns 400 when both customerId and customerPhone are missing", async () => {
      req.user = adminUser;
      req.body = { amount: 100 };

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Customer ID or Phone number is required" });
    });

    test("returns 400 when no unpaid or due orders exist for customer", async () => {
      req.user = adminUser;
      req.body = { customerId: testCustomer._id, amount: 100 };

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "No unpaid or due orders found for this customer" });
    });

    test("returns 400 when payment exceeds total outstanding due", async () => {
      await Bill.create({
        billNumber: "FLTY000032",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 50,
        dueAmount: 100,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      req.user = adminUser;
      req.body = { customerId: testCustomer._id, amount: 200 };

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("exceeds total outstanding due") })
      );
    });

    test("allocates lump sum via FIFO across multiple due orders", async () => {
      const bill1 = await Bill.create({
        billNumber: "FLTY000033",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        billDate: new Date("2026-10-01"),
        items: [{ name: "Test Shampoo", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 0,
        dueAmount: 100,
        status: "Due",
      });

      const bill2 = await Bill.create({
        billNumber: "FLTY000034",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        billDate: new Date("2026-10-05"),
        items: [{ name: "Test Shampoo", quantity: 1, rate: 200, amount: 200 }],
        totalAmount: 200,
        paidAmount: 0,
        dueAmount: 200,
        status: "Due",
      });

      req.user = adminUser;
      req.body = {
        customerId: testCustomer._id,
        amount: 150,
        paymentMethod: "Bank Transfer",
      };

      await recordCustomerPayment(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.success).toBe(true);
      expect(result.totalAllocated).toBe(150);
      expect(result.allocatedBills).toHaveLength(2);

      // Bill 1 fully settled (100 allocated)
      const updated1 = await Bill.findById(bill1._id);
      expect(updated1.paidAmount).toBe(100);
      expect(updated1.dueAmount).toBe(0);
      expect(updated1.status).toBe("Completed");

      // Bill 2 partially settled (50 allocated, 150 due remaining)
      const updated2 = await Bill.findById(bill2._id);
      expect(updated2.paidAmount).toBe(50);
      expect(updated2.dueAmount).toBe(150);
      expect(updated2.status).toBe("Due");
    });

    test("supports manual allocations across specific orders", async () => {
      const bill1 = await Bill.create({
        billNumber: "FLTY000035",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 0,
        dueAmount: 100,
        status: "Due",
      });

      const bill2 = await Bill.create({
        billNumber: "FLTY000036",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 200, amount: 200 }],
        totalAmount: 200,
        paidAmount: 0,
        dueAmount: 200,
        status: "Due",
      });

      req.user = adminUser;
      req.body = {
        customerId: testCustomer._id,
        amount: 80,
        allocations: [
          { billId: bill1._id, amount: 30 },
          { billId: bill2._id, amount: 50 },
        ],
      };

      await recordCustomerPayment(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.success).toBe(true);
      expect(result.allocatedBills).toHaveLength(2);

      const updated1 = await Bill.findById(bill1._id);
      expect(updated1.paidAmount).toBe(30);
      expect(updated1.dueAmount).toBe(70);

      const updated2 = await Bill.findById(bill2._id);
      expect(updated2.paidAmount).toBe(50);
      expect(updated2.dueAmount).toBe(150);
    });

    test("returns 400 when manual allocation amount exceeds bill dueAmount", async () => {
      const bill1 = await Bill.create({
        billNumber: "FLTY000037",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 50,
        dueAmount: 50,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      const bill2 = await Bill.create({
        billNumber: "FLTY000037B",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 50,
        dueAmount: 50,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      req.user = adminUser;
      req.body = {
        customerId: testCustomer._id,
        amount: 80, // Total due is 100, so payVal <= totalOutstandingDue passes
        allocations: [{ billId: bill1._id, amount: 80 }], // But 80 > bill1 due of 50
      };

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("exceeds due amount") })
      );
    });

    test("returns 400 when sum of allocations does not match total payment amount", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000038",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 0,
        dueAmount: 100,
        status: "Due",
      });

      req.user = adminUser;
      req.body = {
        customerId: testCustomer._id,
        amount: 100,
        allocations: [{ billId: bill._id, amount: 40 }], // 40 != 100
      };

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("does not match payment amount") })
      );
    });

    test("handles errors with 500 status in recordCustomerPayment", async () => {
      req.user = adminUser;
      req.body = { customerId: testCustomer._id, amount: 50 };
      jest.spyOn(Bill, "find").mockImplementationOnce(() => {
        throw new Error("Find Error");
      });

      await recordCustomerPayment(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      Bill.find.mockRestore();
    });
  });

  describe("Additional Error Paths & Branch Coverage", () => {
    test("handles 500 in getById, getNextBillNumber, create, update, and delete", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      jest.spyOn(Bill, "findById").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await getById(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Bill, "find").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await getNextBillNumber(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      req.body = { customerId: testCustomer._id, items: [{ name: "Test Shampoo", quantity: 1, rate: 150 }] };
      jest.spyOn(Customer, "findById").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Bill, "findById").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Bill, "findById").mockImplementationOnce(() => {
        throw new Error("DB Crash");
      });
      await deleteBill(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      Customer.findById.mockRestore();
      Bill.findById.mockRestore();
      Bill.find.mockRestore();
    });

    test("update: allows admin to update customer, items, and salespersonId", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000039",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 0,
        status: "Due",
      });

      const newCustomer = await Customer.create({
        name: "Second Customer",
        phone: "9870098765",
        address: "New Street",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.body = {
        customerId: newCustomer._id,
        salespersonId: salespersonUser._id,
        items: [{ name: "Test Shampoo", quantity: 2, rate: 150 }],
        discount: 20,
        billDate: "2026-10-15",
      };

      await update(req, res);
      expect(res.json).toHaveBeenCalled();
      const updated = res.json.mock.calls[0][0];
      expect(updated.customerName).toBe("Second Customer");
      expect(updated.discount).toBe(20);
    });

    test("deletePayment: returns 400 when order is Cancelled", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000040",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 50,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Cancelled",
      });

      req.user = adminUser;
      req.params.id = bill._id;
      req.params.paymentId = bill.payments[0]._id.toString();

      await deletePayment(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Cannot modify payments for a cancelled order" });
    });

    test("deletePayment: returns 403 when salesperson is not the bill's salesperson", async () => {
      const bill = await Bill.create({
        billNumber: "FLTY000041",
        customer: { id: testCustomer._id, name: testCustomer.name, phone: testCustomer.phone, address: testCustomer.address },
        salesperson: adminUser._id,
        items: [{ name: "Test Shampoo", quantity: 1, rate: 150, amount: 150 }],
        totalAmount: 150,
        paidAmount: 50,
        payments: [{ amount: 50, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Due",
      });

      req.user = salespersonUser;
      req.params.id = bill._id;
      req.params.paymentId = bill.payments[0]._id.toString();

      await deletePayment(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ message: "Not authorized to modify this bill" });
    });
  });
});

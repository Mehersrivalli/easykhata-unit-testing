const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

jest.mock("@server/db", () => jest.fn().mockResolvedValue());

const app = require("@server/app");
const Bill = require("@server/models/Bill");
const User = require("@server/models/User");
const Customer = require("@server/models/Customer");

describe("Report Routes (/api/reports)", () => {
  const secret = process.env.JWT_SECRET || "test_dummy_jwt_secret_key_12345";
  let adminUser;
  let adminToken;
  let salesUser;
  let salesToken;
  let customer;

  beforeEach(async () => {
    adminUser = await User.create({
      name: "Admin User",
      role: "flty_admin",
      phone: "9876543210",
      password: "password123",
      isActive: true,
    });
    adminToken = jwt.sign({ id: adminUser._id }, secret);

    salesUser = await User.create({
      name: "Sales Rep",
      role: "salesperson",
      phone: "9876543211",
      password: "password123",
      isActive: true,
    });
    salesToken = jwt.sign({ id: salesUser._id }, secret);

    customer = await Customer.create({
      name: "Report Customer",
      phone: "9876543222",
      address: "100 MG Road",
    });
  });

  test("GET /api/reports/revenue: returns 403 for salesperson", async () => {
    const res = await request(app)
      .get("/api/reports/revenue")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(res.status).toBe(403);
  });

  test("GET /api/reports/revenue: returns revenue summary for admin and confirms date boundary", async () => {
    // CONFIRM: current behavior: reportController uses month parameter (YYYY-MM),
    // building startDate = new Date(year, mon - 1, 1) and endDate = new Date(year, mon, 1) (exclusive upper bound)
    // with query { $gte: startDate, $lt: endDate }.
    // Therefore, any bill on the final day of the month up to 23:59:59.999 local time
    // is included because it is strictly less than midnight of the 1st of the next month.
    await Bill.create({
      billNumber: "INV-R1",
      customer: { id: customer._id, name: customer.name, phone: customer.phone, address: customer.address },
      salesperson: salesUser._id,
      totalAmount: 2000,
      discount: 200,
      payments: [{ amount: 1800, method: "cash", date: new Date() }],
      billDate: new Date(2026, 9, 15, 10, 0, 0),
      items: [{ name: "Product 1", quantity: 2, rate: 1000, amount: 2000 }],
    });

    // Also create a bill on the final millisecond of October in local time
    await Bill.create({
      billNumber: "INV-R2",
      customer: { id: customer._id, name: customer.name, phone: customer.phone, address: customer.address },
      salesperson: salesUser._id,
      totalAmount: 1000,
      discount: 0,
      payments: [{ amount: 500, method: "cash", date: new Date() }],
      billDate: new Date(2026, 9, 31, 23, 59, 59, 999),
      items: [{ name: "Product 2", quantity: 1, rate: 1000, amount: 1000 }],
    });

    const res = await request(app)
      .get("/api/reports/revenue?month=2026-10")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.revenueData).toBeDefined();
    // 1800 from INV-R1 (2000 - 200) + 1000 from INV-R2 = 2800 total revenue
    expect(res.body.revenueData.totalRevenue).toBe(2800);
    expect(res.body.revenueData.outstandingAmount).toBe(500);
    expect(res.body.revenueData.completedBills).toBe(1); // INV-R1 is completed
    expect(res.body.revenueData.totalBills).toBe(2);
  });

  test("GET /api/reports/revenue: CONFIRM custom startDate/endDate are ignored by reportController", async () => {
    // CONFIRM: reportController only reads req.query.month; if custom startDate / endDate are passed,
    // they are ignored and reportController defaults to current month
    const res = await request(app)
      .get("/api/reports/revenue?startDate=2026-01-01&endDate=2026-01-31")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.revenueData).toBeDefined();
  });

  test("GET /api/reports/revenue: // CONFIRM custom date range with endDate 2026-10-31 excludes bill dated 31/10 at 15:00", async () => {
    // CONFIRM: In reportController.js lines 63 and 71-82:
    // 1. reportController.js only destructures { month, salespersonId } from req.query.
    // 2. Custom date query parameters (?startDate=2026-10-01&endDate=2026-10-31) are completely ignored.
    // 3. Without `month`, it defaults to the current calendar month.
    // 4. Consequently, a bill created on 31/10 at 15:00 is completely excluded from the report when querying with endDate=2026-10-31.
    // 5. In contrast, auditLogController.js (lines 74-78) explicitly converts endDate to 23:59:59.999.
    await Bill.create({
      billNumber: "INV-OCT-31-CONFIRM",
      customer: { id: customer._id, name: customer.name, phone: customer.phone, address: customer.address },
      salesperson: salesUser._id,
      totalAmount: 5000,
      discount: 0,
      payments: [{ amount: 5000, method: "cash", date: new Date(2026, 9, 31, 15, 0, 0) }],
      billDate: new Date(2026, 9, 31, 15, 0, 0),
      items: [{ name: "Afternoon Product", quantity: 5, rate: 1000, amount: 5000 }],
    });

    const res = await request(app)
      .get("/api/reports/revenue?startDate=2026-10-01&endDate=2026-10-31")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    // Bill from 31/10 at 15:00 is excluded because custom endDate is ignored by reportController
    expect(res.body.revenueData.totalRevenue).toBe(0);
    expect(res.body.revenueData.totalBills).toBe(0);
  });

  test("GET /api/reports/salesperson: salesperson sees own performance", async () => {
    await Bill.create({
      billNumber: "INV-SP-1",
      customer: { id: customer._id, name: customer.name, phone: customer.phone, address: customer.address },
      salesperson: salesUser._id,
      totalAmount: 1500,
      discount: 0,
      payments: [{ amount: 1000, method: "cash", date: new Date() }],
      billDate: new Date(2026, 9, 10),
      items: [{ name: "Item", quantity: 1, rate: 1500, amount: 1500 }],
    });

    const res = await request(app)
      .get("/api/reports/salesperson?month=2026-10")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(res.status).toBe(200);
    expect(res.body.summary).toBeDefined();
    expect(res.body.summary.totalBilled).toBe(1500);
    expect(res.body.summary.totalCollected).toBe(1000);
    expect(res.body.summary.totalDue).toBe(500);
  });

  test("GET /api/reports/outstanding: returns aging and unpaid bill totals", async () => {
    await Bill.create({
      billNumber: "INV-DUE-1",
      customer: { id: customer._id, name: customer.name, phone: customer.phone, address: customer.address },
      salesperson: salesUser._id,
      totalAmount: 1500,
      payments: [{ amount: 500, method: "cash", date: new Date() }],
      billDate: new Date(2026, 8, 1),
      items: [{ name: "Item", quantity: 1, rate: 1500, amount: 1500 }],
    });

    const res = await request(app)
      .get("/api/reports/outstanding")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].dueAmount).toBe(1000);
  });
});

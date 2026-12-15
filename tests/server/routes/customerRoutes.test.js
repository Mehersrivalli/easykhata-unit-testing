const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

jest.mock("@server/db", () => jest.fn().mockResolvedValue());

const app = require("@server/app");
const Customer = require("@server/models/Customer");
const Bill = require("@server/models/Bill");
const User = require("@server/models/User");

describe("Customer Routes (/api/customers)", () => {
  const secret = process.env.JWT_SECRET || "test_dummy_jwt_secret_key_12345";
  let adminUser;
  let adminToken;
  let salesUser;
  let salesToken;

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
  });

  test("GET /api/customers: returns list of customers", async () => {
    await Customer.create({
      name: "Shop Alpha",
      phone: "9876543210",
      address: "10 Commercial St",
    });

    const res = await request(app)
      .get("/api/customers")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].name).toBe("Shop Alpha");
  });

  test("POST /api/customers: creates customer or returns 400 when missing fields", async () => {
    // Missing required fields
    const badRes = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Incomplete Customer" });

    expect(badRes.status).toBe(400);

    // Valid customer creation
    const newCust = {
      name: "Valid Customer",
      phone: "9123456789",
      address: "MG Road, Bengaluru",
    };

    const goodRes = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(newCust);

    expect([200, 201]).toContain(goodRes.status);
    expect(goodRes.body.name).toBe("Valid Customer");
  });

  test("GET /api/customers/search/phone: searches customers by phone query", async () => {
    await Customer.create({
      name: "Target Customer",
      phone: "9876543299",
      address: "Bengaluru",
    });

    const res = await request(app)
      .get("/api/customers/search/phone?phone=9876")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].phone).toBe("9876543299");
  });

  test("GET /api/customers/:id/bills: returns customer ledger and orders", async () => {
    const cust = await Customer.create({
      name: "Ledger Customer",
      phone: "9876543288",
      address: "Market Road",
    });

    await Bill.create({
      billNumber: "INV-CUST-1",
      customer: { id: cust._id, name: cust.name, phone: cust.phone, address: cust.address },
      salesperson: adminUser._id,
      totalAmount: 1500,
      paidAmount: 500,
      dueAmount: 1000,
      status: "Due",
      billDate: new Date("2026-10-01"),
      items: [{ name: "Product A", quantity: 1, rate: 1500, amount: 1500 }],
    });

    const res = await request(app)
      .get(`/api/customers/${cust._id}/bills`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toBeDefined();
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].billNumber).toBe("INV-CUST-1");
  });

  test("DELETE /api/customers/:id: salesperson gets 403, admin can delete customer", async () => {
    const cust = await Customer.create({
      name: "To Delete",
      phone: "9876543277",
      address: "Some address",
    });

    const salesRes = await request(app)
      .delete(`/api/customers/${cust._id}`)
      .set("Authorization", `Bearer ${salesToken}`);

    expect(salesRes.status).toBe(403);

    const adminRes = await request(app)
      .delete(`/api/customers/${cust._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.message).toMatch(/removed|deleted/i);
  });
});

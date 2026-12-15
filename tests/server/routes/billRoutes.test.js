const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

jest.mock("@server/db", () => jest.fn().mockResolvedValue());

const app = require("@server/app");
const Bill = require("@server/models/Bill");
const Customer = require("@server/models/Customer");
const Product = require("@server/models/Product");
const User = require("@server/models/User");

describe("Bill Routes (/api/bills)", () => {
  const secret = process.env.JWT_SECRET || "test_dummy_jwt_secret_key_12345";
  let adminUser;
  let adminToken;
  let salesUser;
  let salesToken;
  let testCustomer;
  let testProduct;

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

    testCustomer = await Customer.create({
      name: "Acme Customer",
      phone: "9123456780",
      address: "123 Main Street, Bangalore",
    });

    testProduct = await Product.create({
      name: "FLTY Cap",
      createdBy: adminUser._id,
      inStock: 50,
      variants: [{ name: "Red", sku: "CAP-R" }],
    });
  });

  test("GET /api/bills: returns 401 when unauthenticated", async () => {
    const res = await request(app).get("/api/bills");
    expect(res.status).toBe(401);
  });

  test("GET /api/bills: returns 200 and list of bills", async () => {
    await Bill.create({
      billNumber: "INV-100",
      customer: {
        id: testCustomer._id,
        name: testCustomer.name,
        phone: testCustomer.phone,
        address: testCustomer.address,
      },
      salesperson: adminUser._id,
      totalAmount: 500,
      discount: 0,
      paidAmount: 500,
      dueAmount: 0,
      status: "Completed",
      items: [{ name: "FLTY Cap", quantity: 1, rate: 500, amount: 500 }],
    });

    const res = await request(app)
      .get("/api/bills")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].billNumber).toBe("INV-100");
  });

  test("GET /api/bills/:id: returns 404 for unknown id", async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app)
      .get(`/api/bills/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/not found/i);
  });

  test("POST /api/bills: returns 400 when required fields are missing", async () => {
    const res = await request(app)
      .post("/api/bills")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ totalAmount: 500 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/customer and items/i);
  });

  test("POST /api/bills: creates a bill, deducts product stock, and returns 201", async () => {
    const payload = {
      customerId: testCustomer._id.toString(),
      items: [
        {
          name: "FLTY Cap",
          quantity: 2,
          rate: 500,
          discount: 50,
          amount: 950,
        },
      ],
      paidAmount: 450,
      paymentMethod: "Cash",
    };

    const res = await request(app)
      .post("/api/bills")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expect([200, 201]).toContain(res.status);
    expect(res.body.billNumber).toBeDefined();
    expect(res.body.dueAmount).toBe(550); // total 1000 - discount 450 = 550
    expect(res.body.status).toBe("Due");

    // Verify product outStock increment (Easy Khata tracks sold quantity via outStock)
    const updatedProd = await Product.findById(testProduct._id);
    expect(updatedProd.outStock).toBe(2);
  });

  test("POST /api/bills/:id/payments: adds payment to bill and updates status", async () => {
    const bill = await Bill.create({
      billNumber: "INV-PAY-1",
      customer: {
        id: testCustomer._id,
        name: testCustomer.name,
        phone: testCustomer.phone,
        address: testCustomer.address,
      },
      salesperson: adminUser._id,
      totalAmount: 1000,
      paidAmount: 500,
      dueAmount: 500,
      status: "Due",
      items: [{ name: "FLTY Cap", quantity: 2, rate: 500, amount: 1000 }],
      payments: [{ amount: 500, paymentMethod: "Cash" }],
    });

    const res = await request(app)
      .post(`/api/bills/${bill._id}/payments`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        amount: 500,
        paymentMethod: "UPI",
      });

    expect(res.status).toBe(200);
    expect(res.body.dueAmount).toBe(0);
    expect(res.body.status).toBe("Completed");
    expect(res.body.payments.length).toBe(2);
  });

  test("DELETE /api/bills/:id: salesperson gets 403, admin deletes bill", async () => {
    const bill = await Bill.create({
      billNumber: "INV-DEL-1",
      customer: {
        id: testCustomer._id,
        name: testCustomer.name,
        phone: testCustomer.phone,
        address: testCustomer.address,
      },
      salesperson: adminUser._id,
      totalAmount: 500,
      dueAmount: 500,
      status: "Due",
      items: [{ name: "FLTY Cap", quantity: 1, rate: 500, amount: 500 }],
    });

    // Salesperson forbidden
    const salesRes = await request(app)
      .delete(`/api/bills/${bill._id}`)
      .set("Authorization", `Bearer ${salesToken}`);

    expect(salesRes.status).toBe(403);

    // Admin allowed
    const adminRes = await request(app)
      .delete(`/api/bills/${bill._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.message).toMatch(/deleted/i);
  });

  test("GET /api/bills/next-number: generates sequential next bill number", async () => {
    const res = await request(app)
      .get("/api/bills/next-number")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.nextBillNumber).toBeDefined();
    expect(typeof res.body.nextBillNumber).toBe("string");
  });
});

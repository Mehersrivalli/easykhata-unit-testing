const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

jest.mock("@server/db", () => jest.fn().mockResolvedValue());

const app = require("@server/app");
const Product = require("@server/models/Product");
const User = require("@server/models/User");

describe("Product Routes (/api/products)", () => {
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

  test("GET /api/products: returns products for authenticated users", async () => {
    const prod = await Product.create({
      name: "FLTY Cotton Cap",
      createdBy: adminUser._id,
      inStock: 100,
      variants: [{ name: "Red", sku: "CAP-R" }],
    });

    // Assign product to salesperson
    salesUser.assignedProducts = [prod._id];
    await salesUser.save();

    const res = await request(app)
      .get("/api/products")
      .set("Authorization", `Bearer ${salesToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(1);
    expect(res.body[0].name).toBe("FLTY Cotton Cap");
  });

  test("POST /api/products: returns 403 for salesperson", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${salesToken}`)
      .send({ name: "Forbidden Product" });

    expect(res.status).toBe(403);
  });

  test("POST /api/products: creates product with optional variants for admin", async () => {
    const newProd = {
      name: "Registered Cap With Variants",
      variants: [{ name: "500g" }, { name: "1kg" }],
    };

    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(newProd);

    expect([200, 201]).toContain(res.status);
    expect(res.body.name).toBe("Registered Cap With Variants");
    expect(res.body.variants.length).toBe(2);
  });

  test("POST /api/products: returns 400 when product name is duplicate for same user", async () => {
    await Product.create({
      name: "Existing Product",
      createdBy: adminUser._id,
    });

    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Existing Product" });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already exists/i);
  });

  test("DELETE /api/products/:id: deletes product for admin", async () => {
    const prod = await Product.create({
      name: "Product To Delete",
      createdBy: adminUser._id,
    });

    const res = await request(app)
      .delete(`/api/products/${prod._id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });
});

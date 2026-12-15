const mongoose = require("mongoose");
const Product = require("@server/models/Product");

describe("Product Model & Variants", () => {
  const validUser = new mongoose.Types.ObjectId();

  test("creates valid product without variants", async () => {
    const prod = new Product({
      name: "Standard Cotton Shirt",
      createdBy: validUser,
      inStock: 50,
    });

    await prod.validate();

    expect(prod.name).toBe("Standard Cotton Shirt");
    expect(prod.variants).toEqual([]);
    expect(prod.inStock).toBe(50);
  });

  test("creates product with trimmed variants", async () => {
    const prod = new Product({
      name: "FLTY Cap",
      createdBy: validUser,
      variants: [
        { name: "  Small  ", sku: "  CAP-S  " },
        { name: "Medium", sku: "CAP-M" },
      ],
    });

    await prod.validate();

    expect(prod.variants.length).toBe(2);
    expect(prod.variants[0].name).toBe("Small");
    expect(prod.variants[0].sku).toBe("CAP-S");
    expect(prod.variants[1].name).toBe("Medium");
  });

  test("rejects missing product name or missing createdBy", async () => {
    const prod = new Product({});

    let err;
    try {
      await prod.validate();
    } catch (e) {
      err = e;
    }

    expect(err).toBeDefined();
    expect(err.errors["name"]).toBeDefined();
    expect(err.errors["createdBy"]).toBeDefined();
  });

  test("rejects empty variant name", async () => {
    const prod = new Product({
      name: "FLTY Bottle",
      createdBy: validUser,
      variants: [{ name: "" }],
    });

    let err;
    try {
      await prod.validate();
    } catch (e) {
      err = e;
    }

    expect(err).toBeDefined();
    expect(err.errors["variants.0.name"]).toBeDefined();
  });

  test("rejects negative stock counts", async () => {
    const prod = new Product({
      name: "FLTY Mug",
      createdBy: validUser,
      inStock: -5,
      outStock: -1,
    });

    let err;
    try {
      await prod.validate();
    } catch (e) {
      err = e;
    }

    expect(err).toBeDefined();
    expect(err.errors["inStock"]).toBeDefined();
    expect(err.errors["outStock"]).toBeDefined();
  });
});

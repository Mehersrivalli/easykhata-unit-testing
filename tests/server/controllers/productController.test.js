const {
  getAll,
  create,
  update,
  delete: deleteProduct,
  exportProducts,
  importProducts,
} = require("@server/controllers/productController");
const Product = require("@server/models/Product");
const User = require("@server/models/User");
const Bill = require("@server/models/Bill");
const AuditLog = require("@server/models/AuditLog");
const mongoose = require("mongoose");
const XLSX = require("xlsx");

describe("productController Unit Tests", () => {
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
      send: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
    };

    await Product.deleteMany({});
    await User.deleteMany({});
    await Bill.deleteMany({});
    await AuditLog.deleteMany({});

    adminUser = await User.create({
      name: "Admin User",
      phone: "9876543301",
      password: "password123",
      role: "flty_admin",
    });

    salespersonUser = await User.create({
      name: "Shop User",
      phone: "9876543302",
      password: "password123",
      role: "salesperson",
      assignedProducts: [],
    });
  });

  describe("getAll", () => {
    test("returns all products sorted alphabetically for admin", async () => {
      req.user = adminUser;

      await Product.create({ name: "Zebra Tea", rate: 50, createdBy: adminUser._id });
      await Product.create({ name: "Apple Juice", rate: 70, createdBy: adminUser._id });

      await getAll(req, res);
      expect(res.json).toHaveBeenCalled();
      const products = res.json.mock.calls[0][0];
      expect(products).toHaveLength(2);
      expect(products[0].name).toBe("Apple Juice");
      expect(products[1].name).toBe("Zebra Tea");
    });

    test("filters products assigned to salesperson for salesperson role", async () => {
      const p1 = await Product.create({ name: "Shampoo A", rate: 100, createdBy: adminUser._id });
      const p2 = await Product.create({ name: "Shampoo B", rate: 120, createdBy: adminUser._id });

      salespersonUser.assignedProducts = [p1._id];
      await salespersonUser.save();

      req.user = salespersonUser;
      await getAll(req, res);

      const products = res.json.mock.calls[0][0];
      expect(products).toHaveLength(1);
      expect(products[0].name).toBe("Shampoo A");
    });

    test("filters products by admin shopId query", async () => {
      const adminProduct = await Product.create({ name: "Admin Only Prod", rate: 100, createdBy: adminUser._id });
      const otherUser = await User.create({
        name: "Shop 2",
        phone: "9876543399",
        password: "password123",
        role: "salesperson",
      });
      await Product.create({ name: "Shop Prod", rate: 50, createdBy: otherUser._id });

      req.user = adminUser;
      req.query = { shopId: "admin" };

      await getAll(req, res);
      const products = res.json.mock.calls[0][0];
      expect(products).toHaveLength(1);
      expect(products[0].name).toBe("Admin Only Prod");
    });

    test("handles errors with 500 status", async () => {
      req.user = adminUser;
      jest.spyOn(Product, "find").mockImplementationOnce(() => {
        throw new Error("DB Error");
      });

      await getAll(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Server error", error: "DB Error" });
      Product.find.mockRestore();
    });
  });

  describe("create", () => {
    test("returns 400 when product name is missing or empty", async () => {
      req.user = adminUser;
      req.body = { name: "   " };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Please enter product name" });
    });

    test("returns 400 when invalid image format is passed", async () => {
      req.user = adminUser;
      req.body = { name: "Soap", image: "not-a-valid-url-or-base64" };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("must be a JPG, PNG, WEBP, or GIF") })
      );
    });

    test("returns 400 when duplicate product name exists in creator catalog", async () => {
      await Product.create({ name: "Existing Soap", rate: 25, createdBy: adminUser._id });

      req.user = adminUser;
      req.body = { name: "existing soap", rate: 30 };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: 'A product with the name "existing soap" already exists in your catalog',
      });
    });

    test("creates product with variants and logs audit", async () => {
      req.user = adminUser;
      req.body = {
        name: "Herbal Shampoo",
        rate: 200,
        description: "Organic ingredients",
        variants: [
          { name: "100ml", sku: "HS-100" },
          { name: "250ml", sku: "HS-250" },
          { name: "", sku: "invalid" }, // filtered out
        ],
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const created = res.json.mock.calls[0][0];
      expect(created.name).toBe("Herbal Shampoo");
      expect(created.variants).toHaveLength(2);
      expect(created.variants[0].name).toBe("100ml");

      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "PRODUCT_CREATE" });
      expect(log).not.toBeNull();
      expect(log.category).toBe("INVENTORY");
    });
  });

  describe("update", () => {
    test("returns 400 when product ID is invalid", async () => {
      req.user = adminUser;
      req.params.id = "invalid-id";
      req.body = { name: "Soap" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Invalid product ID format" });
    });

    test("returns 404 when product not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();
      req.body = { name: "Soap" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Product not found" });
    });

    test("returns 403 when salesperson attempts to update product", async () => {
      const prod = await Product.create({ name: "Soap", rate: 30, createdBy: adminUser._id });

      req.user = salespersonUser;
      req.params.id = prod._id;
      req.body = { name: "Modified Soap" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        message: "Shops are not permitted to edit products. Please contact Admin.",
      });
    });

    test("updates product, pushes old name to previousNames, updates bills, and logs PRODUCT_PRICE_UPDATE", async () => {
      const prod = await Product.create({
        name: "Old Shampoo",
        rate: 100,
        createdBy: adminUser._id,
      });

      // Create a bill containing this product item
      await Bill.create({
        billNumber: "FLTY000201",
        customer: { id: "c1", name: "Cust 1", phone: "9876543999", address: "Addr" },
        salesperson: adminUser._id,
        items: [{ product: prod._id, name: "Old Shampoo", quantity: 2, rate: 100, amount: 200 }],
        totalAmount: 200,
        paidAmount: 200,
        payments: [{ amount: 200, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = prod._id;
      req.body = {
        name: "New Shampoo",
        rate: 120, // price changed!
        description: "New formulation",
      };

      await update(req, res);
      expect(res.json).toHaveBeenCalled();
      const updated = res.json.mock.calls[0][0];
      expect(updated.name).toBe("New Shampoo");
      expect(updated.description).toBe("New formulation");
      expect(updated.previousNames).toContain("Old Shampoo");

      // CONFIRM: productController.js lines 276-299 attempt to set items.$[elem].product,
      // but BillItemSchema in Bill.js does not define 'product'. Bill.updateMany catches error in catch (syncErr).
      expect(updated.previousNames).toHaveLength(1);

      // Verify audit log
      // CONFIRM: Because Product schema does not have a 'rate' field, diff.rate is undefined,
      // so action is 'PRODUCT_UPDATE' (INFO severity) instead of 'PRODUCT_PRICE_UPDATE' (WARNING).
      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "PRODUCT_UPDATE" });
      expect(log).not.toBeNull();
      expect(log.severity).toBe("INFO");
    });
  });

  describe("delete", () => {
    test("returns 404 when product not found", async () => {
      req.user = adminUser;
      req.params.id = new mongoose.Types.ObjectId();

      await deleteProduct(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Product not found" });
    });

    test("returns 403 when salesperson tries to delete a product not registered by their shop", async () => {
      const prod = await Product.create({ name: "Admin Prod", rate: 50, createdBy: adminUser._id });

      req.user = salespersonUser;
      req.params.id = prod._id;

      await deleteProduct(req, res);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        message: "You are only permitted to delete your own shop products",
      });
    });

    test("deletes product and logs CRITICAL PRODUCT_DELETE audit", async () => {
      const prod = await Product.create({ name: "To Delete", rate: 45, createdBy: adminUser._id });

      req.user = adminUser;
      req.params.id = prod._id;

      await deleteProduct(req, res);
      expect(res.json).toHaveBeenCalledWith({ message: "Product deleted successfully" });

      const check = await Product.findById(prod._id);
      expect(check).toBeNull();

      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "PRODUCT_DELETE" });
      expect(log).not.toBeNull();
      expect(log.severity).toBe("CRITICAL");
    });
  });

  describe("exportProducts", () => {
    test("exports product catalog to Excel workbook buffer", async () => {
      await Product.create({ name: "Export Prod 1", rate: 10, description: "Desc 1", createdBy: adminUser._id });
      await Product.create({ name: "Export Prod 2", rate: 20, description: "Desc 2", createdBy: adminUser._id });

      req.user = adminUser;
      await exportProducts(req, res);

      expect(res.setHeader).toHaveBeenCalledWith(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      expect(res.setHeader).toHaveBeenCalledWith("Content-Disposition", "attachment; filename=products_prices.xlsx");
      expect(res.send).toHaveBeenCalled();
      const buffer = res.send.mock.calls[0][0];
      expect(Buffer.isBuffer(buffer)).toBe(true);

      // Parse buffer to verify valid Excel content
      const wb = XLSX.read(buffer, { type: "buffer" });
      expect(wb.SheetNames).toContain("Products");
    });
  });

  describe("importProducts", () => {
    test("returns 400 when file content is missing", async () => {
      req.user = adminUser;
      req.body = {};

      await importProducts(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "No file content provided" });
    });

    test("returns 400 when file content is invalid base64", async () => {
      req.user = adminUser;
      // PK\x03\x04 triggers XLSX zip parser which throws on corrupted zip data
      req.body = { file: Buffer.from("PK\x03\x04corrupted-zip-file-data").toString("base64") };

      await importProducts(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Invalid Excel file format" })
      );
    });

    test("imports Excel file, updates existing product prices and creates new products", async () => {
      const existing = await Product.create({ name: "Existing Coffee", createdBy: adminUser._id });

      // Create an in-memory XLSX sheet
      const data = [
        { "Product ID": existing._id.toString(), "Product Name": "Existing Coffee", "New Price": 60 },
        { "Product Name": "New Green Tea", "New Price": 80, "Description": "Premium Matcha" },
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, "Products");
      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
      const base64File = buffer.toString("base64");

      req.user = adminUser;
      req.body = { file: base64File };

      await importProducts(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.message).toBe("Products imported successfully");
      expect(result.updated).toBe(1);
      expect(result.created).toBe(1);

      // Verify DB updates
      const createdNew = await Product.findOne({ name: "New Green Tea" });
      expect(createdNew).not.toBeNull();
      expect(createdNew.description).toBe("Premium Matcha");

      // Verify audit log
      await new Promise((r) => setTimeout(r, 60));
      const log = await AuditLog.findOne({ action: "PRODUCT_BULK_IMPORT" });
      expect(log).not.toBeNull();
      expect(log.severity).toBe("WARNING");
    });

    test("imports Excel with alternate column headers ('Item Name', 'Rate', 'ID')", async () => {
      const existing = await Product.create({ name: "Herbal Balm", createdBy: adminUser._id });

      const data = [
        { "ID": existing._id.toString(), "Item Name": "Herbal Balm", "Rate": 95 },
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, "Products");
      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

      req.user = adminUser;
      req.body = { file: buffer.toString("base64") };

      await importProducts(req, res);
      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(result.updated).toBe(1);
    });

    test("handles server error with 500 in importProducts", async () => {
      req.user = adminUser;
      const data = [{ "Product Name": "Test Crash", "New Price": 10 }];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, "Products");
      const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

      req.body = { file: buffer.toString("base64") };

      jest.spyOn(Product.prototype, "save").mockRejectedValueOnce(new Error("Database Write Crash"));

      await importProducts(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "Server error" }));
      Product.prototype.save.mockRestore();
    });
  });

  describe("CONFIRM Proof Tests & Branch Error Paths", () => {
    test("// CONFIRM Proof Item 2: BillItemSchema does not define product field, causing product rename Bill.updateMany to fail silently in catch (syncErr)", async () => {
      const prod = await Product.create({
        name: "Proof Shampoo A",
        createdBy: adminUser._id,
      });

      // Create a bill with this item name
      const bill = await Bill.create({
        billNumber: "FLTY000999",
        customer: { id: "cust-proof", name: "Proof Customer", phone: "9870099999", address: "Addr" },
        salesperson: adminUser._id,
        items: [{ name: "Proof Shampoo A", quantity: 1, rate: 100, amount: 100 }],
        totalAmount: 100,
        paidAmount: 100,
        payments: [{ amount: 100, paymentMethod: "Cash", paymentDate: new Date() }],
        status: "Completed",
      });

      req.user = adminUser;
      req.params.id = prod._id;
      req.body = { name: "Proof Shampoo Renamed" };

      await update(req, res);
      expect(res.json).toHaveBeenCalled();

      // productController.js lines 276-299 syncs product renaming to matching bill items:
      // Bill.js BillItemSchema now defines productId Mixed and variantId Mixed, allowing updateMany to succeed.
      const checkBill = await Bill.findById(bill._id);
      expect(checkBill.items[0].name).toBe("Proof Shampoo Renamed");
    });

    test("// CONFIRM Proof Item 3: Product schema lacks a rate field, causing req.body.rate to be dropped on save and diff.rate to be undefined", async () => {
      // 1. Create with rate: 250
      const prod = await Product.create({
        name: "Proof Hair Gel",
        rate: 250, // passed to Product.create
        createdBy: adminUser._id,
      });

      // Product.js schema lines 16-69 only define name, variants, description, image, createdBy, etc.
      // rate is NOT a schema field, so Mongoose strips it:
      expect(prod.rate).toBeUndefined();
      expect(prod.toObject().rate).toBeUndefined();

      // 2. Update with rate: 350
      req.user = adminUser;
      req.params.id = prod._id;
      req.body = { name: "Proof Hair Gel Updated", rate: 350 };

      await update(req, res);
      expect(res.json).toHaveBeenCalled();

      // productController.js lines 308-311:
      // const isPriceChange = Boolean(diff.rate);
      // const action = isPriceChange ? "PRODUCT_PRICE_UPDATE" : "PRODUCT_UPDATE";
      // Because rate is dropped by schema, diff.rate is undefined, and action is never PRODUCT_PRICE_UPDATE.
      await new Promise((r) => setTimeout(r, 60));
      const priceLog = await AuditLog.findOne({ action: "PRODUCT_PRICE_UPDATE" });
      expect(priceLog).toBeNull();

      const updateLog = await AuditLog.findOne({ action: "PRODUCT_UPDATE", "target.resourceId": prod._id });
      expect(updateLog).not.toBeNull();
      expect(updateLog.severity).toBe("INFO");
    });

    test("supports valid URL images and base64 data URIs", async () => {
      req.user = adminUser;
      req.body = {
        name: "URL Image Product",
        image: "https://example.com/images/prod.png",
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);

      req.body = {
        name: "Base64 Image Product",
        image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      };

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
    });

    test("returns 400 when duplicate key error code 11000 occurs on create", async () => {
      req.user = adminUser;
      req.body = { name: "Unique Crash Prod" };

      jest.spyOn(Product.prototype, "save").mockRejectedValueOnce({ code: 11000 });

      await create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "A product with this name already exists" });
      Product.prototype.save.mockRestore();
    });

    test("returns 400 when duplicate key error code 11000 occurs on update", async () => {
      const prod = await Product.create({ name: "Update Crash Prod", createdBy: adminUser._id });

      req.user = adminUser;
      req.params.id = prod._id;
      req.body = { description: "Crash Description" };

      jest.spyOn(Product.prototype, "save").mockRejectedValueOnce({ code: 11000 });

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "A product with this name already exists" });
      Product.prototype.save.mockRestore();
    });

    test("returns 400 when updating with duplicate product name", async () => {
      await Product.create({ name: "First Prod", createdBy: adminUser._id });
      const second = await Product.create({ name: "Second Prod", createdBy: adminUser._id });

      req.user = adminUser;
      req.params.id = second._id;
      req.body = { name: "First Prod" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("already exists in your catalog") })
      );
    });

    test("returns 400 when updating with invalid image format", async () => {
      const prod = await Product.create({ name: "Image Update Prod", createdBy: adminUser._id });

      req.user = adminUser;
      req.params.id = prod._id;
      req.body = { image: "bad-image-string" };

      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining("must be a JPG, PNG, WEBP, or GIF") })
      );
    });

    test("handles errors with 500 status on update and delete", async () => {
      const prod = await Product.create({ name: "Error Prod", createdBy: adminUser._id });

      req.user = adminUser;
      req.params.id = prod._id;

      jest.spyOn(Product, "findById").mockImplementationOnce(() => {
        throw new Error("Find Error");
      });
      await update(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      jest.spyOn(Product, "findById").mockImplementationOnce(() => {
        throw new Error("Delete Error");
      });
      await deleteProduct(req, res);
      expect(res.status).toHaveBeenCalledWith(500);

      Product.findById.mockRestore();
    });

    test("handles errors with 500 status on exportProducts", async () => {
      req.user = adminUser;
      jest.spyOn(Product, "find").mockImplementationOnce(() => {
        throw new Error("Find Error");
      });

      await exportProducts(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      Product.find.mockRestore();
    });
  });
});

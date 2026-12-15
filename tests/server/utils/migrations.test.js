const cleanUnwantedBillFields = require("@server/utils/cleanUnwantedBillFields");
const migrateProductIndexes = require("@server/utils/migrateProductIndexes");
const migrateUserIndexes = require("@server/utils/migrateUserIndexes");
const migrateProductsToGst = require("@server/utils/migrateProductsToGst");
const migrateItemDiscounts = require("@server/utils/migrateItemDiscounts");

const Bill = require("@server/models/Bill");
const Product = require("@server/models/Product");
const User = require("@server/models/User");
const logger = require("@server/utils/logger");

jest.mock("@server/models/Bill", () => ({
  collection: {
    updateMany: jest.fn(),
  },
  find: jest.fn(),
  updateOne: jest.fn(),
}));

jest.mock("@server/models/Product", () => ({
  collection: {
    indexes: jest.fn(),
    dropIndex: jest.fn(),
  },
  syncIndexes: jest.fn(),
  updateMany: jest.fn(),
}));

jest.mock("@server/models/User", () => ({
  collection: {
    indexes: jest.fn(),
    dropIndex: jest.fn(),
  },
  syncIndexes: jest.fn(),
}));

describe("Server Database Migration Scripts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("cleanUnwantedBillFields", () => {
    it("successfully unsets unwanted fields and logs count", async () => {
      Bill.collection.updateMany.mockResolvedValueOnce({ modifiedCount: 5 });

      await cleanUnwantedBillFields();

      expect(Bill.collection.updateMany).toHaveBeenCalledWith(
        {},
        {
          $unset: {
            deliveryStatus: "",
            isEntered: "",
            orderType: "",
          },
        }
      );
    });

    it("catches and logs errors without throwing", async () => {
      Bill.collection.updateMany.mockRejectedValueOnce(new Error("Mongo update error"));
      const spy = jest.spyOn(logger, "error").mockImplementation(() => {});

      await expect(cleanUnwantedBillFields()).resolves.not.toThrow();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe("migrateProductIndexes", () => {
    it("drops global unique name_1 index if present and syncs indexes", async () => {
      Product.collection.indexes.mockResolvedValueOnce([
        { name: "name_1", unique: true },
        { name: "category_1" },
      ]);
      Product.collection.dropIndex.mockResolvedValueOnce(true);
      Product.syncIndexes.mockResolvedValueOnce({});

      await migrateProductIndexes();

      expect(Product.collection.dropIndex).toHaveBeenCalledWith("name_1");
      expect(Product.syncIndexes).toHaveBeenCalled();
    });

    it("does not drop index if global unique name_1 is not present", async () => {
      Product.collection.indexes.mockResolvedValueOnce([
        { name: "name_1_createdBy_1", unique: true },
      ]);
      Product.syncIndexes.mockResolvedValueOnce({});

      await migrateProductIndexes();

      expect(Product.collection.dropIndex).not.toHaveBeenCalled();
      expect(Product.syncIndexes).toHaveBeenCalled();
    });

    it("ignores NamespaceNotFound or code 26 errors", async () => {
      const err = new Error("ns not found");
      err.codeName = "NamespaceNotFound";
      Product.collection.indexes.mockRejectedValueOnce(err);
      const spy = jest.spyOn(logger, "error").mockImplementation(() => {});

      await migrateProductIndexes();
      expect(spy).not.toHaveBeenCalled();
    });

    it("logs unexpected errors", async () => {
      const err = new Error("Fatal Mongo error");
      err.code = 500;
      Product.collection.indexes.mockRejectedValueOnce(err);
      const spy = jest.spyOn(logger, "error").mockImplementation(() => {});

      await migrateProductIndexes();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe("migrateUserIndexes", () => {
    it("drops obsolete email_1 index and syncs indexes", async () => {
      User.collection.indexes.mockResolvedValueOnce([
        { name: "email_1", partialFilterExpression: undefined },
      ]);
      User.collection.dropIndex.mockResolvedValueOnce(true);
      User.syncIndexes.mockResolvedValueOnce({});

      await migrateUserIndexes();

      expect(User.collection.dropIndex).toHaveBeenCalledWith("email_1");
      expect(User.syncIndexes).toHaveBeenCalled();
    });

    it("does not drop email index if partialFilterExpression is present", async () => {
      User.collection.indexes.mockResolvedValueOnce([
        { name: "email_1", partialFilterExpression: { email: { $type: "string" } } },
      ]);
      User.syncIndexes.mockResolvedValueOnce({});

      await migrateUserIndexes();

      expect(User.collection.dropIndex).not.toHaveBeenCalled();
      expect(User.syncIndexes).toHaveBeenCalled();
    });

    it("handles errors gracefully", async () => {
      const err = new Error("User index error");
      err.code = 99;
      User.collection.indexes.mockRejectedValueOnce(err);
      const spy = jest.spyOn(logger, "error").mockImplementation(() => {});

      await migrateUserIndexes();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe("migrateProductsToGst", () => {
    it("updates non-GST products to GST and logs count", async () => {
      Product.updateMany.mockResolvedValueOnce({ modifiedCount: 3 });

      await migrateProductsToGst();

      expect(Product.updateMany).toHaveBeenCalledWith(
        { productType: { $ne: "GST" } },
        { $set: { productType: "GST" } }
      );
    });

    it("handles case where 0 products needed updating", async () => {
      Product.updateMany.mockResolvedValueOnce({ modifiedCount: 0 });

      await migrateProductsToGst();
      expect(Product.updateMany).toHaveBeenCalled();
    });

    it("catches and logs errors without throwing", async () => {
      Product.updateMany.mockRejectedValueOnce(new Error("Update failed"));
      const spy = jest.spyOn(logger, "error").mockImplementation(() => {});

      await expect(migrateProductsToGst()).resolves.not.toThrow();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe("migrateItemDiscounts", () => {
    it("skips if no candidate bills found", async () => {
      Bill.find.mockReturnValueOnce({
        lean: jest.fn().mockResolvedValueOnce([]),
      });

      await migrateItemDiscounts();
      expect(Bill.updateOne).not.toHaveBeenCalled();
    });

    it("backfills discounts using notes ||DISCOUNTS:{...}|| metadata", async () => {
      const mockCandidate = {
        _id: "bill-1",
        billNumber: "INV-100",
        discount: 50,
        notes: "Customer discount ||DISCOUNTS:{\"Item A\":50}||",
        items: [
          { product: "prod-1", name: "Item A", price: 500, amount: 500, quantity: 1, discount: 0 },
        ],
      };

      Bill.find.mockReturnValueOnce({
        lean: jest.fn().mockResolvedValueOnce([mockCandidate]),
      });
      Bill.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });

      await migrateItemDiscounts();

      expect(Bill.updateOne).toHaveBeenCalledWith(
        { _id: "bill-1" },
        expect.objectContaining({
          $set: expect.objectContaining({
            notes: "Customer discount",
            items: [
              expect.objectContaining({
                name: "Item A",
                discount: 50,
              }),
            ],
          }),
        })
      );
    });

    it("proportionally distributes discount if notes does not have DISCOUNTS token", async () => {
      const mockCandidate = {
        _id: "bill-2",
        billNumber: "INV-200",
        discount: 100,
        notes: "General discount",
        items: [
          { product: "p1", name: "Item 1", price: 300, amount: 300, quantity: 1, discount: 0 },
          { product: "p2", name: "Item 2", price: 700, amount: 700, quantity: 1, discount: 0 },
        ],
      };

      Bill.find.mockReturnValueOnce({
        lean: jest.fn().mockResolvedValueOnce([mockCandidate]),
      });
      Bill.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });

      await migrateItemDiscounts();

      expect(Bill.updateOne).toHaveBeenCalledWith(
        { _id: "bill-2" },
        expect.objectContaining({
          $set: expect.objectContaining({
            items: [
              expect.objectContaining({ name: "Item 1", discount: 30 }),
              expect.objectContaining({ name: "Item 2", discount: 70 }),
            ],
          }),
        })
      );
    });

    it("skips candidate if some items have discount and others do not (partial data)", async () => {
      const mockCandidate = {
        _id: "bill-3",
        billNumber: "INV-300",
        discount: 50,
        items: [
          { product: "p1", name: "Item 1", price: 200, quantity: 1, discount: 20 },
          { product: "p2", name: "Item 2", price: 200, quantity: 1, discount: 0 },
        ],
      };

      Bill.find.mockReturnValueOnce({
        lean: jest.fn().mockResolvedValueOnce([mockCandidate]),
      });

      await migrateItemDiscounts();
      expect(Bill.updateOne).not.toHaveBeenCalled();
    });
  });
});

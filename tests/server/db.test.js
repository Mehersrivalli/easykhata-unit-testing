const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const seedDataIfNeeded = require("@server/utils/seeder");
const syncLegacyCustomers = require("@server/utils/syncLegacyCustomers");
const migrateItemDiscounts = require("@server/utils/migrateItemDiscounts");
const migrateProductsToGst = require("@server/utils/migrateProductsToGst");
const migrateProductIndexes = require("@server/utils/migrateProductIndexes");
const migrateUserIndexes = require("@server/utils/migrateUserIndexes");
const cleanUnwantedBillFields = require("@server/utils/cleanUnwantedBillFields");
const connectDB = require("@server/db");

jest.mock("@server/utils/seeder", () => jest.fn().mockResolvedValue());
jest.mock("@server/utils/syncLegacyCustomers", () => jest.fn().mockResolvedValue());
jest.mock("@server/utils/migrateItemDiscounts", () => jest.fn().mockResolvedValue());
jest.mock("@server/utils/migrateProductsToGst", () => jest.fn().mockResolvedValue());
jest.mock("@server/utils/migrateProductIndexes", () => jest.fn().mockResolvedValue());
jest.mock("@server/utils/migrateUserIndexes", () => jest.fn().mockResolvedValue());
jest.mock("@server/utils/cleanUnwantedBillFields", () => jest.fn().mockResolvedValue());

describe("Database Connection Module (@server/db.js)", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("connectDB: connects to MongoDB and runs seeders and migrations", async () => {
    const connectSpy = jest.spyOn(mongoose, "connect").mockResolvedValueOnce(mongoose);

    await connectDB();

    expect(connectSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ serverSelectionTimeoutMS: 10000 })
    );
    expect(seedDataIfNeeded).toHaveBeenCalled();
    expect(syncLegacyCustomers).toHaveBeenCalled();
    expect(migrateItemDiscounts).toHaveBeenCalled();
    expect(migrateProductsToGst).toHaveBeenCalled();
    expect(migrateProductIndexes).toHaveBeenCalled();
    expect(migrateUserIndexes).toHaveBeenCalled();
    expect(cleanUnwantedBillFields).toHaveBeenCalled();
  });

  test("connectDB: in local environment when primary connection fails, launches MongoMemoryServer", async () => {
    process.env.NODE_ENV = "development";
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/flty_billing";

    const memServerSpy = jest.spyOn(MongoMemoryServer, "create").mockResolvedValue({
      getUri: () => "mongodb://inmemory.server/test",
      stop: jest.fn().mockResolvedValue(),
    });

    const connectSpy = jest
      .spyOn(mongoose, "connect")
      .mockRejectedValueOnce(new Error("Connection refused"))
      .mockResolvedValueOnce(mongoose);

    await connectDB();

    expect(memServerSpy).toHaveBeenCalled();
    expect(connectSpy).toHaveBeenCalledTimes(2);
    expect(seedDataIfNeeded).toHaveBeenCalled();
    memServerSpy.mockRestore();
  });

  test("connectDB: in production environment when connection fails, throws error", async () => {
    process.env.NODE_ENV = "production";
    process.env.MONGODB_URI = "mongodb+srv://user:pass@cluster.mongodb.net/flty_prod";

    jest
      .spyOn(mongoose, "connect")
      .mockRejectedValueOnce(new Error("Atlas cluster unreachable"));

    await expect(connectDB()).rejects.toThrow("Atlas cluster unreachable");
  });
});

const {
  migrateShopReferenceNumbers,
  indexToTwoLetterCode,
} = require("@server/utils/migrateShopReferenceNumbers");
const User = require("@server/models/User");
const Customer = require("@server/models/Customer");
const logger = require("@server/utils/logger");

describe("Shop Reference Numbers Migration (@server/utils/migrateShopReferenceNumbers.js)", () => {
  beforeEach(async () => {
    await User.deleteMany({});
    await Customer.deleteMany({});
    jest.clearAllMocks();
  });

  describe("indexToTwoLetterCode", () => {
    test("converts integer indices into 2-letter alphabetic codes (AA to ZZ)", () => {
      expect(indexToTwoLetterCode(0)).toBe("AA");
      expect(indexToTwoLetterCode(1)).toBe("AB");
      expect(indexToTwoLetterCode(25)).toBe("AZ");
      expect(indexToTwoLetterCode(26)).toBe("BA");
      expect(indexToTwoLetterCode(27)).toBe("BB");
      expect(indexToTwoLetterCode(51)).toBe("BZ");
      expect(indexToTwoLetterCode(675)).toBe("ZZ");
    });
  });

  describe("migrateShopReferenceNumbers", () => {
    test("skips migration when no salesperson shops exist", async () => {
      await User.create({
        name: "Admin Only",
        phone: "9876543201",
        password: "password123",
        role: "flty_admin",
      });

      await migrateShopReferenceNumbers();
      expect(logger.info).toHaveBeenCalledWith(
        expect.stringContaining("No shop accounts found to migrate")
      );
    });

    test("skips migration when all shops already have unique 2-alphabet reference numbers", async () => {
      await User.create({
        name: "Shop One",
        phone: "9876543201",
        password: "password123",
        role: "salesperson",
        referenceNumber: "AA",
      });
      await User.create({
        name: "Shop Two",
        phone: "9876543202",
        password: "password123",
        role: "salesperson",
        referenceNumber: "AB",
      });

      await migrateShopReferenceNumbers();
      expect(logger.info).toHaveBeenCalledWith(
        expect.stringContaining("All shops already have valid, unique 2-alphabet reference numbers")
      );
    });

    test("reassigns 2-letter codes sequentially and updates linked customers' shop_id", async () => {
      // Create shops with invalid or legacy reference numbers
      const shop1 = await User.create({
        name: "Shop Alpha",
        phone: "9876543201",
        password: "password123",
        role: "salesperson",
        referenceNumber: "SHOP-101",
      });
      const shop2 = await User.create({
        name: "Shop Beta",
        phone: "9876543202",
        password: "password123",
        role: "salesperson",
        referenceNumber: "",
      });

      // Create customers linked to shop1 via old referenceNumber
      const cust1 = await Customer.create({
        name: "Cust One",
        phone: "9871111111",
        address: "Address 1",
        shop_id: "SHOP-101",
      });
      const cust2 = await Customer.create({
        name: "Cust Two",
        phone: "9872222222",
        address: "Address 2",
        shop_id: "OTHER_SHOP",
      });

      await migrateShopReferenceNumbers();

      const updatedShop1 = await User.findById(shop1._id);
      const updatedShop2 = await User.findById(shop2._id);

      expect(updatedShop1.referenceNumber).toBe("AA");
      expect(updatedShop2.referenceNumber).toBe("AB");

      // Verify cust1 shop_id was updated from SHOP-101 to AA
      const updatedCust1 = await Customer.findById(cust1._id);
      expect(updatedCust1.shop_id).toBe("AA");

      // Verify cust2 shop_id was untouched
      const updatedCust2 = await Customer.findById(cust2._id);
      expect(updatedCust2.shop_id).toBe("OTHER_SHOP");
    });

    test("handles errors gracefully and logs without throwing", async () => {
      jest.spyOn(User, "find").mockImplementationOnce(() => {
        throw new Error("DB Error");
      });

      await expect(migrateShopReferenceNumbers()).resolves.toBeUndefined();
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining("Error while migrating shop reference numbers"),
        expect.any(Error)
      );
    });
  });
});

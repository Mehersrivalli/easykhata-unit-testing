const mongoose = require("mongoose");
const Customer = require("@server/models/Customer");

describe("Customer Model Validation", () => {
  test("creates valid customer with default country India", async () => {
    const cust = new Customer({
      name: "Ramesh Sharma",
      phone: "9812345678",
      address: "Shop #4, Market Complex",
      city: "Bengaluru",
      state: "Karnataka",
      zip: "560001",
    });

    await cust.validate();

    expect(cust.country).toBe("India");
    expect(cust.name).toBe("Ramesh Sharma");
    expect(cust.phone).toBe("9812345678");
  });

  test("validation fails when required fields are missing", async () => {
    const cust = new Customer({});

    let err;
    try {
      await cust.validate();
    } catch (e) {
      err = e;
    }

    expect(err).toBeDefined();
    expect(err.errors["name"]).toBeDefined();
    expect(err.errors["phone"]).toBeDefined();
    expect(err.errors["address"]).toBeDefined();
  });

  test("trims whitespace from name, phone, address, and notes", async () => {
    const cust = new Customer({
      name: "   Priya Textiles   ",
      phone: "  9845012345  ",
      address: "  Commercial Street  ",
      city: " Bengaluru ",
    });

    expect(cust.name).toBe("Priya Textiles");
    expect(cust.phone).toBe("9845012345");
    expect(cust.city).toBe("Bengaluru");
  });

  describe("Indian Mobile Phone Number Validator", () => {
    test("accepts valid 10-digit mobile starting with 6, 7, 8, 9", async () => {
      const validNumbers = ["9876543210", "8123456789", "7000000000", "6999999999"];
      for (const phone of validNumbers) {
        const cust = new Customer({
          name: "Valid User",
          phone,
          address: "123 Street",
        });
        await expect(cust.validate()).resolves.toBeUndefined();
      }
    });

    test("accepts valid numbers with +91/91 country code or leading 0", async () => {
      const cust1 = new Customer({
        name: "Prefix 91",
        phone: "919876543210",
        address: "123 Street",
      });
      await expect(cust1.validate()).resolves.toBeUndefined();

      const cust2 = new Customer({
        name: "Prefix 0",
        phone: "09876543210",
        address: "123 Street",
      });
      await expect(cust2.validate()).resolves.toBeUndefined();
    });

    test("rejects numbers starting with 0-5 or invalid digit count", async () => {
      const invalidNumbers = ["5876543210", "1234567890", "98765", "987654321000", "abcdefghij"];
      for (const phone of invalidNumbers) {
        const cust = new Customer({
          name: "Invalid User",
          phone,
          address: "123 Street",
        });
        await expect(cust.validate()).rejects.toThrow();
      }
    });
  });
});

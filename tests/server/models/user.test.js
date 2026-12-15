const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("@server/models/User");

describe("User Model & Auth Lifecycle", () => {
  test("hashes password on save pre-hook and verifies via comparePassword", async () => {
    const user = new User({
      name: "Sales Rep 1",
      phone: "9123456789",
      email: "sales1@example.com",
      password: "secretpassword123",
      role: "salesperson",
    });

    await user.save();

    // Password must be hashed (not equal to plain text)
    expect(user.password).not.toBe("secretpassword123");
    expect(user.password.startsWith("$2")).toBe(true);

    // comparePassword must return true for correct password and false for incorrect
    const isMatch = await user.comparePassword("secretpassword123");
    expect(isMatch).toBe(true);

    const isWrongMatch = await user.comparePassword("wrongpassword");
    expect(isWrongMatch).toBe(false);
  });

  test("rejects password shorter than 6 characters", async () => {
    const user = new User({
      name: "Short Pwd User",
      phone: "9123456780",
      password: "123",
      role: "salesperson",
    });

    let err;
    try {
      await user.validate();
    } catch (e) {
      err = e;
    }

    expect(err).toBeDefined();
    expect(err.errors["password"]).toBeDefined();
  });

  test("enforces role enum values and defaults to salesperson", async () => {
    const defaultUser = new User({
      name: "Default Role User",
      phone: "9876543210",
      password: "password123",
    });

    expect(defaultUser.role).toBe("salesperson");

    const invalidRoleUser = new User({
      name: "Invalid Role",
      phone: "9876543211",
      password: "password123",
      role: "super_admin_invalid",
    });

    let err;
    try {
      await invalidRoleUser.validate();
    } catch (e) {
      err = e;
    }

    expect(err).toBeDefined();
    expect(err.errors["role"]).toBeDefined();
  });

  test("supports assignedVariantKeys array and referenceNumber", async () => {
    const user = new User({
      name: "Shop User",
      phone: "9876543212",
      password: "password123",
      role: "salesperson",
      referenceNumber: "AB",
      assignedVariantKeys: ["prod123_var_500g", "prod123_var_1kg"],
    });

    await user.validate();
    expect(user.referenceNumber).toBe("AB");
    expect(user.assignedVariantKeys).toEqual(["prod123_var_500g", "prod123_var_1kg"]);
  });
});

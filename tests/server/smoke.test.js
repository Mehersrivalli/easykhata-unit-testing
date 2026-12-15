const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

describe("Server Smoke Tests", () => {
  test("(1) Shared single Mongoose, JWT, and bcrypt instances", () => {
    // Import Bill model from @server
    const Bill = require("@server/models/Bill");

    // The Bill model registered inside @server must exist on our test mongoose instance
    expect(mongoose.models.Bill).toBeDefined();
    expect(mongoose.models.Bill).toBe(Bill);

    // Verify bcryptjs and jsonwebtoken resolve properly
    expect(typeof bcrypt.hash).toBe("function");
    expect(typeof jwt.sign).toBe("function");
  });

  test("(b) Import Bill model and run validate() without database", async () => {
    const Bill = require("@server/models/Bill");

    const sampleBill = new Bill({
      billNumber: "INV-SMOKE-001",
      customer: {
        id: "CUST-001",
        name: "Test Customer",
        phone: "9876543210",
        address: "123 Test Street",
      },
      salesperson: new mongoose.Types.ObjectId(),
      totalAmount: 1000,
      discount: 100,
      payments: [
        {
          amount: 400,
          paymentMethod: "Cash",
        },
      ],
      items: [
        {
          name: "Sample Product",
          quantity: 2,
          rate: 500,
          amount: 1000,
        },
      ],
    });

    // Validate without any database connection
    await expect(sampleBill.validate()).resolves.toBeUndefined();

    // Verify pre("validate") hooks executed correctly
    // totalAmount (1000) - discount (100) - paidAmount (400) = 500 due
    expect(sampleBill.paidAmount).toBe(400);
    expect(sampleBill.dueAmount).toBe(500);
    expect(sampleBill.status).toBe("Due");
  });

  test("(c) Winston mock works and no log files are created", () => {
    const winston = require("winston");
    const logger = require("@server/utils/logger");

    // Log through app logger
    logger.info("Smoke test verification message");

    // Verify the mock logger captured the call
    expect(winston._mockLoggerInstance.info).toHaveBeenCalledWith(
      "Smoke test verification message"
    );

    // Ensure no log directory or log file was written
    const fs = require("fs");
    const path = require("path");
    const defaultLocalLogs = path.resolve(__dirname, "../../../easy-khata/logs");
    expect(fs.existsSync(defaultLocalLogs)).toBe(false);
  });

  test("(d) Auth middleware works with dummy JWT_SECRET", async () => {
    const { auth, checkRole } = require("@server/middleware/auth");

    expect(typeof auth).toBe("function");
    expect(typeof checkRole).toBe("function");

    // Test missing token gives 401
    const req = {
      header: jest.fn().mockReturnValue(null),
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await auth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Authentication token missing or malformed",
      })
    );
    expect(next).not.toHaveBeenCalled();
  });
});

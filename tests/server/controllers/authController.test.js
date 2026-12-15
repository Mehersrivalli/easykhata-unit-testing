const { login, verify, updateProfile, changePassword, logout } = require("@server/controllers/authController");
const User = require("@server/models/User");
const LoginHistory = require("@server/models/LoginHistory");
const jwt = require("jsonwebtoken");

describe("authController Unit Tests", () => {
  let req, res;

  beforeEach(async () => {
    req = {
      body: {},
      headers: {},
      socket: {},
      query: {},
      params: {},
      user: null,
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    await User.deleteMany({});
    await LoginHistory.deleteMany({});
  });

  describe("login", () => {
    test("returns 400 if phone/email or OTP/password is missing", async () => {
      req.body = { phone: "" };
      await login(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/provide phone/i) }));

      req.body = { phone: "9876543210", otp: "" };
      await login(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    test("returns 401 if user is not found by phone or email", async () => {
      req.body = { phone: "9999999999", otp: "123456" };
      await login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ message: "Invalid phone number or OTP" });
    });

    test("returns 401 if password does not match", async () => {
      await User.create({
        name: "Test User",
        phone: "9876543210",
        password: "correctpassword",
        role: "salesperson",
      });

      req.body = { phone: "9876543210", otp: "wrongpassword" };
      await login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ message: "Invalid phone number or OTP" });
    });

    test("logs in successfully with phone, creates LoginHistory, and returns token and user info", async () => {
      const user = await User.create({
        name: "Sales Rep",
        phone: "9876543210",
        password: "secretpassword",
        role: "salesperson",
        referenceNumber: "REF-001",
      });

      req.headers["x-forwarded-for"] = "192.168.1.100";
      req.headers["user-agent"] = "Mozilla/5.0 Chrome/120";
      req.body = { phone: "9876543210", otp: "secretpassword" };

      await login(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          token: expect.any(String),
          loginHistoryId: expect.anything(),
          user: expect.objectContaining({
            id: user._id,
            name: "Sales Rep",
            phone: "9876543210",
            role: "salesperson",
            referenceNumber: "REF-001",
          }),
        })
      );

      const history = await LoginHistory.findOne({ salesperson: user._id });
      expect(history).not.toBeNull();
      expect(history.ipAddress).toBe("192.168.1.100");
      expect(history.device).toBe("Mozilla/5.0 Chrome/120");
      expect(history.status).toBe("Active");
    });

    test("supports login with email 'admin@flty.com' or username 'admin'", async () => {
      const admin = await User.create({
        name: "System Admin",
        email: "admin@flty.com",
        phone: "9111111111",
        password: "adminpassword",
        role: "flty_admin",
      });

      req.body = { email: "admin@flty.com", password: "adminpassword" };
      await login(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            name: "System Admin",
            role: "flty_admin",
          }),
        })
      );
    });

    test("supports login for finance_admin role with 10-digit formatted phone", async () => {
      await User.create({
        name: "Finance Manager",
        phone: "+91 98765-43212",
        password: "financepassword",
        role: "finance_admin",
      });

      req.body = { phone: "9876543212", otp: "financepassword" };
      await login(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          user: expect.objectContaining({
            name: "Finance Manager",
            role: "finance_admin",
          }),
        })
      );
    });
  });

  describe("verify", () => {
    test("returns current authenticated user profile", async () => {
      req.user = {
        _id: "user-123",
        name: "Current User",
        email: "user@example.com",
        role: "salesperson",
        phone: "9876543210",
        referenceNumber: "REF-123",
        assignedProducts: ["prod-1", "prod-2"],
      };

      await verify(req, res);

      expect(res.json).toHaveBeenCalledWith({
        user: {
          id: "user-123",
          name: "Current User",
          email: "user@example.com",
          role: "salesperson",
          phone: "9876543210",
          referenceNumber: "REF-123",
          assignedProducts: ["prod-1", "prod-2"],
        },
      });
    });

    test("handles errors gracefully with 500", async () => {
      req.user = null; // triggers TypeError when accessing req.user._id
      await verify(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: "Server error" }));
    });
  });

  describe("updateProfile", () => {
    test("updates name and phone of current user", async () => {
      const user = await User.create({
        name: "Old Name",
        phone: "9000000001",
        password: "password123",
        role: "salesperson",
      });

      req.user = { _id: user._id };
      req.body = { name: "New Name", phone: "9000000002" };

      await updateProfile(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "New Name",
          phone: "9000000002",
        })
      );

      const updated = await User.findById(user._id);
      expect(updated.name).toBe("New Name");
      expect(updated.phone).toBe("9000000002");
    });

    test("returns 404 if user not found in database", async () => {
      req.user = { _id: new (require("mongoose").Types.ObjectId)() };
      req.body = { name: "Non-existent" };

      await updateProfile(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "User not found" });
    });
  });

  describe("changePassword", () => {
    test("validates required current and new secrets and minimum length of 6", async () => {
      req.user = { _id: "dummy" };
      req.body = { currentPassword: "", newPassword: "" };
      await changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);

      req.body = { currentPassword: "pass", newPassword: "123" };
      await changePassword(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "New OTP must be at least 6 characters" });
    });

    test("validates current secret match", async () => {
      const user = await User.create({
        name: "User Pass",
        phone: "9876543299",
        password: "currentpassword",
        role: "salesperson",
      });

      req.user = { _id: user._id };
      req.body = { currentPassword: "wrongpassword", newPassword: "newpassword123" };

      await changePassword(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Incorrect current OTP" });
    });

    test("updates password successfully when current secret matches", async () => {
      const user = await User.create({
        name: "User Pass Match",
        phone: "9876543298",
        password: "oldpassword123",
        role: "salesperson",
      });

      req.user = { _id: user._id };
      req.body = { currentOtp: "oldpassword123", newOtp: "brandnewpassword456" };

      await changePassword(req, res);

      expect(res.json).toHaveBeenCalledWith({ message: "OTP updated successfully" });

      const reloaded = await User.findById(user._id);
      const isNewMatch = await reloaded.comparePassword("brandnewpassword456");
      expect(isNewMatch).toBe(true);
    });
  });

  describe("logout", () => {
    test("updates LoginHistory record when loginHistoryId is provided", async () => {
      const user = await User.create({
        name: "Logout User",
        phone: "9876543288",
        password: "password123",
        role: "salesperson",
      });

      const history = await LoginHistory.create({
        salesperson: user._id,
        salespersonName: user.name,
        loginTime: new Date(),
        status: "Active",
      });

      req.body = { loginHistoryId: history._id.toString() };
      await logout(req, res);

      expect(res.json).toHaveBeenCalledWith({ message: "Logged out successfully" });

      const updatedHistory = await LoginHistory.findById(history._id);
      expect(updatedHistory.status).toBe("Logged Out");
      expect(updatedHistory.logoutTime).not.toBeNull();
    });

    test("updates most recent active LoginHistory when req.user is set", async () => {
      const user = await User.create({
        name: "Logout User 2",
        phone: "9876543287",
        password: "password123",
        role: "salesperson",
      });

      const history = await LoginHistory.create({
        salesperson: user._id,
        salespersonName: user.name,
        loginTime: new Date(),
        status: "Active",
      });

      req.user = user;
      req.body = {};
      await logout(req, res);

      expect(res.json).toHaveBeenCalledWith({ message: "Logged out successfully" });

      const updatedHistory = await LoginHistory.findById(history._id);
      expect(updatedHistory.status).toBe("Logged Out");
    });
  });
});

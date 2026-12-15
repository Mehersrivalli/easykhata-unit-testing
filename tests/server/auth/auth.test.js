const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { auth, checkRole } = require("@server/middleware/auth");
const User = require("@server/models/User");

describe("Auth & RBAC Middleware", () => {
  const secret = process.env.JWT_SECRET || "test_dummy_jwt_secret_key_12345";
  let mockUser;

  beforeEach(() => {
    mockUser = {
      _id: new mongoose.Types.ObjectId(),
      name: "Admin User",
      role: "flty_admin",
      isActive: true,
    };
    jest.spyOn(User, "findById").mockReset();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  describe("auth middleware", () => {
    test("rejects missing Authorization header with 401", async () => {
      const req = { header: jest.fn().mockReturnValue(null) };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await auth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Authentication token missing or malformed" })
      );
      expect(next).not.toHaveBeenCalled();
    });

    test("rejects token without Bearer prefix with 401", async () => {
      const req = { header: jest.fn().mockReturnValue("Basic token123") };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await auth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    test("rejects expired token with 401", async () => {
      const expiredToken = jwt.sign({ id: mockUser._id }, secret, { expiresIn: -10 });
      const req = { header: jest.fn().mockReturnValue(`Bearer ${expiredToken}`) };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await auth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Please authenticate" })
      );
      expect(next).not.toHaveBeenCalled();
    });

    test("rejects tampered token signature with 401", async () => {
      const tamperedToken = jwt.sign({ id: mockUser._id }, "wrong_secret");
      const req = { header: jest.fn().mockReturnValue(`Bearer ${tamperedToken}`) };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await auth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    test("rejects deactivated user with 401", async () => {
      const validToken = jwt.sign({ id: mockUser._id }, secret);
      jest.spyOn(User, "findById").mockResolvedValue({ ...mockUser, isActive: false });

      const req = { header: jest.fn().mockReturnValue(`Bearer ${validToken}`) };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await auth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "User not found or account is deactivated" })
      );
      expect(next).not.toHaveBeenCalled();
    });

    test("passes valid token and attaches user to req", async () => {
      const validToken = jwt.sign({ id: mockUser._id }, secret);
      jest.spyOn(User, "findById").mockResolvedValue(mockUser);

      const req = { header: jest.fn().mockReturnValue(`Bearer ${validToken}`) };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await auth(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.user).toBe(mockUser);
      expect(req.token).toBe(validToken);
    });
  });

  describe("checkRole middleware", () => {
    test("allows user with matching role", () => {
      const middleware = checkRole("flty_admin", "finance_admin");
      const req = { user: { role: "flty_admin" } };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    test("forbids user with unpermitted role with 403", () => {
      const middleware = checkRole("flty_admin");
      const req = { user: { role: "salesperson" } };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Access forbidden: insufficient permissions" })
      );
      expect(next).not.toHaveBeenCalled();
    });

    test("forbids unauthenticated request without req.user with 403", () => {
      const middleware = checkRole("salesperson");
      const req = {};
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });
  });
});

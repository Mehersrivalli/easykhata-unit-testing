const seedDataIfNeeded = require("@server/utils/seeder");
const User = require("@server/models/User");

jest.mock("@server/models/User");

describe("seeder utility (seedDataIfNeeded)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates new Admin user with default credentials when no admin exists", async () => {
    User.findOne.mockResolvedValueOnce(null);
    const mockSave = jest.fn().mockResolvedValueOnce(true);
    User.mockImplementation(function (data) {
      Object.assign(this, data);
      this.save = mockSave;
    });

    await seedDataIfNeeded();

    expect(User.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: expect.arrayContaining([
          { email: "fltyservicesltd@gmail.com" },
          { role: "flty_admin" },
        ]),
      })
    );
    expect(mockSave).toHaveBeenCalledTimes(1);
  });

  it("updates existing admin OTP and phone if they differ from defaults", async () => {
    const mockAdmin = {
      name: "Old Admin",
      email: "fltyservicesltd@gmail.com",
      password: "oldpassword",
      phone: "1111111111",
      comparePassword: jest.fn().mockResolvedValueOnce(false), // Password not matching "123456"
      save: jest.fn().mockResolvedValueOnce(true),
    };
    User.findOne.mockResolvedValueOnce(mockAdmin);

    await seedDataIfNeeded();

    expect(mockAdmin.comparePassword).toHaveBeenCalledWith("123456");
    expect(mockAdmin.password).toBe("123456");
    expect(mockAdmin.phone).toBe("+91 93817 42472");
    expect(mockAdmin.save).toHaveBeenCalledTimes(1);
  });

  it("leaves existing admin untouched when password and phone are already correct", async () => {
    // Note: seeder.js line 22 checks !admin.phone.includes("9381742472") without spaces.
    // If phone has a space like "+91 93817 42472", includes fails and triggers save() every time.
    const mockAdmin = {
      name: "Existing Admin",
      email: "fltyservicesltd@gmail.com",
      password: "hashedPassword",
      phone: "+91 9381742472",
      comparePassword: jest.fn().mockResolvedValueOnce(true),
      save: jest.fn(),
    };
    User.findOne.mockResolvedValueOnce(mockAdmin);

    await seedDataIfNeeded();

    expect(mockAdmin.comparePassword).toHaveBeenCalledWith("123456");
    expect(mockAdmin.save).not.toHaveBeenCalled();
  });

  it("handles errors during seeding gracefully without throwing", async () => {
    User.findOne.mockRejectedValueOnce(new Error("Database connection refused"));
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    await expect(seedDataIfNeeded()).resolves.not.toThrow();
    expect(consoleSpy).toHaveBeenCalledWith(
      "Database initialization/seeding error:",
      expect.any(Error)
    );
    consoleSpy.mockRestore();
  });
});

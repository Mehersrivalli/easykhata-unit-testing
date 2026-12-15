const syncLegacyCustomers = require("@server/utils/syncLegacyCustomers");
const Bill = require("@server/models/Bill");
const Customer = require("@server/models/Customer");
const logger = require("@server/utils/logger");

jest.mock("@server/models/Bill", () => ({
  find: jest.fn(),
}));

jest.mock("@server/models/Customer", () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

describe("syncLegacyCustomers utility", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("syncs legacy customer records from bills and creates new customers", async () => {
    const mockBills = [
      {
        customer: {
          id: 101,
          name: "Alpha Stores",
          phone: "9876543210",
          address: "123 Main St",
        },
      },
      {
        customer: {
          id: 102,
          name: "Beta Stores",
          phone: "9123456789",
          address: "456 Side St",
        },
      },
      {
        // Duplicate customer
        customer: {
          id: 101,
          name: "Alpha Stores",
          phone: "9876543210",
          address: "123 Main St",
        },
      },
    ];

    Bill.find.mockResolvedValueOnce(mockBills);
    // First customer does not exist, second does
    Customer.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: "cust-2" });
    Customer.create.mockResolvedValueOnce({ _id: "new-cust-1" });

    await syncLegacyCustomers();

    expect(Customer.create).toHaveBeenCalledTimes(1);
    expect(Customer.create).toHaveBeenCalledWith({
      name: "Alpha Stores",
      phone: "9876543210",
      address: "123 Main St",
      odooId: 101,
    });
  });

  it("handles bills with missing customer info gracefully", async () => {
    const mockBills = [
      { customer: null },
      { customer: {} },
      { customer: { id: "not-a-number", name: "Guest" } },
    ];

    Bill.find.mockResolvedValueOnce(mockBills);
    Customer.findOne.mockResolvedValueOnce(null);

    await syncLegacyCustomers();

    expect(Customer.create).toHaveBeenCalledWith({
      name: "Guest",
      phone: null,
      address: "",
      odooId: null,
    });
  });

  it("catches errors and logs them without crashing", async () => {
    Bill.find.mockRejectedValueOnce(new Error("Database disconnected"));
    const spy = jest.spyOn(logger, "error").mockImplementation(() => {});

    await expect(syncLegacyCustomers()).resolves.not.toThrow();
    expect(spy).toHaveBeenCalledWith("Legacy Customer Sync Failed:", expect.any(Error));
  });
});

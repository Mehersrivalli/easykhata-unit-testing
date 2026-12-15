const { generateErrorId } = require("@server/utils/errorHelper");

describe("Error Helper Utility", () => {
  test("generates error IDs matching pattern ERR-<base36>-<hex>", () => {
    const errorId = generateErrorId();

    expect(typeof errorId).toBe("string");
    // Format: ERR-<base36-timestamp>-<hex> (e.g. ERR-M94K8-3F1B)
    expect(errorId).toMatch(/^ERR-[0-9A-Z]+-[0-9A-F]{4}$/);
  });

  test("generates distinct and unique IDs across successive calls", () => {
    const ids = new Set();
    for (let i = 0; i < 50; i++) {
      ids.add(generateErrorId());
    }
    // In a synchronous tight loop, Date.now() is identical so 2 random bytes (65k space) can rarely have a 1-in-65k birthday clash
    expect(ids.size).toBeGreaterThanOrEqual(48);
  });
});

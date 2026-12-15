import { describe, it, expect } from "vitest";
import { rankCustomers, rankSearchResults } from "@client/utils/customerSearch";

describe("Customer Search Ranking Utility", () => {
  const sampleCustomers = [
    { name: "Rahul Sharma", phone: "9876543210" },
    { name: "Ramesh Kumar", phone: "9123456789" },
    { name: "Amit Patel", phone: "9876511111" },
    { name: "Sunil Verma", phone: "8888888888" },
  ];

  it("returns empty array for empty or whitespace query", () => {
    expect(rankCustomers(sampleCustomers, "")).toEqual([]);
    expect(rankCustomers(sampleCustomers, "   ")).toEqual([]);
  });

  it("prioritizes prefix phone match over general match", () => {
    const results = rankCustomers(sampleCustomers, "987");
    expect(results.length).toBe(2);
    expect(results.map((c) => c.name)).toContain("Rahul Sharma");
    expect(results.map((c) => c.name)).toContain("Amit Patel");
  });

  it("ranks prefix name match higher than substring match", () => {
    const results = rankCustomers(sampleCustomers, "ra");
    expect(results.length).toBe(2);
    expect(results[0].name).toBe("Rahul Sharma");
    expect(results[1].name).toBe("Ramesh Kumar");
  });

  it("rankSearchResults ranks general items by query prefix and name comparison", () => {
    const products = [
      { name: "Blue Cap" },
      { name: "Cap Red" },
      { name: "Green Shirt" },
    ];
    const results = rankSearchResults(products, "cap");
    expect(results.length).toBe(2);
    expect(results[0].name).toBe("Cap Red"); // prefix match first
    expect(results[1].name).toBe("Blue Cap");
  });
});

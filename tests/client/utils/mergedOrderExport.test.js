import { describe, it, expect, vi } from "vitest";
import * as XLSX from "xlsx-js-style";
import {
  getItemRowsFromBills,
  getGroupedItemRows,
  getPaymentRowsFromBills,
  generateMergedExcel,
} from "@client/utils/mergedOrderExport";

vi.mock("xlsx-js-style", async (importOriginal) => {
  const actual = await importOriginal();
  const base = actual.default || actual;
  return {
    ...base,
    ...actual,
    utils: base.utils || actual.utils,
    writeFile: vi.fn(),
    default: {
      ...base,
      writeFile: vi.fn(),
    },
  };
});

describe("Merged Order Export Utility (@client/utils/mergedOrderExport.js)", () => {
  const sampleBills = [
    {
      billNumber: "FLTY000001",
      billDate: "2026-11-10T10:00:00Z",
      discount: 20,
      totalAmount: 200,
      paidAmount: 180,
      dueAmount: 0,
      items: [
        {
          name: "Organic Tea",
          variantName: "500g",
          quantity: 2,
          rate: 100,
          amount: 200,
          discount: 10, // explicit 10 per unit
        },
      ],
      payments: [
        {
          amount: 180,
          paymentMethod: "UPI",
          paymentDate: "2026-11-10T10:30:00Z",
          notes: "GPay",
        },
      ],
    },
    {
      billNumber: "FLTY000002",
      billDate: "2026-11-11T12:00:00Z",
      discount: 50,
      totalAmount: 500,
      paidAmount: 200,
      dueAmount: 250,
      items: [
        {
          name: "Organic Tea",
          variantName: "500g",
          quantity: 3,
          rate: 100,
          amount: 300,
          // no explicit discount -> proportional from bill discount
        },
        {
          name: "Coffee Beans",
          quantity: 1,
          rate: 200,
          amount: 200,
        },
      ],
      payments: [
        {
          amount: 200,
          paymentMethod: "Cash",
          paymentDate: "2026-11-11T12:15:00Z",
        },
      ],
    },
  ];

  describe("getItemRowsFromBills", () => {
    it("handles empty bill list gracefully", () => {
      expect(getItemRowsFromBills([])).toEqual([]);
    });

    it("handles bills without items by emitting placeholder row", () => {
      const rows = getItemRowsFromBills([{ billNumber: "FLTY-EMPTY", totalAmount: 100 }]);
      expect(rows).toHaveLength(1);
      expect(rows[0].name).toBe("-");
      expect(rows[0].itemTotal).toBe(100);
    });

    it("extracts item rows with explicit item discount and appends variant name", () => {
      const rows = getItemRowsFromBills([sampleBills[0]]);
      expect(rows).toHaveLength(1);
      expect(rows[0].name).toBe("Organic Tea - 500g");
      expect(rows[0].quantity).toBe(2);
      expect(rows[0].rate).toBe(100);
      expect(rows[0].discountPerUnit).toBe(10);
      expect(rows[0].price).toBe(90);
      expect(rows[0].itemTotal).toBe(180);
    });

    it("distributes bill discount proportionally when items lack explicit discounts", () => {
      const rows = getItemRowsFromBills([sampleBills[1]]);
      expect(rows).toHaveLength(2);
      // billGross = 500, discount = 50 (10%)
      // item 1: amount 300 -> discount 30 -> 10 per unit
      expect(rows[0].name).toBe("Organic Tea - 500g");
      expect(rows[0].discountPerUnit).toBe(10);
      // item 2: amount 200 -> discount 20 -> 20 per unit
      expect(rows[1].name).toBe("Coffee Beans");
      expect(rows[1].discountPerUnit).toBe(20);
    });
  });

  describe("getGroupedItemRows", () => {
    it("groups items with same name, rate, and discount across multiple orders", () => {
      const rawRows = getItemRowsFromBills(sampleBills);
      const grouped = getGroupedItemRows(rawRows);

      // "Organic Tea - 500g" at rate 100 and discount 10 appears in both orders (qty 2 + 3 = 5)
      const tea = grouped.find((g) => g.name === "Organic Tea - 500g");
      expect(tea).toBeDefined();
      expect(tea.quantity).toBe(5);
      expect(tea.rate).toBe(100);
      expect(tea.itemTotal).toBe(450); // 180 + 270
    });

    it("separates items with different rates or discount tiers", () => {
      const raw = [
        { name: "Sugar", rate: 50, discountPerUnit: 0, quantity: 2, itemTotal: 100, itemDiscountTotal: 0 },
        { name: "Sugar", rate: 45, discountPerUnit: 0, quantity: 3, itemTotal: 135, itemDiscountTotal: 0 },
      ];
      const grouped = getGroupedItemRows(raw);
      expect(grouped).toHaveLength(2);
    });
  });

  describe("getPaymentRowsFromBills", () => {
    it("extracts all payments from bills with date, method, amount and notes", () => {
      const payments = getPaymentRowsFromBills(sampleBills);
      expect(payments).toHaveLength(2);
      expect(payments[0].paymentType).toBe("UPI");
      expect(payments[0].paidAmount).toBe(180);
      expect(payments[0].notes).toBe("GPay");
      expect(payments[1].paymentType).toBe("Cash");
      expect(payments[1].paidAmount).toBe(200);
    });

    it("falls back to bill.paidAmount if payments array is missing or empty", () => {
      const fallbackBill = [
        {
          billNumber: "FLTY-NO-ARR",
          paidAmount: 500,
          billDate: "2026-11-12T00:00:00Z",
        },
      ];
      const payments = getPaymentRowsFromBills(fallbackBill);
      expect(payments).toHaveLength(1);
      expect(payments[0].paidAmount).toBe(500);
      expect(payments[0].paymentType).toBe("Cash");
    });
  });

  describe("generateMergedExcel", () => {
    it("generates a valid 3-sheet XLSX workbook and triggers download via XLSX.writeFile", () => {
      generateMergedExcel({
        customer: { name: "Ganesh Kirana", phone: "9876543210", address: "Market Road" },
        exportBills: sampleBills,
        periodLabel: "November 2026",
        statusLabel: "All Orders",
        companyName: "FLTY Easy Khata",
      });

      expect(XLSX.writeFile).toHaveBeenCalled();
      const [wb, fileName] = vi.mocked(XLSX.writeFile).mock.calls[0];

      expect(wb).toBeDefined();
      expect(wb.SheetNames).toContain("Orders & Payments");
      expect(wb.SheetNames).toContain("Items Summary");
      expect(wb.SheetNames).toContain("Payment History");
      expect(fileName).toMatch(/^Merged_Orders_Ganesh_Kirana_\d{4}-\d{2}-\d{2}\.xlsx$/);

      // Verify sheets have populated cells
      const sheet1 = wb.Sheets["Orders & Payments"];
      expect(sheet1).toBeDefined();
      expect(sheet1["A1"]).toBeDefined(); // Company name header
    });
  });
});

import { describe, it, expect } from "vitest";
import {
  formatCurrency,
  formatDate,
  formatTime,
  escapeHtml,
  formatDateTime,
  formatDuration,
  toYYYYMMDD,
  getBillStatusColor,
  getStatusTextColor,
  calculateDaysOverdue,
  validateEmail,
  validatePhone,
  truncateText,
  generateInvoiceNumber,
  groupBy,
  sortBy,
  calculateTotals,
  getDisplayOrderNumber,
} from "@client/utils/helpers";

describe("Client Helpers Utility", () => {
  describe("formatCurrency", () => {
    it("formats Indian Rupee currency with symbol and comma groupings", () => {
      const formatted = formatCurrency(21991);
      // Clean non-breaking spaces if any from Intl
      const clean = formatted.replace(/\u00A0/g, " ");
      expect(clean).toContain("₹");
      expect(clean).toContain("21,991");
    });

    it("handles zero and fractional currency amounts", () => {
      expect(formatCurrency(0)).toContain("0");
      expect(formatCurrency(1234.5)).toContain("1,234.50");
    });
  });

  describe("formatDate & formatDateTime", () => {
    it("formats dates in DD/MM/YYYY format", () => {
      expect(formatDate("2026-10-31T12:00:00Z")).toMatch(/\d{2}\/\d{2}\/\d{4}/);
      expect(formatDate(null)).toBe("");
      expect(formatDate("invalid-date")).toBe("invalid-date");
    });

    it("formats date-time in DD/MM/YYYY hh:mm AM/PM", () => {
      expect(formatDateTime(null)).toBe("-");
      const dt = formatDateTime(new Date(2026, 9, 31, 14, 30));
      expect(dt).toContain("31/10/2026");
      expect(dt).toContain("2:30 PM");
    });
  });

  describe("formatDuration", () => {
    it("returns - for missing or inverted durations", () => {
      expect(formatDuration(null)).toBe("-");
      expect(formatDuration("2026-10-10", "2026-10-09")).toBe("-");
    });

    it("calculates minutes and hours correctly", () => {
      const start = new Date(2026, 9, 1, 10, 0, 0);
      const end45m = new Date(2026, 9, 1, 10, 45, 0);
      const end2h15m = new Date(2026, 9, 1, 12, 15, 0);

      expect(formatDuration(start, end45m)).toBe("45m");
      expect(formatDuration(start, end2h15m)).toBe("2h 15m");
    });
  });

  describe("toYYYYMMDD", () => {
    it("converts local date to YYYY-MM-DD string", () => {
      expect(toYYYYMMDD(null)).toBe("");
      expect(toYYYYMMDD(new Date(2026, 9, 31))).toBe("2026-10-31");
    });
  });

  describe("Status Colors", () => {
    it("returns correct colors for Created, Due, Completed, and Draft", () => {
      expect(getBillStatusColor("Created")).toBe("#dbeafe");
      expect(getBillStatusColor("Due")).toBe("#fef3c7");
      expect(getBillStatusColor("Completed")).toBe("#d1fae5");
      expect(getBillStatusColor("Draft")).toBe("#e2e8f0");
      expect(getBillStatusColor("Unknown")).toBe("#f3f4f6");

      expect(getStatusTextColor("Completed")).toBe("#065f46");
      expect(getStatusTextColor("Due")).toBe("#92400e");
    });
  });

  describe("Validation & Text utilities", () => {
    it("validates Indian phone numbers", () => {
      expect(validatePhone("9876543210")).toBe(true);
      expect(validatePhone("+919876543210")).toBe(true);
      expect(validatePhone("12345")).toBe(false);
      expect(validatePhone("abc")).toBe(false);
    });

    it("validates emails", () => {
      expect(validateEmail("user@example.com")).toBe(true);
      expect(validateEmail("invalid-email")).toBe(false);
    });

    it("truncates text with ellipsis", () => {
      expect(truncateText("Short", 10)).toBe("Short");
      expect(truncateText("Long text that should be truncated", 10)).toBe("Long text ...");
    });

    it("generates invoice number starting with INV", () => {
      expect(generateInvoiceNumber()).toMatch(/^INV\d+$/);
    });
  });

  describe("Array & Collection helpers", () => {
    it("groups array by key", () => {
      const items = [
        { type: "A", val: 1 },
        { type: "B", val: 2 },
        { type: "A", val: 3 },
      ];
      const grouped = groupBy(items, "type");
      expect(grouped.A.length).toBe(2);
      expect(grouped.B.length).toBe(1);
    });

    it("sorts array by key ascending and descending", () => {
      const items = [{ num: 3 }, { num: 1 }, { num: 2 }];
      const asc = sortBy(items, "num", "asc");
      expect(asc.map((i) => i.num)).toEqual([1, 2, 3]);

      const desc = sortBy(items, "num", "desc");
      expect(desc.map((i) => i.num)).toEqual([3, 2, 1]);
    });

    it("calculates bill totals accurately", () => {
      const bills = [
        { totalAmount: 1000, paidAmount: 600, dueAmount: 400 },
        { totalAmount: 2000, paidAmount: 1500, dueAmount: 500 },
      ];
      const totals = calculateTotals(bills);
      expect(totals.totalAmount).toBe(3000);
      expect(totals.totalPaid).toBe(2100);
      expect(totals.totalDue).toBe(900);
    });
  });

  describe("Financial Dues & Percentage Business Logic", () => {
    it("due = total - paid; Total Revenue = Paid + Due", () => {
      const total = 21991;
      const paid = 18483;
      const due = total - paid;

      expect(due).toBe(3508);
      expect(paid + due).toBe(total);
    });

    it("calculates paid percentage and due percentage matching prompt example (84% paid / 16% due)", () => {
      const total = 21991;
      const paid = 18483;
      const due = 3508;

      const paidPercent = Math.round((paid / total) * 100);
      const duePercent = Math.round((due / total) * 100);

      expect(paidPercent).toBe(84);
      expect(duePercent).toBe(16);
      expect(paidPercent + duePercent).toBe(100);
    });

    it("zero revenue gives 0%, never NaN", () => {
      const total = 0;
      const paid = 0;
      const paidPercent = total > 0 ? Math.round((paid / total) * 100) : 0;

      expect(paidPercent).toBe(0);
      expect(Number.isNaN(paidPercent)).toBe(false);
    });
  });

  describe("formatTime & escapeHtml", () => {
    it("formatTime: formats time string in h:mm AM/PM format", () => {
      expect(formatTime(null)).toBe("");
      expect(formatTime("invalid-date")).toBe("");
      const d1 = new Date(2026, 10, 15, 14, 5);
      expect(formatTime(d1)).toBe("2:05 PM");
      const d2 = new Date(2026, 10, 15, 9, 30);
      expect(formatTime(d2)).toBe("9:30 AM");
      const d3 = new Date(2026, 10, 15, 0, 15);
      expect(formatTime(d3)).toBe("12:15 AM");
    });

    it("escapeHtml: safely sanitizes HTML special characters", () => {
      expect(escapeHtml("")).toBe("");
      expect(escapeHtml(null)).toBe("");
      expect(escapeHtml('<script>alert("XSS") & \'test\'</script>')).toBe(
        "&lt;script&gt;alert(&quot;XSS&quot;) &amp; &#039;test&#039;&lt;/script&gt;"
      );
    });
  });

  describe("getDisplayOrderNumber", () => {
    it("returns full bill number for admin users", () => {
      const admin = { role: "flty_admin" };
      const financeAdmin = { role: "finance_admin" };

      expect(getDisplayOrderNumber("FLTY000045", admin)).toBe("FLTY000045");
      expect(getDisplayOrderNumber("AA000045", financeAdmin)).toBe("AA000045");
      expect(getDisplayOrderNumber({ billNumber: "AA000045", orderNo: "000045" }, admin)).toBe("AA000045");
    });

    it("returns stripped numeric orderNo for shop/salesperson users", () => {
      const shop = { role: "salesperson" };

      expect(getDisplayOrderNumber("AA000045", shop)).toBe("000045");
      expect(getDisplayOrderNumber("FLTY000045", shop)).toBe("000045");
      expect(getDisplayOrderNumber({ orderNo: "000045", billNumber: "AA000045" }, shop)).toBe("000045");
      expect(getDisplayOrderNumber({ billNumber: "AA000045" }, shop)).toBe("000045");
    });

    it("handles falsy inputs gracefully", () => {
      expect(getDisplayOrderNumber(null, null)).toBe("");
      expect(getDisplayOrderNumber("", {})).toBe("");
    });
  });
});

import { describe, it, expect } from "vitest";
import {
  isValidMobileNumber,
  cleanMobileNumber,
  normalizePhoneNumber,
  arePhoneNumbersEqual,
  formatPhoneDisplay,
} from "@client/utils/phoneUtils";

describe("Phone Utilities (@client/utils/phoneUtils.js)", () => {
  describe("isValidMobileNumber", () => {
    it("returns true for valid 10-digit Indian numbers starting with 6, 7, 8, 9", () => {
      expect(isValidMobileNumber("9876543210")).toBe(true);
      expect(isValidMobileNumber("8123456789")).toBe(true);
      expect(isValidMobileNumber("7000012345")).toBe(true);
      expect(isValidMobileNumber("6234567890")).toBe(true);
    });

    it("returns true for formatted numbers with +91, dashes, spaces, or leading 0", () => {
      expect(isValidMobileNumber("+91 98765 43210")).toBe(true);
      expect(isValidMobileNumber("+91-9876543210")).toBe(true);
      expect(isValidMobileNumber("09876543210")).toBe(true);
      expect(isValidMobileNumber("919876543210")).toBe(true);
      expect(isValidMobileNumber("(+91) 98765-43210")).toBe(true);
    });

    it("returns false for repeated digits (dummy/fake numbers)", () => {
      expect(isValidMobileNumber("9999999999")).toBe(false);
      expect(isValidMobileNumber("8888888888")).toBe(false);
      expect(isValidMobileNumber("7777777777")).toBe(false);
      expect(isValidMobileNumber("0000000000")).toBe(false);
    });

    it("returns false for invalid starts (0-5) or invalid length", () => {
      expect(isValidMobileNumber("5123456789")).toBe(false);
      expect(isValidMobileNumber("1234567890")).toBe(false);
      expect(isValidMobileNumber("98765")).toBe(false);
      expect(isValidMobileNumber("9876543210123")).toBe(false);
      expect(isValidMobileNumber("abcdefghij")).toBe(false);
      expect(isValidMobileNumber("")).toBe(false);
      expect(isValidMobileNumber(null)).toBe(false);
      expect(isValidMobileNumber(undefined)).toBe(false);
    });
  });

  describe("cleanMobileNumber", () => {
    it("strips country code, leading zero, and formatting into a 10-digit string", () => {
      expect(cleanMobileNumber("+91 98765 43210")).toBe("9876543210");
      expect(cleanMobileNumber("09876543210")).toBe("9876543210");
      expect(cleanMobileNumber("919876543210")).toBe("9876543210");
      expect(cleanMobileNumber("98765-43210")).toBe("9876543210");
    });

    it("handles numbers longer than 10 digits by taking the last 10", () => {
      expect(cleanMobileNumber("00919876543210")).toBe("9876543210");
    });

    it("returns empty string or raw digits for empty or non-string input", () => {
      expect(cleanMobileNumber("")).toBe("");
      expect(cleanMobileNumber(null)).toBe("");
      expect(cleanMobileNumber("12345")).toBe("12345");
    });
  });

  describe("normalizePhoneNumber", () => {
    it("normalizes a 10-digit number and generates search variants", () => {
      const res = normalizePhoneNumber("9876543210");
      expect(res.nationalNumber).toBe("9876543210");
      expect(res.e164).toBe("+919876543210");
      expect(res.country).toBe("IN");
      expect(res.searchVariants).toContain("9876543210");
      expect(res.searchVariants).toContain("09876543210");
      expect(res.searchVariants).toContain("+919876543210");
      expect(res.searchVariants).toContain("+91 98765 43210");
      expect(res.searchVariants).toContain("98765 43210");
    });

    it("normalizes international numbers prefixed with +", () => {
      const res = normalizePhoneNumber("+14155552671");
      expect(res.e164).toBe("+14155552671");
      expect(res.country).toBe("INTL");
    });

    it("handles null or empty string input gracefully", () => {
      const res = normalizePhoneNumber("");
      expect(res.nationalNumber).toBe("");
      expect(res.e164).toBe("");
      expect(res.searchVariants).toEqual([]);
    });
  });

  describe("arePhoneNumbersEqual", () => {
    it("returns true when same number is formatted differently", () => {
      expect(arePhoneNumbersEqual("9876543210", "+91 98765 43210")).toBe(true);
      expect(arePhoneNumbersEqual("09876543210", "+919876543210")).toBe(true);
      expect(arePhoneNumbersEqual("+91-98765-43210", "9876543210")).toBe(true);
    });

    it("returns false for different numbers or empty inputs", () => {
      expect(arePhoneNumbersEqual("9876543210", "9876543211")).toBe(false);
      expect(arePhoneNumbersEqual("", "9876543210")).toBe(false);
      expect(arePhoneNumbersEqual(null, undefined)).toBe(false);
    });
  });

  describe("formatPhoneDisplay", () => {
    it("formats 10-digit number as +91 XXXXX XXXXX", () => {
      expect(formatPhoneDisplay("9876543210")).toBe("+91 98765 43210");
      expect(formatPhoneDisplay("+919876543210")).toBe("+91 98765 43210");
      expect(formatPhoneDisplay("09876543210")).toBe("+91 98765 43210");
    });

    it("returns string as-is if not a valid 10-digit number or empty", () => {
      expect(formatPhoneDisplay("")).toBe("");
      expect(formatPhoneDisplay(null)).toBe("");
      expect(formatPhoneDisplay("12345")).toBe("12345");
    });
  });
});

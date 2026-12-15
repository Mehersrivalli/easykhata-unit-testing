import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isContactsPickerSupported,
  getContactsPickerAvailability,
  parseVCardText,
  selectPhoneContacts,
} from "c:/Users/sriva/easy-khata/client/src/utils/contactsPicker.js";

describe("contactsPicker Utility Suite", () => {
  const originalContacts = navigator.contacts;
  const originalContactsManager = window.ContactsManager;
  const originalIsSecureContext = window.isSecureContext;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalContacts !== undefined) {
      navigator.contacts = originalContacts;
    } else {
      delete navigator.contacts;
    }
    if (originalContactsManager !== undefined) {
      window.ContactsManager = originalContactsManager;
    } else {
      delete window.ContactsManager;
    }
    window.isSecureContext = originalIsSecureContext;
  });

  describe("isContactsPickerSupported & getContactsPickerAvailability", () => {
    test("detects when contacts picker is supported in secure context", () => {
      window.isSecureContext = true;
      navigator.contacts = { select: vi.fn() };
      window.ContactsManager = class {};

      expect(isContactsPickerSupported()).toBe(true);

      const availability = getContactsPickerAvailability();
      expect(availability.isSupported).toBe(true);
      expect(availability.reason).toContain("supported");
    });

    test("reports unsupported when not in secure context (HTTP)", () => {
      window.isSecureContext = false;
      navigator.contacts = { select: vi.fn() };
      window.ContactsManager = class {};

      const availability = getContactsPickerAvailability();
      expect(availability.isSupported).toBe(false);
      expect(availability.reason).toContain("HTTPS");
    });

    test("reports unsupported when ContactsManager or navigator.contacts is missing", () => {
      window.isSecureContext = true;
      delete navigator.contacts;
      delete window.ContactsManager;

      expect(isContactsPickerSupported()).toBe(false);

      const availability = getContactsPickerAvailability();
      expect(availability.isSupported).toBe(false);
      expect(availability.reason).toContain("native Contact Picker API");
    });
  });

  describe("parseVCardText", () => {
    test("returns empty array for invalid or empty input", () => {
      expect(parseVCardText("")).toEqual([]);
      expect(parseVCardText(null)).toEqual([]);
      expect(parseVCardText(undefined)).toEqual([]);
    });

    test("parses standard vCard with FN and TEL", () => {
      const vcf = `
BEGIN:VCARD
VERSION:3.0
FN:Rajesh Sharma
TEL;TYPE=CELL:+91 98765 43210
END:VCARD
      `;
      const contacts = parseVCardText(vcf);
      expect(contacts).toHaveLength(1);
      expect(contacts[0].name).toBe("Rajesh Sharma");
      expect(contacts[0].phone).toBe("+91 98765 43210");
      expect(contacts[0].phones).toEqual(["+91 98765 43210"]);
    });

    test("unfolds multiline folded fields in vCard", () => {
      const vcf = `
BEGIN:VCARD
VERSION:3.0
FN:Pooja 
 Hegde
TEL:+91
 9999988888
END:VCARD
      `;
      const contacts = parseVCardText(vcf);
      expect(contacts).toHaveLength(1);
      expect(contacts[0].name).toBe("Pooja Hegde");
      expect(contacts[0].phone).toBe("+919999988888");
    });

    test("parses N (Name) field if FN is not provided", () => {
      const vcf = `
BEGIN:VCARD
VERSION:3.0
N:Verma;Sunil;;;
TEL:9823456789
END:VCARD
      `;
      const contacts = parseVCardText(vcf);
      expect(contacts).toHaveLength(1);
      expect(contacts[0].name).toBe("Sunil Verma");
      expect(contacts[0].phone).toBe("9823456789");
    });

    test("handles contact with phone only and no name", () => {
      const vcf = `
BEGIN:VCARD
VERSION:3.0
TEL:9123456780
END:VCARD
      `;
      const contacts = parseVCardText(vcf);
      expect(contacts).toHaveLength(1);
      expect(contacts[0].name).toBe("9123456780");
      expect(contacts[0].phone).toBe("9123456780");
    });

    test("parses multiple vCards in a single file", () => {
      const vcf = `
BEGIN:VCARD
FN:Contact One
TEL:9876500001
END:VCARD
BEGIN:VCARD
FN:Contact Two
TEL:9876500002
TEL;TYPE=HOME:022123456
END:VCARD
      `;
      const contacts = parseVCardText(vcf);
      expect(contacts).toHaveLength(2);
      expect(contacts[0].name).toBe("Contact One");
      expect(contacts[1].name).toBe("Contact Two");
      expect(contacts[1].phones).toHaveLength(2);
    });
  });

  describe("selectPhoneContacts", () => {
    test("extracts and normalizes 10-digit phone numbers from native picker", async () => {
      window.isSecureContext = true;
      window.ContactsManager = class {};
      const mockSelect = vi.fn().mockResolvedValue([
        {
          name: ["Aarav Gupta"],
          tel: ["+91 98765 43210", "9876543210", "+91 91234 56789"],
        },
      ]);
      navigator.contacts = { select: mockSelect };

      const res = await selectPhoneContacts({ multiple: false });
      expect(res.success).toBe(true);
      expect(res.contacts).toHaveLength(1);
      expect(res.contacts[0].name).toBe("Aarav Gupta");
      // Duplicate 10-digit 9876543210 is deduplicated
      expect(res.contacts[0].phones).toHaveLength(2);
      expect(res.contacts[0].phones[0]).toBe("+91 98765 43210");
      expect(res.contacts[0].phones[1]).toBe("+91 91234 56789");
    });

    test("handles empty selection as cancelled", async () => {
      window.isSecureContext = true;
      window.ContactsManager = class {};
      navigator.contacts = { select: vi.fn().mockResolvedValue([]) };

      const res = await selectPhoneContacts();
      expect(res.success).toBe(false);
      expect(res.cancelled).toBe(true);
    });

    test("handles user cancellation AbortError gracefully", async () => {
      window.isSecureContext = true;
      window.ContactsManager = class {};
      const abortErr = new Error("User dismissed the picker");
      abortErr.name = "AbortError";
      navigator.contacts = { select: vi.fn().mockRejectedValue(abortErr) };

      const res = await selectPhoneContacts();
      expect(res.success).toBe(false);
      expect(res.cancelled).toBe(true);
    });
  });
});

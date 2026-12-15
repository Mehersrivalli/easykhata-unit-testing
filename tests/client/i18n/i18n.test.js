import { describe, it, expect, afterEach } from "vitest";
import i18n from "@client/i18n/i18n";

describe("i18n Internationalization", () => {
  afterEach(async () => {
    // Reset back to English after each test
    await i18n.changeLanguage("en");
  });

  it("renders English translations correctly", () => {
    expect(i18n.t("common.save")).toBe("Save");
    expect(i18n.t("common.cancel")).toBe("Cancel");
    expect(i18n.t("dashboard.thisMonth")).toBe("This Month");
    expect(i18n.t("products.registerProduct")).toBe("Register New Product");
  });

  it("switching to Hindi changes visible translations", async () => {
    await i18n.changeLanguage("hi");

    expect(i18n.t("common.save")).not.toBe("Save");
    expect(typeof i18n.t("common.save")).toBe("string");
    expect(i18n.t("common.save").length).toBeGreaterThan(0);
  });

  it("switching to Telugu changes visible translations", async () => {
    await i18n.changeLanguage("te");

    expect(i18n.t("common.save")).not.toBe("Save");
    expect(typeof i18n.t("common.save")).toBe("string");
    expect(i18n.t("common.save").length).toBeGreaterThan(0);
  });

  it("contains no missing keys for primary common labels across locales", () => {
    const commonKeys = [
      "save",
      "cancel",
      "delete",
      "edit",
      "search",
      "confirm",
      "close",
      "all",
      "total",
      "paid",
      "due",
    ];

    ["en", "hi", "te"].forEach((lang) => {
      commonKeys.forEach((key) => {
        const value = i18n.getResource(lang, "translation", `common.${key}`);
        expect(value).toBeDefined();
        expect(typeof value).toBe("string");
        expect(value.length).toBeGreaterThan(0);
      });
    });
  });
});

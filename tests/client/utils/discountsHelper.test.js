import { describe, it, expect } from "vitest";
import {
  parseBillNotesAndDiscounts,
  serializeBillNotesAndDiscounts,
} from "@client/utils/discountsHelper";

describe("Discounts Helper Utility", () => {
  it("serializes item discounts into notes tag", () => {
    const items = [
      { name: "Item A", discount: 50 },
      { name: "Item B", discount: 0 },
    ];
    const serialized = serializeBillNotesAndDiscounts("Customer requested fast delivery", items);
    expect(serialized).toContain("Customer requested fast delivery");
    expect(serialized).toContain('||DISCOUNTS:{"Item A":50}||');
  });

  it("omits discount tag when no items have discounts", () => {
    const items = [
      { name: "Item A", discount: 0 },
      { name: "Item B", discount: null },
    ];
    const serialized = serializeBillNotesAndDiscounts("Standard delivery", items);
    expect(serialized).toBe("Standard delivery");
    expect(serialized).not.toContain("||DISCOUNTS:");
  });

  it("parses clean notes and discounts dictionary from tagged notes", () => {
    const rawNotes = 'Urgent order\n||DISCOUNTS:{"Item A":50,"Item B":20}||';
    const parsed = parseBillNotesAndDiscounts(rawNotes);

    expect(parsed.notes).toBe("Urgent order");
    expect(parsed.itemDiscounts).toEqual({ "Item A": 50, "Item B": 20 });
  });

  it("handles empty or malformed discount tags gracefully", () => {
    expect(parseBillNotesAndDiscounts("")).toEqual({ notes: "", itemDiscounts: {} });
    expect(parseBillNotesAndDiscounts(null)).toEqual({ notes: "", itemDiscounts: {} });

    const malformed = "Some notes ||DISCOUNTS:invalid_json||";
    const result = parseBillNotesAndDiscounts(malformed);
    expect(result.notes).toContain("Some notes");
  });
});

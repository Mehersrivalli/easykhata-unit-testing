import { describe, it, expect } from "vitest";
import {
  ACTION_GROUPS,
  formatActionLabel,
  getActionBadgeClass,
  getPreciseSummary,
} from "@client/utils/auditHelpers";

describe("Audit Helpers Utility", () => {
  it("defines standard action categories", () => {
    expect(ACTION_GROUPS.length).toBeGreaterThan(0);
    const orderGroup = ACTION_GROUPS.find((g) => g.category === "Orders & Bills");
    expect(orderGroup).toBeDefined();
    expect(orderGroup.actions.some((a) => a.key === "ORDER_CREATE")).toBe(true);
  });

  it("resolves user-friendly action labels", () => {
    expect(formatActionLabel("ORDER_CREATE")).toBe("Order Create");
    expect(formatActionLabel("PAYMENT_CREATE")).toBe("Payment Create");
    expect(formatActionLabel("UNKNOWN_KEY")).toBe("Unknown Key");
    expect(formatActionLabel(null, "FallbackOp")).toBe("FallbackOp");
  });

  it("returns appropriate badge classes for actions and operation types", () => {
    expect(getActionBadgeClass("ORDER_CANCEL")).toBe("badge-action-cancel");
    expect(getActionBadgeClass("ORDER_DELIVERY_UPDATE")).toBe("badge-action-delivery");
    expect(getActionBadgeClass("PAYMENT_CREATE")).toBe("badge-action-payment");
    expect(getActionBadgeClass("USER_DEACTIVATE")).toBe("badge-action-deactivate");
    expect(getActionBadgeClass("USER_ACTIVATE")).toBe("badge-action-activate");
    expect(getActionBadgeClass("PRODUCT_PRICE_UPDATE")).toBe("badge-action-price");
    expect(getActionBadgeClass("ORDER_CONFIRM")).toBe("badge-action-confirm");
    expect(getActionBadgeClass("LOGIN")).toBe("badge-action-auth");
    expect(getActionBadgeClass("RANDOM_CUSTOM_OP", "CREATE")).toBe("badge-action-create");
  });

  it("generates precise human-readable audit summaries", () => {
    expect(getPreciseSummary(null)).toBe("—");

    const descriptiveLog = { notes: "Customer address updated manually" };
    expect(getPreciseSummary(descriptiveLog)).toBe("Customer address updated manually");

    const targetedLog = {
      action: "ORDER_CREATE",
      target: { resourceType: "Bill", identifier: "INV-101" },
      actor: { name: "Agent Smith" },
      notes: "POST request to /api/bills",
    };
    expect(getPreciseSummary(targetedLog)).toBe("Order Create performed on Bill 'INV-101' by Agent Smith");
  });
});

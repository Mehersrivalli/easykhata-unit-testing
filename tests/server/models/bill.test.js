const mongoose = require("mongoose");
const Bill = require("@server/models/Bill");

describe("Bill Model & Calculations", () => {
  const validCustomer = {
    id: "CUST-100",
    name: "John Doe",
    phone: "9876543210",
    address: "MG Road, Bengaluru",
  };
  const validSalespersonId = new mongoose.Types.ObjectId();

  test("calculates line totals, discounts, totalAmount, paidAmount, and dueAmount", async () => {
    const item1 = {
      name: "Product A",
      quantity: 3,
      rate: 200,
      discount: 50,
      amount: 3 * 200 - 50, // 550
    };
    const item2 = {
      name: "Product B",
      quantity: 1,
      rate: 450,
      discount: 0,
      amount: 450,
    };

    const bill = new Bill({
      billNumber: "INV-001",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [item1, item2],
      totalAmount: 1000,
      discount: 100, // overall bill discount
      payments: [
        {
          amount: 300,
          paymentMethod: "UPI",
        },
      ],
    });

    await bill.validate();

    // paidAmount calculated from payments
    expect(bill.paidAmount).toBe(300);
    // dueAmount = Math.max(0, totalAmount (1000) - discount (100) - paid (300)) = 600
    expect(bill.dueAmount).toBe(600);
    // Status with remaining due is "Due"
    expect(bill.status).toBe("Due");
  });

  test("status transition: full payment sets status to 'Completed'", async () => {
    const bill = new Bill({
      billNumber: "INV-002",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [{ name: "P1", quantity: 1, rate: 500, amount: 500 }],
      totalAmount: 500,
      discount: 50,
      payments: [
        {
          amount: 450,
          paymentMethod: "Cash",
        },
      ],
    });

    await bill.validate();

    expect(bill.paidAmount).toBe(450);
    expect(bill.dueAmount).toBe(0);
    expect(bill.status).toBe("Completed");
  });

  test("status transition: 100% discount results in zero due and 'Completed'", async () => {
    const bill = new Bill({
      billNumber: "INV-003",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [{ name: "Free Sample", quantity: 1, rate: 100, amount: 100 }],
      totalAmount: 100,
      discount: 100, // 100% discount
      payments: [],
    });

    await bill.validate();

    expect(bill.dueAmount).toBe(0);
    expect(bill.status).toBe("Completed");
  });

  test("overpayment: dueAmount clamped to 0 and status is 'Completed'", async () => {
    // CONFIRM: current behavior - overpayment keeps paidAmount as recorded, clamps dueAmount to 0
    const bill = new Bill({
      billNumber: "INV-004",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [{ name: "Item", quantity: 1, rate: 200, amount: 200 }],
      totalAmount: 200,
      discount: 0,
      payments: [
        {
          amount: 350, // paid more than total
          paymentMethod: "Cash",
        },
      ],
    });

    await bill.validate();

    expect(bill.paidAmount).toBe(350);
    expect(bill.dueAmount).toBe(0);
    expect(bill.status).toBe("Completed");
  });

  test("status preservation: 'Draft' and 'Cancelled' preserve status regardless of payments", async () => {
    const draftBill = new Bill({
      billNumber: "INV-DRAFT",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [{ name: "P1", quantity: 1, rate: 200, amount: 200 }],
      totalAmount: 200,
      status: "Draft",
    });

    await draftBill.validate();
    expect(draftBill.status).toBe("Draft");

    const cancelledBill = new Bill({
      billNumber: "INV-CANCEL",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [{ name: "P1", quantity: 1, rate: 200, amount: 200 }],
      totalAmount: 200,
      status: "Cancelled",
    });

    await cancelledBill.validate();
    expect(cancelledBill.status).toBe("Cancelled");
    expect(cancelledBill.dueAmount).toBe(0);
  });

  test("supports orderNo, variantName, productId, and variantId on bill and items", async () => {
    const prodId = new mongoose.Types.ObjectId();
    const varId = new mongoose.Types.ObjectId();
    const bill = new Bill({
      billNumber: "AA000001",
      orderNo: "000001",
      customer: validCustomer,
      salesperson: validSalespersonId,
      items: [
        {
          name: "Tea Powder",
          variantName: "250g Pack",
          productId: prodId,
          variantId: varId,
          quantity: 2,
          rate: 120,
          amount: 240,
        },
      ],
      totalAmount: 240,
      payments: [{ amount: 240, paymentMethod: "Cash" }],
    });

    await bill.validate();
    expect(bill.orderNo).toBe("000001");
    expect(bill.items[0].variantName).toBe("250g Pack");
    expect(bill.items[0].productId.toString()).toBe(prodId.toString());
    expect(bill.items[0].variantId.toString()).toBe(varId.toString());
  });

  test("rejects negative rate, negative quantity, or missing required fields", async () => {
    const invalidBill = new Bill({
      billNumber: "",
      totalAmount: -50,
      items: [
        {
          name: "Invalid",
          quantity: 0, // min is 1
          rate: -10, // min is 0
          amount: 0,
        },
      ],
    });

    let validationError;
    try {
      await invalidBill.validate();
    } catch (err) {
      validationError = err;
    }

    expect(validationError).toBeDefined();
    expect(validationError.errors["billNumber"]).toBeDefined();
    expect(validationError.errors["items.0.quantity"]).toBeDefined();
    expect(validationError.errors["items.0.rate"]).toBeDefined();
    expect(validationError.errors["totalAmount"]).toBeDefined();
  });
});

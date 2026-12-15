import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import AuditDiffModal from "c:/Users/sriva/easy-khata/client/src/components/audit/AuditDiffModal.jsx";

describe("AuditDiffModal Component", () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null if log is null", () => {
    const { container } = render(<AuditDiffModal log={null} onClose={mockOnClose} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders visual diff table for EDIT operations", () => {
    const mockEditLog = {
      _id: "log-1",
      action: "UPDATE_PRODUCT",
      operationType: "EDIT",
      category: "INVENTORY",
      severity: "MEDIUM",
      createdAt: "2026-10-31T12:00:00.000Z",
      actor: { name: "Admin John", role: "flty_admin" },
      target: { resourceType: "Product", identifier: "Rice Bag" },
      metadata: { ipAddress: "192.168.1.1" },
      notes: "Price correction for festive season",
      changes: {
        diff: {
          price: { from: 1000, to: 1200 },
          isActive: { from: false, to: true },
          description: { from: "", to: "Updated Basmati description" },
        },
      },
    };

    render(<AuditDiffModal log={mockEditLog} onClose={mockOnClose} />);

    expect(screen.getByText(/Product: Rice Bag/i)).toBeInTheDocument();
    expect(screen.getByText(/Admin John/i)).toBeInTheDocument();
    expect(screen.getByText("Price correction for festive season")).toBeInTheDocument();
    expect(screen.getByText("192.168.1.1")).toBeInTheDocument();

    // Table headers and diff values
    expect(screen.getByText(/Modified Field/i)).toBeInTheDocument();
    expect(screen.getByText("1,000")).toBeInTheDocument();
    expect(screen.getByText("1,200")).toBeInTheDocument();
    expect(screen.getByText("False")).toBeInTheDocument();
    expect(screen.getByText("True")).toBeInTheDocument();
  });

  it("renders snapshot view for DELETE operations", () => {
    const mockDeleteLog = {
      _id: "log-2",
      action: "DELETE_CUSTOMER",
      operationType: "DELETE",
      category: "CUSTOMERS",
      severity: "HIGH",
      createdAt: "2026-10-30T10:00:00.000Z",
      actor: { name: "Manager Dave", role: "admin" },
      target: { resourceType: "Customer", identifier: "Acme Corp" },
      changes: {
        deletedSnapshot: {
          name: "Acme Corp",
          phone: "9876543210",
          city: "Hyderabad",
          password: "sensitive_hash", // Should be filtered out
        },
      },
    };

    render(<AuditDiffModal log={mockDeleteLog} onClose={mockOnClose} />);

    expect(screen.getByText(/Permanent Audit Record/i)).toBeInTheDocument();
    expect(screen.getByText("Acme Corp")).toBeInTheDocument();
    expect(screen.getByText("9876543210")).toBeInTheDocument();
    expect(screen.getByText("Hyderabad")).toBeInTheDocument();
    expect(screen.queryByText("sensitive_hash")).not.toBeInTheDocument();
  });

  it("renders created snapshot for CREATE operations", () => {
    const mockCreateLog = {
      _id: "log-3",
      action: "CREATE_BILL",
      operationType: "CREATE",
      createdAt: "2026-10-29T14:30:00.000Z",
      actor: { name: "Salesperson Sarah", role: "salesperson" },
      target: { resourceType: "Order", identifier: "INV-1001" },
      changes: {
        after: {
          billNumber: "INV-1001",
          totalAmount: 4500,
          status: "Completed",
          tags: ["urgent", "wholesale"],
        },
      },
    };

    render(<AuditDiffModal log={mockCreateLog} onClose={mockOnClose} />);

    expect(screen.getByText(/Created Record Snapshot/i)).toBeInTheDocument();
    expect(screen.getByText("INV-1001")).toBeInTheDocument();
    expect(screen.getByText("4,500")).toBeInTheDocument();
    expect(screen.getByText("urgent")).toBeInTheDocument();
    expect(screen.getByText("wholesale")).toBeInTheDocument();
  });

  it("handles image values with photo viewer and enlarge lightbox", () => {
    const mockImgLog = {
      _id: "log-4",
      action: "UPDATE_PRODUCT",
      operationType: "EDIT",
      createdAt: "2026-10-28T09:00:00.000Z",
      actor: { name: "Admin", role: "flty_admin" },
      changes: {
        diff: {
          photo: {
            from: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            to: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
          },
        },
      },
    };

    render(<AuditDiffModal log={mockImgLog} onClose={mockOnClose} />);

    const enlargeBtns = screen.getAllByRole("button", { name: /View Full Photo/i });
    expect(enlargeBtns.length).toBeGreaterThan(0);

    // Open lightbox
    fireEvent.click(enlargeBtns[0]);
    expect(screen.getByText("Photo Preview")).toBeInTheDocument();

    // Close lightbox
    const lightboxClose = document.querySelector(".audit-lightbox-close");
    fireEvent.click(lightboxClose);
    expect(screen.queryByText("Photo Preview")).not.toBeInTheDocument();
  });

  it("switches to raw JSON tab", () => {
    const mockLog = {
      _id: "log-5",
      action: "LOGIN",
      operationType: "AUTH",
      actor: { name: "User" },
      createdAt: "2026-10-27T08:00:00.000Z",
    };

    render(<AuditDiffModal log={mockLog} onClose={mockOnClose} />);

    const rawTabBtn = screen.getByRole("button", { name: /Full Audit JSON/i });
    fireEvent.click(rawTabBtn);

    expect(screen.getByText(/"operationType": "AUTH"/i)).toBeInTheDocument();
  });

  it("renders empty state fallback when no diff and no snapshot exists", () => {
    const mockEmptyLog = {
      _id: "log-6",
      action: "SYSTEM_SYNC",
      operationType: "AUTH",
      actor: { name: "Cron" },
      createdAt: "2026-10-26T00:00:00.000Z",
    };

    render(<AuditDiffModal log={mockEmptyLog} onClose={mockOnClose} />);
    expect(
      screen.getByText(/No field differences or record snapshot captured/i)
    ).toBeInTheDocument();
  });

  it("calls onClose when close button or modal backdrop is clicked", () => {
    const mockLog = {
      _id: "log-7",
      action: "LOGOUT",
      createdAt: "2026-10-25T18:00:00.000Z",
    };

    const { container } = render(<AuditDiffModal log={mockLog} onClose={mockOnClose} />);

    const closeBtn = screen.getAllByRole("button", { name: "Close" })[0];
    fireEvent.click(closeBtn);
    expect(mockOnClose).toHaveBeenCalledTimes(1);

    // Click backdrop
    const backdrop = container.querySelector(".audit-modal-backdrop");
    fireEvent.click(backdrop);
    expect(mockOnClose).toHaveBeenCalledTimes(2);
  });
});

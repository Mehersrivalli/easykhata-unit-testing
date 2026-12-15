import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DashboardFilterBar from "@client/components/dashboard/DashboardFilterBar";
import "@client/i18n/i18n";

describe("DashboardFilterBar Component", () => {
  it("renders exactly 'This Month' and 'All' pills, and NO '6 Months' pill", () => {
    render(
      <DashboardFilterBar
        timeFilter="current_month"
        setTimeFilter={vi.fn()}
        customStartDate=""
        setCustomStartDate={vi.fn()}
        customEndDate=""
        setCustomEndDate={vi.fn()}
        monthStartDate="2026-10-01"
        monthEndDate="2026-10-31"
      />
    );

    expect(screen.getByRole("button", { name: /This Month/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /All/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /6 Months/i })).toBeNull();
  });

  it("highlights 'This Month' pill when current_month is active", () => {
    render(
      <DashboardFilterBar
        timeFilter="current_month"
        setTimeFilter={vi.fn()}
        customStartDate=""
        setCustomStartDate={vi.fn()}
        customEndDate=""
        setCustomEndDate={vi.fn()}
        monthStartDate="2026-10-01"
        monthEndDate="2026-10-31"
      />
    );

    const thisMonthBtn = screen.getByRole("button", { name: /This Month/i });
    const allBtn = screen.getByRole("button", { name: /All/i });

    expect(thisMonthBtn.className).toContain("active");
    expect(allBtn.className).not.toContain("active");
  });

  it("renders date inputs with 'Start Date' and 'End Date' placeholders", () => {
    render(
      <DashboardFilterBar
        timeFilter="custom"
        setTimeFilter={vi.fn()}
        customStartDate="2026-10-05"
        setCustomStartDate={vi.fn()}
        customEndDate="2026-10-20"
        setCustomEndDate={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText(/Start Date/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/End Date/i)).toBeInTheDocument();
  });

  it("calls setTimeFilter and sets month dates when clicking 'This Month'", async () => {
    const setTimeFilter = vi.fn();
    const setCustomStartDate = vi.fn();
    const setCustomEndDate = vi.fn();
    const user = userEvent.setup();

    render(
      <DashboardFilterBar
        timeFilter="total"
        setTimeFilter={setTimeFilter}
        customStartDate=""
        setCustomStartDate={setCustomStartDate}
        customEndDate=""
        setCustomEndDate={setCustomEndDate}
        monthStartDate="2026-10-01"
        monthEndDate="2026-10-31"
      />
    );

    await user.click(screen.getByRole("button", { name: /This Month/i }));

    expect(setTimeFilter).toHaveBeenCalledWith("current_month");
    expect(setCustomStartDate).toHaveBeenCalledWith("2026-10-01");
    expect(setCustomEndDate).toHaveBeenCalledWith("2026-10-31");
  });

  it("clears dates when clicking 'All'", async () => {
    const setTimeFilter = vi.fn();
    const setCustomStartDate = vi.fn();
    const setCustomEndDate = vi.fn();
    const user = userEvent.setup();

    render(
      <DashboardFilterBar
        timeFilter="current_month"
        setTimeFilter={setTimeFilter}
        customStartDate="2026-10-01"
        setCustomStartDate={setCustomStartDate}
        customEndDate="2026-10-31"
        setCustomEndDate={setCustomEndDate}
        monthStartDate="2026-10-01"
        monthEndDate="2026-10-31"
      />
    );

    await user.click(screen.getByRole("button", { name: /All/i }));

    expect(setTimeFilter).toHaveBeenCalledWith("total");
    expect(setCustomStartDate).toHaveBeenCalledWith("");
    expect(setCustomEndDate).toHaveBeenCalledWith("");
  });
});

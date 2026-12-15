import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import Pagination from "@client/components/common/Pagination";

describe("Pagination Component", () => {
  it("returns null when totalItems is 0 or negative", () => {
    const { container } = render(
      <Pagination totalItems={0} currentPage={1} onPageChange={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("returns null when only 1 page exists and showPageSize is false", () => {
    const { container } = render(
      <Pagination
        totalItems={8}
        pageSize={10}
        currentPage={1}
        showPageSize={false}
        onPageChange={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders item range info and page size dropdown selector", () => {
    const pageChangeMock = vi.fn();
    const pageSizeChangeMock = vi.fn();

    const { container } = render(
      <Pagination
        currentPage={2}
        totalItems={45}
        pageSize={10}
        onPageChange={pageChangeMock}
        onPageSizeChange={pageSizeChangeMock}
        itemLabel="orders"
        showPageSize={true}
      />
    );

    expect(container.querySelector(".pagination-info")).toHaveTextContent("11");
    expect(container.querySelector(".pagination-info")).toHaveTextContent("20");
    expect(container.querySelector(".pagination-info")).toHaveTextContent("45");

    const select = screen.getByRole("combobox");
    expect(select).toHaveValue("10");

    fireEvent.change(select, { target: { value: "25" } });
    expect(pageSizeChangeMock).toHaveBeenCalledWith(25);
  });

  it("handles pagination clicks across pages", () => {
    const pageChangeMock = vi.fn();

    render(
      <Pagination
        currentPage={1}
        totalItems={50}
        pageSize={10}
        onPageChange={pageChangeMock}
      />
    );

    // Click page 3
    const page3Btn = screen.getByRole("button", { name: "3" });
    fireEvent.click(page3Btn);
    expect(pageChangeMock).toHaveBeenCalledWith(3);
  });

  it("handles smart ellipsis for large page counts", () => {
    const { container } = render(
      <Pagination
        currentPage={5}
        totalItems={150}
        pageSize={10}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "15" })).toBeInTheDocument();
    expect(container.querySelectorAll(".pagination-ellipsis")).toHaveLength(2);
  });
});

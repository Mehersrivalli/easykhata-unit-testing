import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import { usePagination } from "@client/hooks/usePagination";

describe("usePagination Hook", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("calculates pagination metadata and slices items correctly", () => {
    const items = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));

    const { result } = renderHook(() => usePagination(items, 10, 1));

    expect(result.current.totalItems).toBe(25);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.currentPage).toBe(1);
    expect(result.current.paginatedItems).toHaveLength(10);
    expect(result.current.paginatedItems[0].id).toBe(1);
    expect(result.current.paginatedItems[9].id).toBe(10);
  });

  it("updates currentPage and saves to sessionStorage", () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: i + 1 }));

    const { result } = renderHook(() => usePagination(items, 10, 1));

    act(() => {
      result.current.setCurrentPage(2);
    });

    expect(result.current.currentPage).toBe(2);
    expect(result.current.paginatedItems[0].id).toBe(11);
    expect(sessionStorage.getItem(`pagination:${window.location.pathname}${window.location.search}`)).toBe("2");
  });

  it("resets to page 1 when setPageSize is called", () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ id: i + 1 }));

    const { result } = renderHook(() => usePagination(items, 10, 2));

    act(() => {
      result.current.setPageSize(20);
    });

    expect(result.current.pageSize).toBe(20);
    expect(result.current.currentPage).toBe(1);
    expect(result.current.totalPages).toBe(2);
  });

  it("automatically resets currentPage to 1 if items decrease and currentPage > totalPages", () => {
    let items = Array.from({ length: 50 }, (_, i) => ({ id: i + 1 }));

    const { result, rerender } = renderHook(({ list }) => usePagination(list, 10, 1), {
      initialProps: { list: items },
    });

    act(() => {
      result.current.setCurrentPage(5);
    });
    expect(result.current.currentPage).toBe(5);

    // Filter items down to 12 items (only 2 pages now)
    items = items.slice(0, 12);
    rerender({ list: items });

    expect(result.current.currentPage).toBe(1);
  });
});

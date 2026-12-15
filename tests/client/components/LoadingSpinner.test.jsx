import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import LoadingSpinner from "@client/components/common/LoadingSpinner";

describe("LoadingSpinner Component", () => {
  it("renders with default 'Loading...' text and medium ring size", () => {
    const { container } = render(<LoadingSpinner />);

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    const ring = container.querySelector(".spinner-ring.medium");
    expect(ring).toBeInTheDocument();
    expect(container.querySelector(".spinner-container")).not.toHaveClass("full-screen");
    expect(container.querySelector(".spinner-container")).not.toHaveClass("inline");
  });

  it("renders with custom text, small size, and inline styling", () => {
    const { container } = render(
      <LoadingSpinner text="Saving invoice..." size="small" inline />
    );

    expect(screen.getByText("Saving invoice...")).toBeInTheDocument();
    expect(container.querySelector(".spinner-ring.small")).toBeInTheDocument();
    expect(container.querySelector(".spinner-container")).toHaveClass("inline");
  });

  it("renders fullScreen wrapper with large size", () => {
    const { container } = render(
      <LoadingSpinner text="Initializing application" size="large" fullScreen />
    );

    expect(screen.getByText("Initializing application")).toBeInTheDocument();
    expect(container.querySelector(".spinner-ring.large")).toBeInTheDocument();
    expect(container.querySelector(".spinner-container")).toHaveClass("full-screen");
  });
});

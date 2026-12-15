import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import LanguageSwitcher from "@client/components/common/LanguageSwitcher";
import i18n from "@client/i18n/i18n";

describe("LanguageSwitcher Component", () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage("en");
  });

  it("renders trigger button with current language native name and flag", () => {
    render(<LanguageSwitcher />);

    const selectBtn = screen.getByRole("button", { name: "Select Language" });
    expect(selectBtn).toBeInTheDocument();
    expect(screen.getByText("English")).toBeInTheDocument();
    expect(screen.getByText("▼")).toBeInTheDocument();
  });

  it("opens dropdown menu on click and lists all supported languages (English, Telugu, Hindi)", () => {
    render(<LanguageSwitcher />);

    const selectBtn = screen.getByRole("button", { name: "Select Language" });
    fireEvent.click(selectBtn);

    expect(screen.getByText("▲")).toBeInTheDocument();
    expect(screen.getByText("తెలుగు")).toBeInTheDocument();
    expect(screen.getByText("हिन्दी")).toBeInTheDocument();
    expect(screen.getByText("✓")).toBeInTheDocument(); // active English checkmark
  });

  it("switches language, persists to localStorage, and closes dropdown on item click", async () => {
    const changeLangSpy = vi.spyOn(i18n, "changeLanguage");

    const { container } = render(<LanguageSwitcher />);

    const selectBtn = screen.getByRole("button", { name: "Select Language" });
    fireEvent.click(selectBtn);

    const teluguBtn = screen.getByText("తెలుగు").closest("button");
    fireEvent.click(teluguBtn);

    expect(changeLangSpy).toHaveBeenCalledWith("te");
    expect(localStorage.getItem("flty_language")).toBe("te");
    expect(container.querySelector(".lang-dropdown-menu")).not.toBeInTheDocument(); // dropdown closed

    changeLangSpy.mockRestore();
  });

  it("closes dropdown when user clicks outside the container", () => {
    render(
      <div>
        <div data-testid="outside">Outside area</div>
        <LanguageSwitcher />
      </div>
    );

    const selectBtn = screen.getByRole("button", { name: "Select Language" });
    fireEvent.click(selectBtn);
    expect(screen.getByText("తెలుగు")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId("outside"));
    expect(screen.queryByText("తెలుగు")).not.toBeInTheDocument();
  });
});

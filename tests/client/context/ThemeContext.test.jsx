import { render, screen } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import { ThemeProvider, useTheme } from "@client/context/ThemeContext";

function TestThemeConsumer() {
  const { theme, toggleTheme, setTheme } = useTheme();

  return (
    <div>
      <span data-testid="current-theme">{theme}</span>
      <button onClick={() => toggleTheme()}>Toggle</button>
      <button onClick={() => setTheme("dark")}>Set Dark</button>
    </div>
  );
}

describe("ThemeContext & ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("provides light theme by default and sets DOM data-theme attribute", () => {
    render(
      <ThemeProvider>
        <TestThemeConsumer />
      </ThemeProvider>
    );

    expect(screen.getByTestId("current-theme").textContent).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("throws error when useTheme is called outside of ThemeProvider", () => {
    expect(() => {
      render(<TestThemeConsumer />);
    }).toThrow("useTheme must be used within a ThemeProvider");
  });
});

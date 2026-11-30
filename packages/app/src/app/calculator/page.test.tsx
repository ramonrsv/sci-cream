import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// The view is covered by its own test
vi.mock("@/app/_components/calculator-view", () => ({
  CalculatorView: () => <div data-testid="calculator-view" />,
}));

const { default: CalculatorPage, metadata } = await import("./page");

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the calculator for search, credited to its route", () => {
    expect(metadata.title).toBe("Ice Cream Calculator");
    expect(metadata.description).toBeDefined();
    expect(metadata.alternates?.canonical).toBe("/calculator");
  });
});

describe("CalculatorPage", () => {
  it("renders the calculator", () => {
    render(<CalculatorPage />);
    expect(screen.getByTestId("calculator-view")).toBeInTheDocument();
  });
});

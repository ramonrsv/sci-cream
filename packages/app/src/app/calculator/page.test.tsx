import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { readJsonLd } from "@/__tests__/unit/json-ld";
import { webApplicationJsonLd } from "@/lib/structured-data";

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

  it("describes the app to search engines as its metadata does", () => {
    const { container } = render(<CalculatorPage />);
    expect(readJsonLd(container)).toEqual([
      webApplicationJsonLd(String(metadata.description), "/calculator"),
    ]);
  });
});

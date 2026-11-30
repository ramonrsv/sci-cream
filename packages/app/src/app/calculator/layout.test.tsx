import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import CalculatorLayout, { metadata } from "./layout";

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the calculator for search, credited to its route", () => {
    expect(metadata.title).toBe("Ice Cream Calculator");
    expect(metadata.description).toBeDefined();
    expect(metadata.alternates?.canonical).toBe("/calculator");
  });
});

describe("CalculatorLayout", () => {
  it("renders the page as is", () => {
    render(
      <CalculatorLayout>
        <p>page</p>
      </CalculatorLayout>,
    );
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});

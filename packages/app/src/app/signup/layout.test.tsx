import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import SignUpLayout, { metadata } from "./layout";

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the page, and keeps it out of search indexes", () => {
    expect(metadata.title).toBe("Create an account");
    expect(metadata.robots).toEqual({ index: false });
  });
});

describe("SignUpLayout", () => {
  it("renders the page as is", () => {
    render(
      <SignUpLayout>
        <p>page</p>
      </SignUpLayout>,
    );
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});

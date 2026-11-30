import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import SignInLayout, { metadata } from "./layout";

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the page, and keeps it out of search indexes", () => {
    expect(metadata.title).toBe("Sign in");
    expect(metadata.robots).toEqual({ index: false });
  });
});

describe("SignInLayout", () => {
  it("renders the page as is", () => {
    render(
      <SignInLayout>
        <p>page</p>
      </SignInLayout>,
    );
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});

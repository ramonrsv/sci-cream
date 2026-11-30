import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// The form is covered by its own test
vi.mock("@/app/_components/signup-form", () => ({
  SignUpForm: () => <form data-testid="signup-form" />,
}));

const { default: SignUpPage, metadata } = await import("./page");

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the page, and keeps it out of search indexes", () => {
    expect(metadata.title).toBe("Create an account");
    expect(metadata.robots).toEqual({ index: false });
  });
});

describe("SignUpPage", () => {
  it("renders the sign-up form", () => {
    render(<SignUpPage />);
    expect(screen.getByTestId("signup-form")).toBeInTheDocument();
  });
});

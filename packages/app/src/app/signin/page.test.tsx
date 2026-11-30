import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// The form is covered by its own test
vi.mock("@/app/_components/signin-form", () => ({
  SignInForm: () => <form data-testid="signin-form" />,
}));

const { default: SignInPage, metadata } = await import("./page");

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the page, and keeps it out of search indexes", () => {
    expect(metadata.title).toBe("Sign in");
    expect(metadata.robots).toEqual({ index: false });
  });
});

describe("SignInPage", () => {
  it("renders the sign-in form", () => {
    render(<SignInPage />);
    expect(screen.getByTestId("signin-form")).toBeInTheDocument();
  });
});

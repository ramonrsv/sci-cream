import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextAuthConfig } from "next-auth";

/** The config `./auth` passes to `NextAuth`, whose callbacks these tests call */
const captured = vi.hoisted(() => ({ config: undefined as NextAuthConfig | undefined }));

vi.mock("next-auth", () => ({
  default: (config: NextAuthConfig) => {
    captured.config = config;
    return {};
  },
}));

vi.mock("@/lib/data/support/users", () => ({ findUserByEmail: vi.fn(), insertUser: vi.fn() }));

import "./auth";
import { findUserByEmail, insertUser } from "@/lib/data/support/users";
import { UNVERIFIED_EMAIL_ERROR } from "@/lib/verified-email";

const mockFindUser = vi.mocked(findUserByEmail);
const mockInsertUser = vi.mocked(insertUser);

/** Call the `signIn` callback as a Google sign-in, with the given email and `email_verified` */
function signInWithGoogle(email: string | undefined, email_verified: boolean) {
  return captured.config!.callbacks!.signIn!({
    user: { name: "Alice", email },
    account: { provider: "google", type: "oidc", providerAccountId: "1" },
    profile: { email, email_verified },
  });
}

const REFUSED = `/signin?error=${UNVERIFIED_EMAIL_ERROR}`;

describe("signIn callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindUser.mockResolvedValue(undefined);
  });

  it("creates a user on their first OAuth sign-in", async () => {
    expect(await signInWithGoogle("a@b.com", true)).toBe(true);
    expect(mockInsertUser).toHaveBeenCalledWith({ name: "Alice", email: "a@b.com" });
  });

  it("signs an existing user in without creating another", async () => {
    mockFindUser.mockResolvedValue({
      id: 1,
      name: "Alice",
      email: "a@b.com",
      passwordHash: null,
      isAdmin: false,
      trackingOptOut: false,
      createdAt: new Date(),
    });
    expect(await signInWithGoogle("a@b.com", true)).toBe(true);
    expect(mockInsertUser).not.toHaveBeenCalled();
  });

  it("refuses an unverified email, without looking up or creating a user", async () => {
    expect(await signInWithGoogle("a@b.com", false)).toBe(REFUSED);
    expect(mockFindUser).not.toHaveBeenCalled();
    expect(mockInsertUser).not.toHaveBeenCalled();
  });

  it("refuses an OAuth user without an email", async () => {
    expect(await signInWithGoogle(undefined, true)).toBe(REFUSED);
    expect(mockInsertUser).not.toHaveBeenCalled();
  });

  it("allows credentials, which `authorize` has checked", async () => {
    const allowed = await captured.config!.callbacks!.signIn!({
      user: { name: "Alice", email: "a@b.com" },
      account: { provider: "credentials", type: "credentials", providerAccountId: "1" },
    });
    expect(allowed).toBe(true);
    expect(mockInsertUser).not.toHaveBeenCalled();
  });

  it("throws without an account, rather than allowing the sign-in", async () => {
    await expect(
      captured.config!.callbacks!.signIn!({ user: { name: "Alice", email: "a@b.com" } }),
    ).rejects.toThrow("without an account");
    expect(mockInsertUser).not.toHaveBeenCalled();
  });
});

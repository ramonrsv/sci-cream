import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { isEmailVerified } from "./verified-email";

const mockFetch = vi.fn<typeof fetch>();

/** Have GitHub answer with the given emails */
function mockGitHubEmails(emails: { email: string; primary: boolean; verified: boolean }[]) {
  mockFetch.mockResolvedValue(Response.json(emails));
}

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockReset();
});

describe("isEmailVerified", () => {
  describe("google", () => {
    const account = { provider: "google" };

    it("takes the profile's email_verified", async () => {
      expect(await isEmailVerified("a@b.com", account, { email_verified: true })).toBe(true);
      expect(await isEmailVerified("a@b.com", account, { email_verified: false })).toBe(false);
    });

    it("is false when the profile doesn't say", async () => {
      expect(await isEmailVerified("a@b.com", account, {})).toBe(false);
      expect(await isEmailVerified("a@b.com", account)).toBe(false);
    });
  });

  describe("github", () => {
    const account = { provider: "github", access_token: "token" };

    it("asks GitHub with the user's token", async () => {
      mockGitHubEmails([{ email: "a@b.com", primary: true, verified: true }]);
      expect(await isEmailVerified("a@b.com", account)).toBe(true);

      const [url, init] = mockFetch.mock.calls[0];
      expect(url).toBe("https://api.github.com/user/emails");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token");
    });

    it("is false for an unverified email, whatever the user's others are", async () => {
      mockGitHubEmails([
        { email: "a@b.com", primary: true, verified: false },
        { email: "other@b.com", primary: false, verified: true },
      ]);
      expect(await isEmailVerified("a@b.com", account)).toBe(false);
    });

    it("is false for an email that isn't the user's", async () => {
      mockGitHubEmails([{ email: "other@b.com", primary: true, verified: true }]);
      expect(await isEmailVerified("a@b.com", account)).toBe(false);
    });

    it("ignores casing, since Auth.js lowercases the email", async () => {
      mockGitHubEmails([{ email: "Alice@B.com", primary: true, verified: true }]);
      expect(await isEmailVerified("alice@b.com", account)).toBe(true);
    });

    it("throws when GitHub doesn't answer with the emails", async () => {
      mockFetch.mockResolvedValue(new Response(null, { status: 403 }));
      await expect(isEmailVerified("a@b.com", account)).rejects.toThrow("403");
    });
  });

  it("throws for a provider it has no check for", async () => {
    await expect(
      isEmailVerified("a@b.com", { provider: "other" }, { email_verified: true }),
    ).rejects.toThrow('"other"');
  });
});

import type { Account, Profile } from "next-auth";
import type { GitHubEmail } from "next-auth/providers/github";

/** The `error` param of `/signin` when a provider doesn't vouch for the user's email */
export const UNVERIFIED_EMAIL_ERROR = "EmailNotVerified";

/**
 * Whether the OAuth provider has verified that `email` belongs to the person signing in.
 *
 * Accounts are found by email, so an unverified one could open someone else's account. Throws for
 * a provider it has no check for, so that adding one requires deciding how it vouches for emails.
 */
export async function isEmailVerified(
  email: string,
  account: Pick<Account, "provider" | "access_token">,
  profile?: Profile,
): Promise<boolean> {
  switch (account.provider) {
    case "google":
      return profile?.email_verified === true;
    case "github":
      return isGitHubEmailVerified(email, account.access_token);
    default:
      throw new Error(`No email verification check for provider "${account.provider}"`);
  }
}

/** Look `email` up in the user's GitHub emails, since their GitHub profile omits `verified`. */
async function isGitHubEmailVerified(email: string, accessToken?: string): Promise<boolean> {
  const res = await fetch("https://api.github.com/user/emails", {
    headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": "authjs" },
  });
  if (!res.ok) throw new Error(`GitHub responded ${res.status} to the user's emails`);

  // Auth.js lowercases the email it passes on, but GitHub returns each as the user typed it
  const emails = (await res.json()) as GitHubEmail[];
  return emails.some((e) => e.verified && e.email.toLowerCase() === email.toLowerCase());
}

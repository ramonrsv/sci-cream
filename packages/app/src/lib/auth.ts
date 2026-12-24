import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";

import authConfig from "@/../auth.config";
import { findUserByEmail, insertUser } from "@/lib/data/support/users";
import { verifyDefined } from "@/lib/util";
import { isEmailVerified, UNVERIFIED_EMAIL_ERROR } from "@/lib/verified-email";

declare module "next-auth" {
  interface User {
    /** `users.tracking_opt_out` as of sign-in, which the `session` callback sets */
    trackingOptOut?: boolean;
    /** Whether the user could open the admin console at sign-in, for the account menu */
    isAdmin?: boolean;
    /** The NextAuth provider id the user signed in with, e.g. `google` or `credentials` */
    provider?: string;
  }
}

/** NextAuth handlers and helpers for authentication, session management, and sign-in/sign-out. */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    ...authConfig.providers,
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials.email as string | undefined;
        const password = credentials.password as string | undefined;

        if (!email || !password) return null;

        const user = await findUserByEmail(email);
        if (!user || !user.passwordHash) return null;

        const valid = await compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: String(user.id), name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      // Auth.js passes an account for every kind of sign-in, though its type is optional
      verifyDefined(account, "Sign-in without an account");

      // `authorize` has already checked the password
      if (account.provider === "credentials") return true;

      // OAuth sign-in: find or create user by email, once the provider vouches for it
      if (!user.email || !(await isEmailVerified(user.email, account, profile)))
        return `/signin?error=${UNVERIFIED_EMAIL_ERROR}`;

      const existing = await findUserByEmail(user.email);
      if (!existing) await insertUser({ name: user.name ?? user.email, email: user.email });

      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        const dbUser = await findUserByEmail(user.email!);
        if (dbUser) {
          token.dbUserId = dbUser.id;
          token.trackingOptOut = dbUser.trackingOptOut;
          // Read once, at sign-in. `is_admin` is set by hand, so a new admin signs in again to
          // see the admin console link; `/admin/reports` itself checks the database on each visit.
          token.isAdmin = dbUser.isAdmin;
        }
      }
      if (account) token.provider = account.provider;
      return token;
    },
    session({ session, token }) {
      // The `users.id` the `jwt` callback stores, which the token types as `unknown`
      const dbUserId = token.dbUserId as number | undefined;
      if (dbUserId) {
        session.user.id = String(dbUserId);
      }
      // Absent from a token issued before the column, and typed `unknown` like `dbUserId`
      session.user.trackingOptOut = token.trackingOptOut as boolean | undefined;
      // Both only shape the account menu; nothing on the server trusts them from the session
      session.user.isAdmin = token.isAdmin === true;
      if (typeof token.provider === "string") session.user.provider = token.provider;
      return session;
    },
  },
});

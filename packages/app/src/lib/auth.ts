import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";

import authConfig from "@/../auth.config";
import { findUserByEmail, insertUser } from "@/lib/data/support/users";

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
    async signIn({ user, account }) {
      if (!account || !user.email) return true;

      // OAuth sign-in: find or create user by email
      if (account.provider !== "credentials") {
        const existing = await findUserByEmail(user.email);
        if (!existing) await insertUser({ name: user.name ?? user.email, email: user.email });
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        const dbUser = await findUserByEmail(user.email!);
        if (dbUser) {
          token.dbUserId = dbUser.id;
        }
      }
      return token;
    },
    session({ session, token }) {
      // The `users.id` the `jwt` callback stores, which the token types as `unknown`
      const dbUserId = token.dbUserId as number | undefined;
      if (dbUserId) {
        session.user.id = String(dbUserId);
      }
      return session;
    },
  },
});

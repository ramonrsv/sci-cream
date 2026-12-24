import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";

import { findUserByEmail, insertUser } from "@/lib/data/support/users";
import { db } from "@/lib/database/client";
import { usersTable } from "@/lib/database/schema";

import { TEST_USER_A } from "@/__tests__/seed-assets";

const NEW_EMAIL = "users.test@sci-cream.ca";

afterEach(async () => {
  await db.delete(usersTable).where(eq(usersTable.email, NEW_EMAIL));
});

describe("findUserByEmail", () => {
  it("ignores casing and surrounding whitespace", async () => {
    const user = await findUserByEmail(TEST_USER_A.email);
    expect(user).toBeDefined();
    expect(await findUserByEmail(` ${TEST_USER_A.email.toUpperCase()} `)).toEqual(user);
  });
});

describe("insertUser", () => {
  it("stores the email lowercased and trimmed", async () => {
    const inserted = await insertUser({ name: "New", email: " Users.Test@Sci-Cream.ca " });
    expect(inserted.email).toBe(NEW_EMAIL);
    expect(await findUserByEmail(NEW_EMAIL)).toEqual(inserted);
  });

  it("rejects an email that differs only by casing from an existing user's", async () => {
    await expect(
      insertUser({ name: "Duplicate", email: TEST_USER_A.email.toUpperCase() }),
    ).rejects.toThrow("already exists");
  });
});

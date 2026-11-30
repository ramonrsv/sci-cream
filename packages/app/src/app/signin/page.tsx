import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInForm } from "@/app/_components/signin-form";

/** Route metadata, kept out of search: there's nothing to rank. */
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

/** Sign-in route: the form, under the `Suspense` boundary its search params need to prerender. */
export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}

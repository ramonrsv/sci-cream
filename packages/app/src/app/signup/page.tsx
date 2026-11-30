import type { Metadata } from "next";

import { SignUpForm } from "@/app/_components/signup-form";

/** Route metadata, kept out of search: there's nothing to rank. */
export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

/** Sign-up route: the form. */
export default function SignUpPage() {
  return <SignUpForm />;
}

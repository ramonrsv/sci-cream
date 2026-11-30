import type { Metadata } from "next";

/** The sign-in page's metadata, which its client-only page can't export. Nothing to rank. */
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

/** Renders the page as is; the layout exists for its metadata. */
export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}

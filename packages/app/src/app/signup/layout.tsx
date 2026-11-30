import type { Metadata } from "next";

/** The sign-up page's metadata, which its client-only page can't export. Nothing to rank. */
export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

/** Renders the page as is; the layout exists for its metadata. */
export default function SignUpLayout({ children }: { children: React.ReactNode }) {
  return children;
}

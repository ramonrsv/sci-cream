import "./globals.css";

import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";

import { Navbar } from "@/app/navbar";
import { SessionResourcesProvider } from "@/app/_providers/session-resources-provider";
import { GroupByProvider } from "@/app/_providers/group-by-provider";
import { RetainedStateProvider } from "@/app/_providers/retained-state-provider";
import { WebVitals } from "@/app/_elements/web-vitals";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

/** Next.js metadata for the application. No canonical URL, which every page would inherit. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
};

/** Root layout: sets up fonts, session, theme, navbar, and observability providers */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
        <SessionProvider>
          <SessionResourcesProvider>
            <ThemeProvider attribute="class">
              <GroupByProvider>
                <RetainedStateProvider>
                  <Navbar>{children}</Navbar>
                </RetainedStateProvider>
              </GroupByProvider>
            </ThemeProvider>
          </SessionResourcesProvider>
        </SessionProvider>
        <WebVitals />
        {process.env.VERCEL && <Analytics />}
        {process.env.VERCEL && <SpeedInsights />}
      </body>
    </html>
  );
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { OG_IMAGE, SITE_NAME } from "@/lib/site";

/** The image's alt text, as `pageMetadata` also gives it. */
export const alt = OG_IMAGE.alt;

/** The image's size, as `pageMetadata` also gives it. */
export const size = { width: OG_IMAGE.width, height: OG_IMAGE.height };

/** The image's format. */
export const contentType = "image/png";

/** The app's light theme, from `globals.css`: a card can't follow the viewer's dark mode. */
const COLORS = {
  page: "rgb(246, 245, 243)",
  text: "rgb(33, 32, 28)",
  textSecondary: "rgb(118, 116, 115)",
};

/**
 * The link-preview card: the logo and name over the home page's headline. Centered, as some apps
 * crop the card toward a square.
 */
export default async function OpenGraphImage() {
  // Read when drawn, not on import: every page imports this file for its metadata, and a page
  // rendered per request runs in a function that lacks the `node_modules/geist` path.
  const fontDir = join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans");
  const [semiBold, regular, logo] = await Promise.all([
    readFile(join(fontDir, "Geist-SemiBold.ttf")),
    readFile(join(fontDir, "Geist-Regular.ttf")),
    readFile(join(process.cwd(), "public/logo.svg"), "base64"),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 40,
        padding: 80,
        background: COLORS.page,
        color: COLORS.text,
        fontFamily: "Geist",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <img src={`data:image/svg+xml;base64,${logo}`} width={96} height={96} alt="" />
        <span style={{ fontSize: 56, fontWeight: 600, letterSpacing: "-0.02em" }}>{SITE_NAME}</span>
      </div>
      <div
        style={{
          maxWidth: 960,
          fontSize: 72,
          fontWeight: 600,
          lineHeight: 1.1,
          letterSpacing: "-0.03em",
          textAlign: "center",
        }}
      >
        The ice cream calculator that shows you the science
      </div>
      <div style={{ fontSize: 32, color: COLORS.textSecondary }}>
        Free to use, no account needed, and open source.
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Geist", data: semiBold, weight: 600 },
        { name: "Geist", data: regular, weight: 400 },
      ],
    },
  );
}

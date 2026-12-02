import Image from "next/image";
import Link from "next/link";

import { Logo } from "@/app/_elements/logo";
import { REPO_URL, type PackageRelease } from "@/lib/home";
import { NAV_ITEMS } from "@/lib/nav";

/** Where Sci-Cream takes support, as the welcome post links them. */
const PATREON_URL = "https://patreon.com/sci_cream";
const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/sci.cream";

/** Where to write to Sci-Cream. */
const CONTACT_EMAIL = "info@sci-cream.ca";

/** Where bugs and feature requests go: a new issue on the repository. */
const NEW_ISSUE_URL = `${REPO_URL}/issues/new`;

/** The license both packages are released under. */
const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

/** Attributes of a link that leaves the app, which opens in a new tab. */
const EXTERNAL = { target: "_blank", rel: "noopener noreferrer" } as const;

interface ColumnProps {
  /** The heading's id, which labels the column. */
  id: string;
  title: string;
  children: React.ReactNode;
}

/** A column of the footer, under a small heading. */
function FooterColumn({ id, title, children }: ColumnProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col items-start gap-3">
      <h2 id={id} className="text-txt-prim text-sm font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A link in a footer column, to a page outside the app. */
function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} {...EXTERNAL} className="home-footer-link inline-flex items-center gap-2">
      {children}
    </a>
  );
}

interface ReleaseProps {
  release: PackageRelease;
  /** The version's half of the badge: shields' blue, or crates.io's orange for the crate. */
  versionClass: "release-badge-version" | "release-badge-crates";
}

/** One release: a badge naming the package and version, linked to its page, then its date. */
function ReleaseEntry({ release, versionClass }: ReleaseProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-2">
      {/* Named in full: the badge's halves are adjacent spans, which would run together */}
      <a
        href={release.url}
        {...EXTERNAL}
        aria-label={`${release.name} v${release.version}`}
        className="release-badge"
      >
        <span className="release-badge-name px-1.25">{release.name}</span>
        <span className={`${versionClass} px-1.25`}>v{release.version}</span>
      </a>
      <time dateTime={release.date}>{release.date}</time>
    </li>
  );
}

/** A service that takes support: its icon, then its name, linked. */
function SupportEntry({ href, icon, name }: { href: string; icon: string; name: string }) {
  return (
    <li>
      <FooterLink href={href}>
        {/* Decorative: the link's text names the service */}
        <Image src={icon} alt="" width={16} height={16} className="shrink-0" />
        {name}
      </FooterLink>
    </li>
  );
}

/**
 * The home page's footer: what Sci-Cream is, then how to support it, how to reach it, and the
 * open-source project behind it. Full width, below the page's centred column.
 */
export function HomeFooter({ releases }: { releases: Record<"app" | "crate", PackageRelease> }) {
  return (
    <footer className="border-brd text-txt-sec border-t text-sm">
      <div className="page-gutters mx-auto grid max-w-6xl gap-10 py-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] lg:gap-8">
        <div className="flex max-w-xs flex-col gap-3">
          <div className="text-txt-prim flex items-center gap-2">
            <Logo size={28} title={undefined} />
            <span className="text-lg font-semibold tracking-tight">Sci-Cream</span>
          </div>
          <p>
            A free system for ice cream recipes, with a science reference and an open-source
            library.
          </p>
          <p className="text-xs">
            © 2025 Ramon Sibello, under the{" "}
            <a href={LICENSE_URL} {...EXTERNAL} className="home-inline-link">
              MIT License
            </a>
            .
          </p>
        </div>

        <FooterColumn id="home-support" title="Support">
          <p>Help keep Sci-Cream ad-free.</p>
          <ul className="flex flex-col gap-2">
            <SupportEntry href={PATREON_URL} icon="/icons/patreon.svg" name="Patreon" />
            <SupportEntry
              href={BUY_ME_A_COFFEE_URL}
              icon="/icons/buymeacoffee.svg"
              name="Buy Me a Coffee"
            />
          </ul>
        </FooterColumn>

        <FooterColumn id="home-contact" title="Contact">
          <ul className="flex flex-col gap-2">
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className="home-footer-link">
                {CONTACT_EMAIL}
              </a>
            </li>
            <li>
              <FooterLink href={NEW_ISSUE_URL}>Report a bug or request a feature</FooterLink>
            </li>
          </ul>
          <p>Comment on any post or docs page.</p>
        </FooterColumn>

        <FooterColumn id="home-open-source" title="Open source">
          <ul className="flex flex-col gap-2">
            <li>
              <FooterLink href={REPO_URL}>Source code on GitHub</FooterLink>
            </li>
            <li>
              <Link
                href={NAV_ITEMS.api.href}
                className="home-footer-link inline-flex items-center gap-2"
              >
                API documentation
              </Link>
            </li>
          </ul>
          <ul aria-label="Latest releases" className="flex flex-col gap-1.5">
            <ReleaseEntry release={releases.crate} versionClass="release-badge-crates" />
            {/* <ReleaseEntry release={releases.app} versionClass="release-badge-version" /> */}
          </ul>
        </FooterColumn>
      </div>
    </footer>
  );
}

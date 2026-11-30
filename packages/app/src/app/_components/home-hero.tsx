import Link from "next/link";

import { HomeFigure } from "@/app/_components/home-figure";
import { Logo } from "@/app/_elements/logo";
import { docsHref } from "@/lib/docs";
import { NAV_ITEMS } from "@/lib/nav";

/** Where the hero's secondary action leads: the first steps in the app. */
const GET_STARTED_HREF = docsHref("getting-started");

/** The home page's opening: what Sci-Cream is, the way in, and a figure from the calculator. */
export function HomeHero() {
  return (
    <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-14">
      <div className="flex flex-col items-start gap-6">
        <div className="flex items-center gap-3">
          <Logo size={40} title={undefined} />
          <span className="text-2xl font-semibold tracking-tight">Sci-Cream</span>
        </div>
        <h1 className="max-w-[16ch] text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
          The ice cream calculator that shows you the science
        </h1>
        <p className="text-txt-sec max-w-[60ch] text-lg">
          Sci-Cream is a free system for ice cream recipes, with a science reference and an
          open-source library. Develop a recipe and auto-balance it, compare it with others, and
          save versions as you refine it.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={NAV_ITEMS.calculator.href} className="btn-primary px-4 py-2.5 text-base">
            Open the calculator
          </Link>
          <Link
            href={GET_STARTED_HREF}
            className="action-button border-brd border px-4 py-2.5 text-base"
          >
            Get started
          </Link>
        </div>
        <p className="text-txt-sec text-sm">Free to use, no account needed, and open source.</p>
      </div>
      <HomeFigure />
    </section>
  );
}

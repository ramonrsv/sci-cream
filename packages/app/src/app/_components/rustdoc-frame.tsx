"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import {
  RUSTDOC_DOCS_PAGE,
  RUSTDOC_ROUTE,
  referenceUrlOf,
  rustdocFileOf,
  rustdocRouteOf,
} from "@/lib/rustdoc";
import { SITE_NAME } from "@/lib/site";
import { verifyDefined } from "@/lib/util";

/** Each page the frame has loaded and is following, so a page is followed once. */
const followed = new WeakSet<Document>();

/**
 * The page and section the app is loading each frame with, until it loads: its location, until
 * then, is the page it's leaving.
 */
const loading = new WeakMap<HTMLIFrameElement, string>();

/**
 * Show the frame's page in the address bar and the tab's title, so a reload or a copied link lands
 * on it. Replaced, not pushed: the window made the page's history entry, before moving the frame.
 */
function showFramePage(frame: HTMLIFrameElement) {
  // A page the address bar has moved on from, which the frame is leaving
  if (loading.has(frame)) return;
  const page = frame.contentWindow;
  const route = page && rustdocRouteOf(page.location);
  if (!route) return;
  const { pathname, hash } = window.location;
  if (route !== pathname + hash) window.history.replaceState(null, "", route);
  document.title = `${page.document.title} | ${SITE_NAME}`;
}

/**
 * Move the frame to the address bar's page and section, replacing its page, as the window made the
 * history entry: within the page shown, for a section of it, or else by loading the page.
 */
function followAddressBar(frame: HTMLIFrameElement) {
  const page = frame.contentWindow;
  const { pathname, hash } = window.location;
  // Leaving the docs, whose route removes the frame, or before its first page, whose load follows
  if (!page || !pathname.startsWith(RUSTDOC_ROUTE) || rustdocRouteOf(page.location) === undefined) {
    return;
  }
  const file = rustdocFileOf(pathname);
  const target = `${file}${hash}`;
  const loadingTarget = loading.get(frame);
  if (loadingTarget === target) return;
  const loadingFile = loadingTarget?.split("#")[0];
  // Loading another page, which a move within the page shown wouldn't stop
  const stops = loadingFile !== undefined && loadingFile !== page.location.pathname;
  if (stops) {
    page.stop();
    loading.delete(frame);
  }
  if (page.location.pathname !== file) {
    loading.set(frame, target);
    page.location.replace(target);
  } else if (stops || page.location.hash !== hash) {
    // An empty section, `#`, is the page's top; moved to again after a stopped load, after which
    // WebKit shows the page's top
    page.location.replace(`${file}${hash || "#"}`);
  }
}

/**
 * Take a link in the frame to another of the docs' pages or sections: the window makes its history
 * entry, and the frame follows by replacing its page, keeping none of its own. Engines differ on a
 * frame's entries, on whether the window's address reaches them or a replace rewrites earlier ones,
 * and they'd outlive the frame, removed as its route is left, as Back steps that do nothing. A link
 * to another of the app's pages, as to the Reference, goes by the app's router, `navigate`.
 */
function followLink(
  event: MouseEvent,
  frame: HTMLIFrameElement,
  view: Window & typeof globalThis,
  navigate: (url: string) => void,
) {
  // A link rustdoc took over, as its settings and help, or one opened elsewhere, as in a new tab
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof view.Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof view.HTMLAnchorElement)) return;
  const url = new URL(link.href);
  // Another site's, which the page's head script opens in a new tab
  if (url.origin !== window.location.origin) return;

  event.preventDefault();
  const route = rustdocRouteOf(url);
  if (route === undefined) {
    // The app's, which the head script would load the window with anew
    navigate(`${url.pathname}${url.search}${url.hash}`);
    return;
  }
  const { pathname, hash } = window.location;
  if (route === pathname + hash) {
    // The section shown, which the link scrolls back to
    view.location.replace(url.href);
  } else {
    window.history.pushState(null, "", route);
    followAddressBar(frame);
  }
}

/**
 * Follow the page the frame has just loaded: its moves within it, and its links, with those to
 * the app's pages going by its router, `navigate`.
 */
function followFramePage(frame: HTMLIFrameElement, navigate: (url: string) => void) {
  const page = frame.contentDocument;
  if (!page || followed.has(page)) return;
  followed.add(page);
  showFramePage(frame);
  // The frame's own globals, as its page's elements are instances of its classes, not the app's
  const view = page.defaultView as (Window & typeof globalThis) | null;
  verifyDefined(view, "A loaded page has its window");
  view.addEventListener("hashchange", () => showFramePage(frame));
  // Rustdoc's search, as it opens, pushes an entry, which would be the frame's
  view.history.pushState = view.history.replaceState.bind(view.history);
  // After rustdoc's own handlers, so a link one of them took over is left to it
  view.addEventListener("click", (event) => followLink(event, frame, view, navigate));
  // Its doc comments' links to sections of the `docs` page, to their Reference chapters, as
  // hovering one shows; rustdoc's own, in its sidebar, and the `docs` page's to its sections stay
  if (view.location.pathname !== RUSTDOC_DOCS_PAGE) {
    for (const link of page.querySelectorAll<HTMLAnchorElement>("#main-content a[href]")) {
      const url = referenceUrlOf(new URL(link.href));
      if (url !== undefined) link.href = url;
    }
  }
}

/**
 * The API docs' page the address bar names, a file rustdoc wrote, in a frame filling the content
 * pane. The page runs on rustdoc's own scripts, its sidebar and search included; its head script,
 * from the crate's `docs/site/in-header.html`, sends links out of the frame and sets its theme from
 * the app's. Its links to sections of rustdoc's `docs` page go to the Reference's chapters instead,
 * and those to the app's pages by the app's router, keeping the app loaded.
 *
 * The docs' history is the window's: a link in the frame makes an entry of the window's, and the
 * frame follows the address bar, so Back steps through the docs' pages and sections alike in every
 * engine. A page Back returns to loads anew, at its top, or at the address bar's section.
 *
 * The page is the address bar's, not the route's: pushing and replacing the address bar outside
 * Next's router leaves Next's state with the page the route rendered, so Next can restore the route
 * on Back, or keep it on a link, for a page the frame has since left.
 */
export function RustdocFrame() {
  const pathname = usePathname();
  const router = useRouter();
  // For the frame's links to the app's pages, from the listeners the effect below adds
  const navigate = useEffectEvent((url: string) => router.push(url));
  const frameRef = useRef<HTMLIFrameElement>(null);
  // The page it starts on, without the address bar's section, as a URL's hash never reaches the
  // server; its load moves it there
  const [src] = useState(() => rustdocFileOf(pathname));

  useEffect(() => {
    const frame = frameRef.current;
    verifyDefined(frame, "The frame mounts before its effect runs");
    loading.set(frame, src);

    const onLoad = () => {
      const page = frame.contentWindow;
      // Not yet the page, but the blank one a frame starts on
      if (!page || rustdocRouteOf(page.location) === undefined) return;
      // Where the app sent it, the address bar maybe having moved on since; else moved by itself,
      // as by a link clicked before the app followed its page, which the address bar then follows
      if (loading.delete(frame)) followAddressBar(frame);
      if (!loading.has(frame)) followFramePage(frame, (url) => navigate(url));
    };

    // The server's HTML starts the frame loading, which can finish before this runs
    if (frame.contentDocument?.readyState === "complete") onLoad();
    frame.addEventListener("load", onLoad);
    return () => frame.removeEventListener("load", onLoad);
  }, [src]);

  // The address bar moving to another page, by a link, the frame's own included, or Back
  useEffect(() => {
    const frame = frameRef.current;
    verifyDefined(frame, "The frame mounts before its effect runs");
    followAddressBar(frame);
  }, [pathname]);

  // Back or Forward, at once, as the frame may be loading the page the address bar left, and
  // between sections of one page, which leave the path, and so the effect above, as they were
  useEffect(() => {
    const frame = frameRef.current;
    verifyDefined(frame, "The frame mounts before its effect runs");
    const onPopState = () => followAddressBar(frame);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return (
    <iframe ref={frameRef} src={src} title="API documentation" className="block h-full w-full" />
  );
}

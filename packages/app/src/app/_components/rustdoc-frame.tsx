"use client";

import { useEffect, useRef } from "react";

import { rustdocRouteOf } from "@/lib/rustdoc";
import { SITE_NAME } from "@/lib/site";
import { verifyDefined } from "@/lib/util";

/** Each page the frame has loaded and is following, so a page is followed once. */
const followed = new WeakSet<Document>();

/**
 * Show the frame's page in the address bar and the tab's title, so a reload or a copied link lands
 * on it. Replaced, not pushed: a navigation in the frame adds a history entry of its own, which
 * Back steps through, and the page it lands on is shown in turn.
 */
function showFramePage(frame: HTMLIFrameElement) {
  const page = frame.contentWindow;
  const route = page && rustdocRouteOf(page.location);
  if (!route) return;
  const { pathname, hash } = window.location;
  if (route !== pathname + hash) window.history.replaceState(null, "", route);
  document.title = `${page.document.title} | ${SITE_NAME}`;
}

/** Follow the page the frame has just loaded, through its in-page navigations too. */
function followFramePage(frame: HTMLIFrameElement) {
  const page = frame.contentDocument;
  if (!page || followed.has(page)) return;
  followed.add(page);
  showFramePage(frame);
  page.defaultView?.addEventListener("hashchange", () => showFramePage(frame));
}

/**
 * The API docs' page at `src`, a file rustdoc wrote, in a frame filling the content pane. The page
 * runs on rustdoc's own scripts, its sidebar and search included; its head script, from the crate's
 * `docs/site/in-header.html`, sends links out of the frame and sets its theme from the app's.
 */
export function RustdocFrame({ src }: { src: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    verifyDefined(frame, "The frame mounts before its effect runs");
    // The route's section: a URL's hash never reaches the server, so `src` lacks it
    let hash = window.location.hash;

    const onLoad = () => {
      const page = frame.contentWindow;
      // Not yet the page, but the blank one a frame starts on
      if (!page || rustdocRouteOf(page.location) === undefined) return;
      // Replaced, as the section belongs to the page's own history entry
      if (hash && page.location.pathname === src) page.location.replace(`${src}${hash}`);
      hash = "";
      followFramePage(frame);
    };

    // The server's HTML starts the frame loading, which can finish before this runs
    if (frame.contentDocument?.readyState === "complete") onLoad();
    frame.addEventListener("load", onLoad);
    return () => frame.removeEventListener("load", onLoad);
  }, [src]);

  return (
    <iframe ref={frameRef} src={src} title="API documentation" className="block h-full w-full" />
  );
}

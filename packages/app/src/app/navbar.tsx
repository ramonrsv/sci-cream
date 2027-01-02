"use client";

import { createContext, useContext, useState, useEffect, useRef } from "react";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { useCanHover } from "@/lib/hooks/use-can-hover";
import { closeHistoryLayer } from "@/lib/hooks/use-history-layer";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, Menu } from "lucide-react";

import {
  HEADER_ICON_SIZE,
  NAVBAR_ICON_SIZE,
  DEFAULT_SIDEBAR_PINNED,
  SIDEBAR_W_REST,
  SIDEBAR_W_SPACER_REST,
  HEADER_W_REST,
  SIDEBAR_W_PINNED,
  SIDEBAR_W_PEEK,
  SIDEBAR_W_SPACER_PINNED,
  HEADER_W_PINNED,
  HEADER_W_PEEK,
  HEADER_H,
} from "@/lib/styles/sizes";
import { Logo } from "@/app/_elements/logo";
import { APP_CONTENT_ID } from "@/lib/app-shell";
import { DisplaySettings } from "@/app/_elements/display-settings";
import { AccountMenu } from "@/app/_elements/account-menu";
import { NotificationBell } from "@/app/_elements/notification-bell";
import { LayoutEditControls } from "@/app/_elements/layout-edit-controls";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { ADMIN_NAV_ITEM, NAV_ITEMS, NAV_ITEM_LIST, isNavActive } from "@/lib/nav";
import { RUSTDOC_ROUTE } from "@/lib/rustdoc";

/** Sidebar pinned/peek state, mount status, and viewport class, for descendants */
const NavbarContext = createContext<{
  pinned: boolean;
  setPinned: React.Dispatch<React.SetStateAction<boolean>>;
  mounted: boolean;
  /** Transient drawer-open state: hover-peek on mouse, tap-peek on touch. Not persisted. */
  peek: boolean;
  openPeek: () => void;
  closePeek: () => void;
  /** Viewport narrower than `md`; drives width-sensitive layout, not peek interaction. */
  isNarrow: boolean;
  /** Primary pointer can hover (mouse/trackpad); drives hover-vs-tap peek interaction. */
  canHover: boolean;
  /**
   * Whether the calculator's panels can be moved and resized; off until Edit layout is pressed,
   * and always off while in a narrow viewport, as the panels are in tabs there, e.g. on mobile.
   */
  editingLayout: boolean;
  setEditingLayout: (editing: boolean) => void;
}>({
  pinned: false,
  setPinned: () => {},
  mounted: false,
  peek: false,
  openPeek: () => {},
  closePeek: () => {},
  isNarrow: true,
  canHover: false,
  editingLayout: false,
  setEditingLayout: () => {},
});

/** Hook to access the `NavbarContext` value from any descendant component */
export function useNavbarContext() {
  return useContext(NavbarContext);
}

/** Routes rendered without the header/sidebar shell (embeddable views inside third-party frames) */
const CHROMELESS_ROUTES = ["/share/embed"];

/** Root layout shell with the `NavbarContext`, top header, collapsible sidebar, and main area */
export function Navbar({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const [pinned, setPinned] = usePersistedState<boolean>(
    STORAGE_KEYS.sidebarPinned,
    DEFAULT_SIDEBAR_PINNED,
  );

  const [mounted, setMounted] = useState(false);
  const [peek, setPeek] = useState(false);
  const [editingLayout, setEditingLayout] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const isNarrow = useIsNarrow();
  const canHover = useCanHover();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openPeek = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setPeek(true);
  };

  // Deferred so re-entry cancels the close when the cursor crosses between header and sidebar.
  const closePeek = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPeek(false), 80);
  };

  useEffect(() => {
    // The shell needs client-only state, so it replaces its placeholders only after hydration.
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  // Touch devices: a pointer down outside the sidebar or header dismisses the peeked drawer.
  useEffect(() => {
    if (!peek || canHover) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      const insideNav = target?.closest("#sidebar") ?? target?.closest("#header");
      if (insideNav) return;
      setPeek(false);
    };

    // A tap in a frame, such as the API docs', reaches only the frame; this window sees focus leave
    const onBlur = () => {
      if (document.activeElement instanceof HTMLIFrameElement) setPeek(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("blur", onBlur);
    };
  }, [peek, canHover]);

  // Esc ends layout editing, unless something else open, such as a menu, has already taken it.
  useEffect(() => {
    if (!editingLayout) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setEditingLayout(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [editingLayout]);

  // Touch devices: navigating dismisses the peek drawer so it doesn't linger over the new page.
  // Leaving a page ends layout editing, so the calculator is never found unlocked on return.
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (!canHover) setPeek(false);
    setEditingLayout(false);
  }

  if (CHROMELESS_ROUTES.some((route) => pathname.startsWith(route))) {
    return <>{children}</>;
  }
  const framed = pathname.startsWith(RUSTDOC_ROUTE);

  return (
    <NavbarContext
      value={{
        pinned,
        setPinned,
        mounted,
        peek,
        openPeek,
        closePeek,
        isNarrow,
        canHover,
        editingLayout: editingLayout && !isNarrow,
        setEditingLayout,
      }}
    >
      {/* `dvh` as `vh` ignores a phone's address bar, so the window would scroll by its height */}
      <div className="flex h-dvh flex-col">
        <Header />
        {/* `relative` anchors the sidebar drawer, which overlays the content when peeking. */}
        <div className="relative flex min-h-0 flex-1">
          <Sidebar />
          {/* `scrollbar-gutter:stable` keeps content width fixed when the scrollbar toggles,
              so `react-grid-layout` on the calculator page can't flip breakpoints at viewport
              widths where the container straddles one (e.g. Pixel 5 landscape at 802px). The API
              docs scroll within their frame, which fills the pane, so there it keeps no gutter. */}
          <div
            id={APP_CONTENT_ID}
            className={`flex-1 ${framed ? "overflow-hidden" : "scrollbar-gutter-stable overflow-auto"}`}
          >
            {children}
          </div>
        </div>
      </div>
    </NavbarContext>
  );
}

/** The pages the header can title: the sidebar's, and the admin console. */
const TITLED_ITEMS = [...NAV_ITEM_LIST, ADMIN_NAV_ITEM];

/** Logo, peek and pin buttons, page title, layout buttons, display settings and account menu */
export function Header() {
  const pathname = usePathname();
  const {
    pinned,
    setPinned,
    mounted,
    peek,
    openPeek,
    closePeek,
    isNarrow,
    canHover,
    editingLayout,
    setEditingLayout,
  } = useContext(NavbarContext);

  const pageTitle = TITLED_ITEMS.find((item) => isNavActive(pathname, item))?.label || "Sci-Cream";
  const iconSize = HEADER_ICON_SIZE;
  const logoSize = iconSize + 2;

  if (!mounted) return <header id="header" className={`navbar ${HEADER_H} shrink-0`} />;

  const onCalculator = pathname === "/calculator";

  const spacerWidth = pinned ? HEADER_W_PINNED : HEADER_W_REST;
  const headerWidth = peek ? HEADER_W_PEEK : pinned ? HEADER_W_PINNED : HEADER_W_REST;
  const hoverProps = canHover ? { onMouseEnter: openPeek, onMouseLeave: closePeek } : undefined;

  return (
    <header id="header" className={`navbar flex ${HEADER_H} shrink-0 items-center justify-between`}>
      {/* Logo and header controls: reserves spacer width in flow, overlays title when peeking */}
      <div
        className={`navbar-trans-width relative ${HEADER_H} shrink-0 ${spacerWidth}`}
        {...hoverProps}
      >
        {/* Clipper: animates the revealed width and overlays the title when peeking. */}
        <div
          className={`navbar navbar-trans-width absolute inset-y-0 left-0 z-40 overflow-hidden ${headerWidth}`}
        >
          {/* Fixed width keeps the controls positioned; the clipper above reveals them. */}
          <div className={`flex h-full items-center ${HEADER_W_PEEK}`}>
            {canHover ? (
              <Link href={NAV_ITEMS.home.href} className="mr-auto ml-4 flex md:ml-6">
                <Logo size={logoSize} />
              </Link>
            ) : (
              <button
                title={peek ? "Un-peek sidebar" : "Peek sidebar"}
                id="peek-sidebar-button"
                className="header-button mr-auto ml-2 md:ml-4"
                onClick={() => (peek ? closePeek() : openPeek())}
              >
                <Menu size={iconSize} />
              </button>
            )}
            <button
              title={pinned ? "Unpin sidebar" : "Pin sidebar"}
              id="pin-sidebar-button"
              className={`header-button mr-2 md:mr-4`}
              onClick={() => {
                setPinned(!pinned);
                if (!canHover && peek) closePeek();
              }}
            >
              {pinned ? <PanelLeftClose size={iconSize} /> : <PanelLeftOpen size={iconSize} />}
            </button>
          </div>
        </div>
      </div>
      {/* Page title, then the layout buttons, bell, display settings and account menu */}
      <div className="navbar flex w-full items-center justify-between">
        <h1 className={`${isNarrow && !pinned && !peek ? "" : "m-4"} text-lg font-bold`}>
          {pageTitle}
        </h1>
        <div className="flex items-center gap-1">
          {onCalculator && !isNarrow && (
            <LayoutEditControls editing={editingLayout} onEditingChange={setEditingLayout} />
          )}
          <NotificationBell />
          <DisplaySettings />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

/** Collapsible sidebar with nav links, rendered as a drawer that overlays content when peeking */
export function Sidebar() {
  const pathname = usePathname();
  const { pinned, mounted, peek, openPeek, closePeek, isNarrow, canHover } =
    useContext(NavbarContext);

  const iconSize = NAVBAR_ICON_SIZE;

  const spacerWidth = pinned ? SIDEBAR_W_SPACER_PINNED : SIDEBAR_W_SPACER_REST;
  const sidebarWidth = peek ? SIDEBAR_W_PEEK : pinned ? SIDEBAR_W_PINNED : SIDEBAR_W_REST;
  const overlaying = peek && (!pinned || isNarrow);

  if (!mounted) return <div className={`navbar-trans-width shrink-0 ${spacerWidth}`} />;

  const hoverProps = canHover ? { onMouseEnter: openPeek, onMouseLeave: closePeek } : undefined;

  return (
    <>
      {/* In-flow spacer: small left gutter on mobile at rest, else matches un-peeked sidebar */}
      <div className={`navbar-trans-width shrink-0 ${spacerWidth}`} aria-hidden />
      <aside
        id="sidebar"
        className={`navbar navbar-trans-width absolute inset-y-0 left-0 z-30 flex flex-col overflow-hidden ${sidebarWidth} ${overlaying ? "sidebar-drawer-peek" : ""}`}
        {...hoverProps}
      >
        {/* Nav links */}
        <nav aria-label="Main" className="mt-1 flex flex-1 flex-col gap-1 px-2">
          {NAV_ITEM_LIST.map((item) => {
            const { href, label, icon: Icon } = item;
            const active = isNavActive(pathname, item);
            return (
              <Link
                key={href}
                href={href}
                // An open entry shares its list's URL: navigating there would wipe its layer state
                // but leave its history entry, a dead Back, so close it by going back instead.
                onClick={(e) => {
                  if (href !== pathname || !closeHistoryLayer()) return;
                  e.preventDefault();
                  // The drawer closes itself only when the path changes, and here it doesn't
                  if (!canHover) closePeek();
                }}
                title={pinned ? undefined : label}
                className={`sidebar-item ${active ? "sidebar-item-active" : ""} mx-0.5 gap-2 px-2 md:mx-2.25`}
              >
                <Icon size={iconSize} className="shrink-0" />
                {<span className="overflow-hidden">{label}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

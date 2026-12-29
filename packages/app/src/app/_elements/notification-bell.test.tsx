import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import { NotificationType, type NotificationJson } from "@/lib/notifications/notifications";
import { DataError } from "@/lib/result";

// ---------------------------------------------------------------------------
// Test helpers, mocks, and setup
// ---------------------------------------------------------------------------

const mockUseSession = vi.fn<() => unknown>();
const mockPush = vi.fn<(href: string) => void>();

vi.mock("next-auth/react", () => ({ useSession: () => mockUseSession() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: mockPush }),
}));

// The bell checks nothing until the user's ingredients have loaded.
vi.mock("@/lib/resources/session", () => ({
  useSessionResources: () => ({ userIngredientSpecsLoaded: true }),
}));

vi.mock("@/lib/data/notifications", () => ({
  fetchNotifications: vi.fn(),
  fetchUnreadNotificationCount: vi.fn(),
  markNotificationsRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

const {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationsRead,
  markAllNotificationsRead,
} = await import("@/lib/data/notifications");
const { NotificationBell } = await import("./notification-bell");

const NOW = new Date().toISOString();
const LAST_WEEK = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

const REPLY: NotificationJson = {
  type: NotificationType.Comment,
  id: 11,
  kind: CommentNotificationKind.Reply,
  actorDisplayName: "Ana",
  excerpt: "Try less dextrose",
  href: "/blog/welcome#comment-11",
  read: false,
  createdAt: NOW,
};

const REPORT: NotificationJson = {
  type: NotificationType.Comment,
  id: 12,
  kind: CommentNotificationKind.Report,
  actorDisplayName: "Ben",
  excerpt: "Spam here",
  href: "/admin/reports",
  read: true,
  createdAt: NOW,
};

const ANNOUNCEMENT: NotificationJson = {
  type: NotificationType.Announcement,
  id: 3,
  audience: AnnouncementAudience.Everyone,
  title: "Version 2 is out",
  body: "Faster sorbets",
  read: false,
  createdAt: LAST_WEEK,
};

/** Has `useSession` report a signed-in user, or no one */
function setSignedIn(signedIn: boolean) {
  mockUseSession.mockReturnValue(
    signedIn
      ? { data: { user: { name: "Ada" }, expires: "" }, status: "authenticated" }
      : { data: null, status: "unauthenticated" },
  );
}

/** Opens the drawer from the bell and returns it once its list has loaded */
async function openDrawer() {
  await userEvent.click(screen.getByRole("button", { name: /^Notifications/ }));
  const drawer = await screen.findByRole("dialog", { name: "Notifications" });
  await within(drawer).findByRole("button", { name: /Ana/ });
  return drawer;
}

beforeEach(() => {
  setSignedIn(true);
  vi.mocked(fetchUnreadNotificationCount).mockResolvedValue({ ok: true, value: 2 });
  vi.mocked(fetchNotifications).mockResolvedValue({
    ok: true,
    value: [REPLY, REPORT, ANNOUNCEMENT],
  });
  vi.mocked(markNotificationsRead).mockResolvedValue({ ok: true, value: null });
  vi.mocked(markAllNotificationsRead).mockResolvedValue({ ok: true, value: null });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("NotificationBell", () => {
  it("is not shown, and checks nothing, when signed out", () => {
    setSignedIn(false);
    render(<NotificationBell />);
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
    expect(fetchUnreadNotificationCount).not.toHaveBeenCalled();
  });

  it("shows the unread count on its badge and in its name", async () => {
    render(<NotificationBell />);
    expect(await screen.findByTestId("notifications-badge")).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "Notifications, 2 unread" })).toBeInTheDocument();
  });

  it("shows no badge with nothing unread, and caps a large count", async () => {
    vi.mocked(fetchUnreadNotificationCount).mockResolvedValue({ ok: true, value: 0 });
    const { unmount } = render(<NotificationBell />);
    await screen.findByRole("button", { name: "Notifications" });
    expect(screen.queryByTestId("notifications-badge")).not.toBeInTheDocument();
    unmount();

    vi.mocked(fetchUnreadNotificationCount).mockResolvedValue({ ok: true, value: 42 });
    render(<NotificationBell />);
    expect(await screen.findByTestId("notifications-badge")).toHaveTextContent("9+");
  });

  it("lists today's entries apart from earlier ones", async () => {
    render(<NotificationBell />);
    const drawer = await openDrawer();

    const today = within(drawer).getByRole("region", { name: "Today" });
    const earlier = within(drawer).getByRole("region", { name: "Earlier" });
    expect(within(today).getByText("replied to your comment")).toBeInTheDocument();
    expect(within(today).getByText("reported a comment")).toBeInTheDocument();
    expect(within(earlier).getByText("Version 2 is out")).toBeInTheDocument();
    expect(within(earlier).getByText("Faster sorbets")).toBeInTheDocument();
  });

  it("shows only unread entries under Unread", async () => {
    render(<NotificationBell />);
    const drawer = await openDrawer();
    await userEvent.click(within(drawer).getByRole("radio", { name: "Unread" }));

    expect(within(drawer).getByText("replied to your comment")).toBeInTheDocument();
    expect(within(drawer).getByText("Version 2 is out")).toBeInTheDocument();
    expect(within(drawer).queryByText("reported a comment")).not.toBeInTheDocument();
  });

  it("marks an entry read and goes to its link when opened", async () => {
    render(<NotificationBell />);
    const drawer = await openDrawer();
    await userEvent.click(within(drawer).getByRole("button", { name: /Ana/ }));

    expect(markNotificationsRead).toHaveBeenCalledWith([
      { type: NotificationType.Comment, id: 11 },
    ]);
    expect(mockPush).toHaveBeenCalledWith("/blog/welcome#comment-11");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("notifications-badge")).toHaveTextContent("1");
  });

  it("marks nothing for a read entry, and stays open for one with no link", async () => {
    render(<NotificationBell />);
    const drawer = await openDrawer();

    await userEvent.click(within(drawer).getByRole("button", { name: /Ben/ }));
    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith("/admin/reports");

    const reopened = await openDrawer();
    await userEvent.click(within(reopened).getByRole("button", { name: /Version 2/ }));
    expect(markNotificationsRead).toHaveBeenCalledWith([
      { type: NotificationType.Announcement, id: 3 },
    ]);
    expect(screen.getByRole("dialog", { name: "Notifications" })).toBeInTheDocument();
  });

  it("marks all read, then has nothing left under Unread", async () => {
    render(<NotificationBell />);
    const drawer = await openDrawer();
    await userEvent.click(within(drawer).getByRole("button", { name: "Mark all read" }));

    expect(markAllNotificationsRead).toHaveBeenCalledOnce();
    expect(within(drawer).getByRole("button", { name: "Mark all read" })).toBeDisabled();

    await userEvent.click(within(drawer).getByRole("radio", { name: "Unread" }));
    expect(within(drawer).getByText("You're all caught up.")).toBeInTheDocument();
    expect(screen.queryByTestId("notifications-badge")).not.toBeInTheDocument();
  });

  it("says so when the list cannot be fetched", async () => {
    vi.mocked(fetchNotifications).mockResolvedValue({
      ok: false,
      error: DataError.Unauthenticated,
    });
    render(<NotificationBell />);
    await userEvent.click(screen.getByRole("button", { name: /^Notifications/ }));
    expect(await screen.findByText("Notifications unavailable.")).toBeInTheDocument();
  });

  it("closes from its close button", async () => {
    render(<NotificationBell />);
    const drawer = await openDrawer();
    await userEvent.click(within(drawer).getByRole("button", { name: "Close notifications" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

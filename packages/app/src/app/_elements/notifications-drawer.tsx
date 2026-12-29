"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { CheckCheck, Flag, Megaphone, MessageSquare, X } from "lucide-react";

import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationsRead,
} from "@/lib/data/notifications";
import { formatRelativeTime } from "@/lib/comments/comments";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { NotificationType, type NotificationJson } from "@/lib/notifications/notifications";
import {
  NotificationFilter,
  filterNotifications,
  groupNotifications,
  notificationHref,
  notificationKey,
  notificationText,
} from "@/lib/notifications/drawer";
import { NOTIFICATION_ENTRY_ICON_SIZE, NOTIFICATIONS_CLOSE_ICON_SIZE } from "@/lib/styles/sizes";
import {
  SegmentedToggle,
  type SegmentedToggleOption,
} from "@/app/_elements/selects/segmented-toggle";

/** The drawer's filter options, in the order they read */
const FILTER_OPTIONS: SegmentedToggleOption<NotificationFilter>[] = Object.values(
  NotificationFilter,
).map((filter) => ({ value: filter, label: filter, testId: `notifications-filter-${filter}` }));

/** The icon beside an entry: a flag for a report, a megaphone for an announcement */
function EntryIcon({ notification }: { notification: NotificationJson }) {
  const Icon =
    notification.type === NotificationType.Announcement
      ? Megaphone
      : notification.kind === CommentNotificationKind.Report
        ? Flag
        : MessageSquare;
  return (
    <Icon size={NOTIFICATION_ENTRY_ICON_SIZE} className="notification-entry-icon" aria-hidden />
  );
}

/** One entry of the drawer: who did what, a line of the comment or announcement, and when */
function Entry({
  notification,
  onOpen,
}: {
  notification: NotificationJson;
  onOpen: (notification: NotificationJson) => void;
}) {
  const { actor, action, detail } = notificationText(notification);
  const unread = !notification.read;

  return (
    <li>
      <button
        type="button"
        className="notification-entry"
        data-unread={unread || undefined}
        data-testid={`notification-${notificationKey(notification)}`}
        onClick={() => onOpen(notification)}
      >
        <EntryIcon notification={notification} />
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="notification-entry-action">
            {actor && <span className="font-semibold">{actor} </span>}
            {action}
          </span>
          {detail && <span className="notification-entry-detail">{detail}</span>}
          <span className="text-txt-sec text-xs">{formatRelativeTime(notification.createdAt)}</span>
        </span>
        {unread && (
          <>
            <span className="notification-unread-dot" aria-hidden />
            <span className="sr-only">Unread</span>
          </>
        )}
      </button>
    </li>
  );
}

/**
 * What the drawer holds while it is open: the toggle, Mark all read, and the list.
 *
 * Mounted only while the drawer is open, so each opening fetches the list afresh. `onUnreadChange`
 * tells the bell how many stay unread after the user reads some here.
 */
function DrawerContent({
  onClose,
  onUnreadChange,
}: {
  onClose: () => void;
  onUnreadChange: (count: number) => void;
}) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationJson[] | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(NotificationFilter.All);

  // Memoized for the mount effect, which would otherwise re-fire on every render it causes.
  const refresh = useCallback(async () => {
    const result = await fetchNotifications();
    setNotifications(result.ok ? result.value : undefined);
    setLoading(false);
  }, []);

  // The refresh callback sets state only after awaiting its fetch, not synchronously here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    void refresh();
  }, [refresh]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;

  /** Show `next` and tell the bell what is still unread. */
  const update = (next: NotificationJson[]) => {
    setNotifications(next);
    onUnreadChange(next.filter((n) => !n.read).length);
  };

  /** Mark the entry read, then go where it links to, if anywhere. */
  const open = (notification: NotificationJson) => {
    if (!notification.read && notifications) {
      const key = notificationKey(notification);
      update(notifications.map((n) => (notificationKey(n) === key ? { ...n, read: true } : n)));
      void markNotificationsRead([{ type: notification.type, id: notification.id }]);
    }
    const href = notificationHref(notification);
    if (href) {
      onClose();
      router.push(href);
    }
  };

  const markAll = () => {
    if (!notifications) return;
    update(notifications.map((n) => ({ ...n, read: true })));
    void markAllNotificationsRead();
  };

  const shown = notifications ? filterNotifications(notifications, filter) : [];
  const sections = groupNotifications(shown);

  return (
    <>
      <div className="notifications-drawer-head">
        <DialogTitle className="text-base font-semibold">Notifications</DialogTitle>
        <button
          type="button"
          className="header-button"
          title="Close notifications"
          aria-label="Close notifications"
          onClick={onClose}
        >
          <X size={NOTIFICATIONS_CLOSE_ICON_SIZE} />
        </button>
      </div>
      <div className="notifications-drawer-bar">
        <SegmentedToggle
          id="notifications-filter"
          ariaLabel="Show notifications"
          value={filter}
          onChange={setFilter}
          options={FILTER_OPTIONS}
        />
        <button
          type="button"
          className="notifications-mark-all"
          disabled={unreadCount === 0}
          onClick={markAll}
        >
          <CheckCheck size={NOTIFICATION_ENTRY_ICON_SIZE} aria-hidden />
          Mark all read
        </button>
      </div>
      <div className="notifications-drawer-list" data-testid="notifications-list">
        {loading ? (
          <p className="notifications-drawer-note">Loading notifications…</p>
        ) : notifications === undefined ? (
          <p className="notifications-drawer-note">Notifications unavailable.</p>
        ) : sections.length === 0 ? (
          <p className="notifications-drawer-note">
            {filter === NotificationFilter.Unread
              ? "You're all caught up."
              : "No notifications yet."}
          </p>
        ) : (
          sections.map(({ group, entries }) => (
            <section key={group} aria-label={group}>
              <h3 className="notifications-drawer-group">{group}</h3>
              <ul>
                {entries.map((notification) => (
                  <Entry
                    key={notificationKey(notification)}
                    notification={notification}
                    onOpen={open}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}

/**
 * The notifications drawer: a panel along the right edge, over a dimmed page, and the whole screen
 * on a phone. It lists the user's notifications newest first, all or only the unread ones, split
 * into today's and earlier. Opening an entry marks it read and goes to what it is about.
 */
export function NotificationsDrawer({
  open,
  onClose,
  onUnreadChange,
}: {
  open: boolean;
  onClose: () => void;
  onUnreadChange: (count: number) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-60">
      <DialogBackdrop className="notifications-backdrop" />
      <div className="fixed inset-0 flex justify-end">
        <DialogPanel className="notifications-drawer" data-testid="notifications-drawer">
          <DrawerContent onClose={onClose} onUnreadChange={onUnreadChange} />
        </DialogPanel>
      </div>
    </Dialog>
  );
}

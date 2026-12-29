"use client";

import { useCallback, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";

import { fetchUnreadNotificationCount } from "@/lib/data/notifications";
import { useActivityPoll } from "@/lib/hooks/use-activity-poll";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import {
  NOTIFICATION_IDLE_AFTER_MS,
  NOTIFICATION_POLL_GAP_MS,
  NOTIFICATION_POLL_INTERVAL_MS,
  unreadBadgeText,
} from "@/lib/notifications/drawer";
import { useSessionResources } from "@/lib/resources/session";
import { HEADER_ICON_SIZE } from "@/lib/styles/sizes";
import { NotificationsDrawer } from "@/app/_elements/notifications-drawer";

/**
 * The header's notifications bell, with a badge counting the unread ones, and the drawer it opens.
 *
 * Shown only when signed in: a visitor has no notifications, and no count is fetched for them. The
 * count is checked through {@link useActivityPoll}, so a tab left open and unused sends nothing,
 * and only once the user's ingredients have loaded, which it would otherwise hold up.
 */
export function NotificationBell() {
  const signedIn = useSignedIn();
  const { userIngredientSpecsLoaded } = useSessionResources();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const refreshCount = useCallback(async () => {
    const result = await fetchUnreadNotificationCount();
    if (result.ok) setUnread(result.value);
  }, []);

  useActivityPoll(() => void refreshCount(), {
    enabled: signedIn && userIngredientSpecsLoaded,
    intervalMs: NOTIFICATION_POLL_INTERVAL_MS,
    idleMs: NOTIFICATION_IDLE_AFTER_MS,
    minGapMs: NOTIFICATION_POLL_GAP_MS,
    navigationKey: pathname,
  });

  if (!signedIn) return null;

  const badge = unreadBadgeText(unread);
  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";

  return (
    <>
      <button
        type="button"
        id="notifications-button"
        title="Notifications"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="header-button relative flex items-center"
        onClick={() => setOpen(true)}
      >
        <Bell size={HEADER_ICON_SIZE} />
        {badge && (
          <span className="notification-badge" data-testid="notifications-badge" aria-hidden>
            {badge}
          </span>
        )}
      </button>
      <NotificationsDrawer open={open} onClose={() => setOpen(false)} onUnreadChange={setUnread} />
    </>
  );
}

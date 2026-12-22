"use client";

import Image from "next/image";
import Link from "next/link";
import { useSession, signIn, signOut } from "next-auth/react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ChevronDown, CircleUserRound, LogIn, LogOut, ShieldCheck } from "lucide-react";

import {
  ACCOUNT_MENU_CHEVRON_ICON_SIZE,
  ACCOUNT_MENU_ITEM_ICON_SIZE,
  AVATAR_SIZE,
  HEADER_ICON_SIZE,
  MENU_AVATAR_SIZE,
} from "@/lib/styles/sizes";

/** Route of the comment-moderation queue, shown only to admins */
export const MODERATION_ROUTE = "/admin/reports";

/** How each NextAuth provider id reads in the menu's "Signed in with …" line */
const PROVIDER_LABELS: Record<string, string> = {
  google: "Google",
  github: "GitHub",
  credentials: "email",
};

/** Up to two initials from a display name, for an avatar without a picture */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = [...words[0]][0] ?? "";
  const last = words.length > 1 ? ([...words[words.length - 1]][0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** The user's picture, or their initials on a filled circle when they have none */
function Avatar({ name, image, size }: { name: string; image?: string | null; size: number }) {
  if (image) {
    return (
      <Image src={image} alt="" width={size} height={size} className="shrink-0 rounded-full" />
    );
  }

  const initials = initialsOf(name);
  if (!initials) return <CircleUserRound size={size} className="shrink-0" aria-hidden />;

  return (
    <span
      aria-hidden
      className="bg-hov text-txt-prim flex shrink-0 items-center justify-center rounded-full text-xs font-semibold"
      style={{ width: size, height: size }}
    >
      {initials}
    </span>
  );
}

/**
 * The header's account control: a menu behind the user's avatar when signed in, and a plain
 * Sign in button otherwise.
 *
 * The menu holds only what belongs to the account: who is signed in, the moderation queue for
 * admins, and Sign out. Settings saved in the browser live in the Display settings panel instead.
 */
export function AccountMenu() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <button title="Account" aria-label="Account" className="header-button mr-2 sm:mr-4" disabled>
        <CircleUserRound size={HEADER_ICON_SIZE} />
      </button>
    );
  }

  const user = session?.user;
  if (!user) {
    return (
      <button
        type="button"
        id="sign-in-button"
        className="account-sign-in mr-2 sm:mr-4"
        onClick={() => void signIn()}
      >
        <LogIn size={ACCOUNT_MENU_ITEM_ICON_SIZE} aria-hidden />
        Sign in
      </button>
    );
  }

  const name = user.name ?? user.email ?? "Account";
  const provider = user.provider ? PROVIDER_LABELS[user.provider] : undefined;

  return (
    <Menu as="div" id="account-menu" className="mr-2 flex items-center sm:mr-4">
      <MenuButton
        title="Account menu"
        aria-label="Account menu"
        id="account-menu-button"
        className="account-menu-button"
      >
        <Avatar name={name} image={user.image} size={AVATAR_SIZE} />
        <ChevronDown
          size={ACCOUNT_MENU_CHEVRON_ICON_SIZE}
          className="text-txt-sec hidden sm:block"
          aria-hidden
        />
      </MenuButton>
      <MenuItems
        anchor={{ to: "bottom end", gap: 4, padding: 8 }}
        className="popup z-50 flex w-64 flex-col py-1 focus:outline-none"
        data-testid="account-menu-panel"
      >
        <div className="border-brd flex items-center gap-2.5 border-b px-3 pt-2 pb-3">
          <Avatar name={name} image={user.image} size={MENU_AVATAR_SIZE} />
          <div className="flex min-w-0 flex-col">
            <span id="user-name" className="truncate font-semibold">
              {name}
            </span>
            {user.email && user.email !== name && (
              <span className="text-txt-sec truncate text-xs">{user.email}</span>
            )}
            {provider && <span className="text-txt-sec text-xs">Signed in with {provider}</span>}
          </div>
        </div>
        {user.isAdmin && (
          <MenuItem>
            <Link href={MODERATION_ROUTE} className="account-menu-item">
              <ShieldCheck size={ACCOUNT_MENU_ITEM_ICON_SIZE} aria-hidden />
              Moderation queue
            </Link>
          </MenuItem>
        )}
        <MenuItem>
          <button type="button" className="account-menu-item" onClick={() => void signOut()}>
            <LogOut size={ACCOUNT_MENU_ITEM_ICON_SIZE} aria-hidden />
            Sign out
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}

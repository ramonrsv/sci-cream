import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Session } from "next-auth";

import { ADMIN_NAV_ITEM } from "@/lib/nav";

// ---------------------------------------------------------------------------
// Test helpers, mocks, and setup
// ---------------------------------------------------------------------------

const mockUseSession = vi.fn<() => unknown>();
const mockSignIn = vi.fn<(...args: unknown[]) => void>();
const mockSignOut = vi.fn<(...args: unknown[]) => void>();

vi.mock("next-auth/react", () => ({
  useSession: () => mockUseSession(),
  signIn: (...args: unknown[]) => mockSignIn(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element -- Simplify testing by using img tag
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { AccountMenu, initialsOf } = await import("./account-menu");

/** Has `useSession` report a signed-in user with the given fields */
function signInAs(user: Partial<NonNullable<Session["user"]>>) {
  mockUseSession.mockReturnValue({
    data: { user: { name: "Ada Lovelace", email: "ada@example.com", ...user }, expires: "" },
    status: "authenticated",
  });
}

/** Opens the menu from its avatar button and returns the open panel */
async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "Account menu" }));
  return screen.findByRole("menu");
}

beforeEach(() => {
  vi.clearAllMocks();
  mockUseSession.mockReturnValue({ data: null, status: "unauthenticated" });
});

afterEach(() => {
  cleanup();
});

// ---------------------------------------------------------------------------
// Initials
// ---------------------------------------------------------------------------

describe("initialsOf", () => {
  it("takes the first letters of the first and last words", () => {
    expect(initialsOf("Ada King Lovelace")).toBe("AL");
  });

  it("takes one letter from a single word, and nothing from blank text", () => {
    expect(initialsOf("ada")).toBe("A");
    expect(initialsOf("   ")).toBe("");
  });

  it("keeps a letter outside the basic alphabet whole", () => {
    expect(initialsOf("Ramón Ñúñez")).toBe("RÑ");
  });
});

// ---------------------------------------------------------------------------
// Signed out and loading
// ---------------------------------------------------------------------------

describe("AccountMenu, signed out", () => {
  it("shows a labelled Sign in button and no menu", () => {
    render(<AccountMenu />);

    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull();
  });

  it("starts the sign-in flow when Sign in is pressed", async () => {
    render(<AccountMenu />);

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });

  it("shows a disabled placeholder while the session loads", () => {
    mockUseSession.mockReturnValue({ data: null, status: "loading" });
    render(<AccountMenu />);

    expect(screen.getByRole("button", { name: "Account" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Signed in
// ---------------------------------------------------------------------------

describe("AccountMenu, signed in", () => {
  it("shows the avatar button closed, with no name in the header", () => {
    signInAs({});
    render(<AccountMenu />);

    expect(screen.getByRole("button", { name: "Account menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText("Ada Lovelace")).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });

  it("shows initials on the button when the user has no picture", () => {
    signInAs({ image: null });
    render(<AccountMenu />);

    expect(screen.getByRole("button", { name: "Account menu" })).toHaveTextContent("AL");
  });

  it("shows the user's picture on the button when they have one", () => {
    signInAs({ image: "https://example.com/ada.png" });
    const { container } = render(<AccountMenu />);

    expect(container.querySelector("img")).toHaveAttribute("src", "https://example.com/ada.png");
  });

  it("lists the name, email and sign-in method, then Sign out", async () => {
    signInAs({ provider: "google" });
    render(<AccountMenu />);

    const menu = await openMenu();
    expect(within(menu).getByText("Ada Lovelace")).toBeInTheDocument();
    expect(within(menu).getByText("ada@example.com")).toBeInTheDocument();
    expect(within(menu).getByText("Signed in with Google")).toBeInTheDocument();
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Sign out"]);
  });

  it("leaves out the sign-in method when the session has none", async () => {
    signInAs({});
    render(<AccountMenu />);

    const menu = await openMenu();
    expect(within(menu).queryByText(/Signed in with/)).toBeNull();
  });

  it("links an admin to the admin console", async () => {
    signInAs({ isAdmin: true });
    render(<AccountMenu />);

    const menu = await openMenu();
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Admin console", "Sign out"]);
    expect(items[0]).toHaveAttribute("href", ADMIN_NAV_ITEM.href);
  });

  it("signs out from the menu", async () => {
    signInAs({});
    render(<AccountMenu />);

    const menu = await openMenu();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape and returns focus to the avatar button", async () => {
    signInAs({});
    render(<AccountMenu />);

    await openMenu();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("button", { name: "Account menu" })).toHaveFocus();
  });
});

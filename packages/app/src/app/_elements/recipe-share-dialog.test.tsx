import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";

import type { LightRecipe } from "@workspace/sci-cream";

import { ShareRecipeAction } from "./recipe-share-dialog";
import { useSessionResources, type SessionResources } from "@/lib/resources/session";
import { USER_DEFINED_FRUCTOSE_SPEC } from "@/__tests__/seed-assets";
import { SHARE_PAYLOAD_VERSION, decodeSharePayload, type SharePayload } from "@/lib/recipe/share";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/resources/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/resources/session")>();
  return { ...actual, useSessionResources: vi.fn() };
});

// ---------------------------------------------------------------------------
// Fixtures and helpers
// ---------------------------------------------------------------------------

const ROWS: LightRecipe = [
  ["Whole Milk", 500],
  ["Sucrose", 100],
];

const USER_SPEC_NAME = USER_DEFINED_FRUCTOSE_SPEC.name;

/** Rows that include one of the (mocked) user's own ingredient specs. */
const ROWS_WITH_USER_SPEC: LightRecipe = [...ROWS, [USER_SPEC_NAME, 25]];

/** Mock the session's user-defined ingredient specs visible to the dialog. */
function mockUserSpecs(specs: { name: string; spec: unknown }[]) {
  vi.mocked(useSessionResources).mockReturnValue({
    userIngredientSpecs: specs,
  } as unknown as SessionResources);
}

/** Open the dialog and wait for the share link field to be populated. */
async function openDialog(): Promise<HTMLInputElement> {
  fireEvent.click(screen.getByTestId("share-recipe-button"));
  const input = (await screen.findByTestId("share-link")) as HTMLInputElement;
  await waitFor(() => expect(input.value).toMatch(/\/share#.+/));
  return input;
}

/** Decode the payload out of the share-link input's current URL value. */
async function decodeLink(input: HTMLInputElement): Promise<SharePayload> {
  return decodeSharePayload(input.value.split("#")[1]);
}

describe("ShareRecipeAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserSpecs([]);
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  it("disables the button when there are no rows to share", () => {
    render(<ShareRecipeAction name="Empty" rows={[]} />);
    const button = screen.getByTestId("share-recipe-button");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Add ingredients to share");
  });

  it("produces a link and an iframe snippet that encode the recipe", async () => {
    render(<ShareRecipeAction name="Base" rows={ROWS} evaporation={25} />);
    const link = await openDialog();

    await expect(decodeLink(link)).resolves.toEqual({
      v: SHARE_PAYLOAD_VERSION,
      n: "Base",
      r: ROWS,
      e: 25,
    });
    const embed = (await screen.findByTestId("share-embed")) as HTMLInputElement;
    expect(embed.value).toMatch(/^<iframe src=".*\/share\/embed#.+" width=/);
  });

  describe("built-in recipe", () => {
    const BUILT_IN = { name: "Vanilla", author: "Dana Cree" };

    it("opens on the links by name", async () => {
      render(<ShareRecipeAction name="Vanilla" builtIn={BUILT_IN} rows={ROWS} />);
      fireEvent.click(screen.getByTestId("share-recipe-button"));

      const { origin } = window.location;
      const link = (await screen.findByTestId("share-link")) as HTMLInputElement;
      const embed = screen.getByTestId("share-embed") as HTMLInputElement;
      expect(screen.getByRole("button", { name: "By name" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(link.value).toBe(`${origin}/recipes?name=Vanilla&author=Dana+Cree`);
      expect(embed.value).toBe(
        `<iframe src="${origin}/share/embed?name=Vanilla&amp;author=Dana+Cree" width="600"` +
          ' height="675"></iframe>',
      );
    });

    it("switches to the self-contained links", async () => {
      render(<ShareRecipeAction name="Vanilla" builtIn={BUILT_IN} rows={ROWS} />);
      fireEvent.click(screen.getByTestId("share-recipe-button"));
      fireEvent.click(await screen.findByRole("button", { name: "Self-contained" }));

      const link = (await screen.findByTestId("share-link")) as HTMLInputElement;
      await waitFor(() => expect(link.value).toMatch(/\/share#.+/));
      await expect(decodeLink(link)).resolves.toMatchObject({ n: "Vanilla", r: ROWS });
      const embed = screen.getByTestId("share-embed") as HTMLInputElement;
      expect(embed.value).toMatch(/^<iframe src=".*\/share\/embed#.+" width=/);
    });

    it("offers no links by name for any other recipe", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} />);
      await openDialog();
      expect(screen.queryByRole("button", { name: "By name" })).not.toBeInTheDocument();
    });
  });

  describe("user-defined spec consent", () => {
    it("shows no consent list when the recipe uses no user-defined ingredients", async () => {
      mockUserSpecs([{ name: USER_SPEC_NAME, spec: USER_DEFINED_FRUCTOSE_SPEC }]);
      render(<ShareRecipeAction name="Base" rows={ROWS} />);
      await openDialog();
      expect(screen.queryByTestId("share-spec-consent")).not.toBeInTheDocument();
    });

    it("defaults to unchecked and omits the spec from the payload", async () => {
      mockUserSpecs([{ name: USER_SPEC_NAME, spec: USER_DEFINED_FRUCTOSE_SPEC }]);
      render(<ShareRecipeAction name="Base" rows={ROWS_WITH_USER_SPEC} />);
      const link = await openDialog();

      expect(screen.getByRole("checkbox", { name: USER_SPEC_NAME })).not.toBeChecked();
      await expect(decodeLink(link)).resolves.not.toHaveProperty("s");
    });

    it("inlines the spec after the checkbox is checked", async () => {
      mockUserSpecs([{ name: USER_SPEC_NAME, spec: USER_DEFINED_FRUCTOSE_SPEC }]);
      render(<ShareRecipeAction name="Base" rows={ROWS_WITH_USER_SPEC} />);
      const link = await openDialog();
      const before = link.value;

      fireEvent.click(screen.getByRole("checkbox", { name: USER_SPEC_NAME }));
      await waitFor(() => expect(link.value).not.toBe(before));

      await expect(decodeLink(link)).resolves.toMatchObject({ s: [USER_DEFINED_FRUCTOSE_SPEC] });
    });

    it("resets consent to none when the dialog is closed and reopened", async () => {
      mockUserSpecs([{ name: USER_SPEC_NAME, spec: USER_DEFINED_FRUCTOSE_SPEC }]);
      render(<ShareRecipeAction name="Base" rows={ROWS_WITH_USER_SPEC} />);
      await openDialog();
      fireEvent.click(screen.getByRole("checkbox", { name: USER_SPEC_NAME }));
      expect(screen.getByRole("checkbox", { name: USER_SPEC_NAME })).toBeChecked();

      fireEvent.click(screen.getByTestId("share-recipe-button")); // close (unmounts the panel)
      await openDialog();
      expect(screen.getByRole("checkbox", { name: USER_SPEC_NAME })).not.toBeChecked();
    });
  });

  describe("include-comments checkbox", () => {
    it("is absent when the recipe has no comments", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} />);
      await openDialog();
      expect(screen.queryByTestId("share-include-comments")).not.toBeInTheDocument();
    });

    it("defaults to checked and includes the comments in the payload", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} comments="Ripen overnight." />);
      const link = await openDialog();

      expect(screen.getByTestId("share-include-comments")).toBeChecked();
      await expect(decodeLink(link)).resolves.toMatchObject({ c: "Ripen overnight." });
    });

    it("omits the comments after the checkbox is unchecked", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} comments="Ripen overnight." />);
      const link = await openDialog();
      const before = link.value;

      fireEvent.click(screen.getByTestId("share-include-comments"));
      await waitFor(() => expect(link.value).not.toBe(before));

      await expect(decodeLink(link)).resolves.not.toHaveProperty("c");
    });
  });

  describe("include-version checkbox", () => {
    it("is absent when no version label is offered", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} />);
      await openDialog();
      expect(screen.queryByTestId("share-include-version")).not.toBeInTheDocument();
    });

    it("defaults to unchecked and omits the version from the payload", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} versionName="3.1" />);
      const link = await openDialog();

      expect(screen.getByTestId("share-include-version")).not.toBeChecked();
      await expect(decodeLink(link)).resolves.not.toHaveProperty("vn");
    });

    it("includes the version after the checkbox is checked", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} versionName="3.1" />);
      const link = await openDialog();
      const before = link.value;

      fireEvent.click(screen.getByTestId("share-include-version"));
      await waitFor(() => expect(link.value).not.toBe(before));

      await expect(decodeLink(link)).resolves.toMatchObject({ vn: "3.1" });
    });
  });
});

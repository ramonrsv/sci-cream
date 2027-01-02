import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";

import type { LightRecipe } from "@workspace/sci-cream";

import { ShareRecipeAction } from "./recipe-share-dialog";
import { useSessionResources, type SessionResources } from "@/lib/resources/session";
import { USER_DEFINED_FRUCTOSE_SPEC } from "@/__tests__/seed-assets";
import {
  MAX_ENCODED_CHARS,
  MAX_SHARE_NAME_CHARS,
  SHARE_PAYLOAD_VERSION,
  decodeSharePayload,
  type SharePayload,
} from "@/lib/recipe/share";
import { RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";
import { LONG_LINK_WARN_CHARS } from "@/lib/url-payload";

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

/** `length` letters that deflate hardly at all, from a fixed seed so every run is the same. */
function incompressibleText(length: number, seed = 1): string {
  return Array.from({ length }, () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return String.fromCharCode(33 + ((seed >>> 16) % 94));
  }).join("");
}

/** Comments that take a link past the long-link budget, but nowhere near the size caps. */
const LONG_LINK_COMMENTS = incompressibleText(2 * LONG_LINK_WARN_CHARS);

/** Open the dialog and wait for the share link field to be populated. */
async function openDialog(): Promise<HTMLInputElement> {
  fireEvent.click(screen.getByTestId("share-recipe-button"));
  const input = await screen.findByTestId<HTMLInputElement>("share-link");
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
    const embed = await screen.findByTestId<HTMLInputElement>("share-embed");
    expect(embed.value).toMatch(/^<iframe src=".*\/share\/embed#.+" width=/);
  });

  describe("built-in recipe", () => {
    const BUILT_IN = { name: "Vanilla", author: "Dana Cree" };

    it("opens on the links by name", async () => {
      render(<ShareRecipeAction name="Vanilla" builtIn={BUILT_IN} rows={ROWS} />);
      fireEvent.click(screen.getByTestId("share-recipe-button"));

      const { origin } = window.location;
      const link = await screen.findByTestId<HTMLInputElement>("share-link");
      const embed = screen.getByTestId<HTMLInputElement>("share-embed");
      expect(screen.getByRole("button", { name: "By name" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(link.value).toBe(`${origin}/recipes/dana-cree/vanilla`);
      expect(embed.value).toBe(
        `<iframe src="${origin}/share/embed/recipes/dana-cree/vanilla" width="600"` +
          ' height="675"></iframe>',
      );
    });

    it("switches to the self-contained links", async () => {
      render(<ShareRecipeAction name="Vanilla" builtIn={BUILT_IN} rows={ROWS} />);
      fireEvent.click(screen.getByTestId("share-recipe-button"));
      fireEvent.click(await screen.findByRole("button", { name: "Self-contained" }));

      const link = await screen.findByTestId<HTMLInputElement>("share-link");
      await waitFor(() => expect(link.value).toMatch(/\/share#.+/));
      await expect(decodeLink(link)).resolves.toMatchObject({ n: "Vanilla", r: ROWS });
      const embed = screen.getByTestId<HTMLInputElement>("share-embed");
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

    it("carries comments past 2,000 characters in a link that opens", async () => {
      const comments = "Let the mix ripen overnight, then churn it cold. ".repeat(200);
      render(<ShareRecipeAction name="Base" rows={ROWS} comments={comments} />);
      const link = await openDialog();

      await expect(decodeLink(link)).resolves.toMatchObject({ c: comments });
      expect(screen.queryByTestId("share-link-problem")).not.toBeInTheDocument();
    });
  });

  describe("a link that wouldn't open", () => {
    /** Open the dialog and wait for its note in place of the links. */
    async function openDialogForProblem(): Promise<HTMLElement> {
      fireEvent.click(screen.getByTestId("share-recipe-button"));
      const problem = await screen.findByTestId("share-link-problem");
      expect(screen.queryByTestId("share-link")).not.toBeInTheDocument();
      expect(screen.queryByTestId("share-embed")).not.toBeInTheDocument();
      return problem;
    }

    it("says the recipe is too big, in place of a link past the size caps", async () => {
      const comments = incompressibleText(MAX_ENCODED_CHARS);
      render(<ShareRecipeAction name="Base" rows={ROWS} comments={comments} />);

      const problem = await openDialogForProblem();
      expect(problem).toHaveTextContent(
        "This recipe is too big for a link. Leaving out its comments makes the link shorter.",
      );
      expect(screen.queryByTestId("share-length-warning")).not.toBeInTheDocument();
    });

    it("offers the link again once the comments that made it too big are left out", async () => {
      const comments = "y".repeat(80_000); // Deflates small, but inflates past the byte cap
      render(<ShareRecipeAction name="Base" rows={ROWS} comments={comments} />);
      await openDialogForProblem();

      fireEvent.click(screen.getByTestId("share-include-comments"));
      const link = await screen.findByTestId<HTMLInputElement>("share-link");
      await expect(decodeLink(link)).resolves.not.toHaveProperty("c");
    });

    it("says what is too long, in place of a link with a name past its cap", async () => {
      render(<ShareRecipeAction name={"x".repeat(MAX_SHARE_NAME_CHARS + 1)} rows={ROWS} />);

      expect(await openDialogForProblem()).toHaveTextContent(/name .* too long/);
    });
  });

  describe("long-link warning", () => {
    it("stays quiet for a link within the budget", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} comments="Ripen overnight." />);
      await openDialog();
      expect(screen.queryByTestId("share-length-warning")).not.toBeInTheDocument();
    });

    it("warns under the link once its payload passes the budget, giving its length", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} comments={LONG_LINK_COMMENTS} />);
      const link = await openDialog();

      const warning = await screen.findByTestId("share-length-warning");
      expect(link.value.split("#")[1].length).toBeGreaterThan(LONG_LINK_WARN_CHARS);
      expect(warning).toHaveTextContent(
        `This link is long (${String(link.value.length)} characters) and some chat apps may ` +
          "truncate it. Leaving out its comments makes the link shorter.",
      );
      // Between the link it is about and the embed, which goes in a page's HTML, not a chat
      const embed = screen.getByTestId("share-embed");
      expect(link.compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(
        warning.compareDocumentPosition(embed) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("goes once the comments that made the link long are left out", async () => {
      render(<ShareRecipeAction name="Base" rows={ROWS} comments={LONG_LINK_COMMENTS} />);
      await openDialog();
      await screen.findByTestId("share-length-warning");

      fireEvent.click(screen.getByTestId("share-include-comments"));
      await waitFor(() =>
        expect(screen.queryByTestId("share-length-warning")).not.toBeInTheDocument(),
      );
    });

    it("names the custom ingredients too, once one is in the link", async () => {
      mockUserSpecs([{ name: USER_SPEC_NAME, spec: USER_DEFINED_FRUCTOSE_SPEC }]);
      render(
        <ShareRecipeAction name="Base" rows={ROWS_WITH_USER_SPEC} comments={LONG_LINK_COMMENTS} />,
      );
      await openDialog();
      fireEvent.click(screen.getByRole("checkbox", { name: USER_SPEC_NAME }));

      await waitFor(() =>
        expect(screen.getByTestId("share-length-warning")).toHaveTextContent(
          "Leaving out its comments or custom ingredients makes the link shorter.",
        ),
      );
    });

    it("gives no advice when only the ingredients make the link long", async () => {
      const rows: LightRecipe = Array.from({ length: RECIPE_TOTAL_ROWS }, (_, i) => [
        incompressibleText(MAX_SHARE_NAME_CHARS, i + 1),
        100,
      ]);
      render(<ShareRecipeAction name="Base" rows={rows} />);
      await openDialog();

      const warning = await screen.findByTestId("share-length-warning");
      expect(warning).toHaveTextContent(/some chat apps may truncate it\.$/);
    });

    it("stays off a built-in's short link by name, until the self-contained one", async () => {
      const builtIn = { name: "Vanilla", author: "Dana Cree" };
      render(
        <ShareRecipeAction
          name="Vanilla"
          builtIn={builtIn}
          rows={ROWS}
          comments={LONG_LINK_COMMENTS}
        />,
      );
      fireEvent.click(screen.getByTestId("share-recipe-button"));
      await screen.findByTestId("share-link");
      expect(screen.queryByTestId("share-length-warning")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Self-contained" }));
      await screen.findByTestId("share-length-warning");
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

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";

import { ShareBatchAction } from "./batch-share-dialog";
import type { Batch } from "@/lib/batch/batch";
import { MAX_BATCH_ENCODED_CHARS, encodeBatchPayload } from "@/lib/batch/share";
import { LONG_LINK_WARN_CHARS } from "@/lib/url-payload";

// The payload size is what the budget caps, so the tests drive it directly rather than trying to
// coax the real encoder onto a boundary that depends on how well a batch happens to compress.
vi.mock("@/lib/batch/share", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/batch/share")>();
  return { ...actual, encodeBatchPayload: vi.fn() };
});

const BATCH: Batch = {
  date: "2026-07-18",
  recipes: [{ name: "Base", rows: [["Whole Milk", 500]] }],
};

/** Render with an encoded payload of exactly `length` characters, and open the dialog. */
async function openDialogWithPayload(length: number): Promise<HTMLInputElement> {
  vi.mocked(encodeBatchPayload).mockResolvedValue("A".repeat(length));
  render(<ShareBatchAction batch={BATCH} />);
  fireEvent.click(screen.getByTestId("share-batch-button"));
  const input = await screen.findByTestId<HTMLInputElement>("batch-share-link");
  await waitFor(() => expect(input.value).toMatch(/\/make-recipe#A+/));
  return input;
}

describe("ShareBatchAction length warning", () => {
  afterEach(cleanup);

  it("stays quiet at the budget, which caps the payload rather than the whole link", async () => {
    const input = await openDialogWithPayload(LONG_LINK_WARN_CHARS);

    // The origin and route push the link itself past the number the payload just meets
    expect(input.value.length).toBeGreaterThan(LONG_LINK_WARN_CHARS);
    expect(screen.queryByTestId("batch-share-length-warning")).not.toBeInTheDocument();
  });

  it("warns once the payload passes the budget, reporting the link's own length", async () => {
    const input = await openDialogWithPayload(LONG_LINK_WARN_CHARS + 1);

    const warning = screen.getByTestId("batch-share-length-warning");
    expect(warning).toHaveTextContent(`${String(input.value.length)} characters`);
  });
});

describe("ShareBatchAction on a link that wouldn't open", () => {
  afterEach(cleanup);

  /** Open the dialog and wait for its note in place of the link. */
  async function openDialogForProblem(batch: Batch): Promise<HTMLElement> {
    render(<ShareBatchAction batch={batch} />);
    fireEvent.click(screen.getByTestId("share-batch-button"));
    const problem = await screen.findByTestId("batch-share-link-problem");
    expect(screen.queryByTestId("batch-share-link")).not.toBeInTheDocument();
    return problem;
  }

  it("says the checklist is too big, in place of a link past the size cap", async () => {
    vi.mocked(encodeBatchPayload).mockResolvedValue("A".repeat(MAX_BATCH_ENCODED_CHARS + 1));
    expect(await openDialogForProblem(BATCH)).toHaveTextContent(/too big for a link/);
  });

  it("says what is too long, in place of a link with a title past its cap", async () => {
    vi.mocked(encodeBatchPayload).mockResolvedValue("A");
    const batch = { ...BATCH, title: "x".repeat(201) };
    expect(await openDialogForProblem(batch)).toHaveTextContent(/title, a name .* too long/);
  });
});

describe("include-version-labels checkbox", () => {
  afterEach(cleanup);

  const VERSIONED: Batch = {
    date: "2026-07-18",
    recipes: [{ name: "Base", rows: [["Whole Milk", 500]], version: { name: "2.1" } }],
  };

  it("is absent when no recipe in the batch has a displayable version", async () => {
    vi.mocked(encodeBatchPayload).mockResolvedValue("A");
    render(<ShareBatchAction batch={BATCH} />);
    fireEvent.click(screen.getByTestId("share-batch-button"));
    await screen.findByTestId("batch-share-link");

    expect(screen.queryByTestId("batch-share-include-versions")).not.toBeInTheDocument();
  });

  it("defaults to unchecked and omits the version label from the payload", async () => {
    vi.mocked(encodeBatchPayload).mockResolvedValue("A");
    render(<ShareBatchAction batch={VERSIONED} />);
    fireEvent.click(screen.getByTestId("share-batch-button"));
    await screen.findByTestId("batch-share-link");

    expect(screen.getByTestId("batch-share-include-versions")).not.toBeChecked();
    const [payload] = vi.mocked(encodeBatchPayload).mock.calls.at(-1)!;
    expect(payload.b[0]).not.toHaveProperty("vn");
  });

  it("includes the version label once the checkbox is checked", async () => {
    vi.mocked(encodeBatchPayload).mockResolvedValue("A");
    render(<ShareBatchAction batch={VERSIONED} />);
    fireEvent.click(screen.getByTestId("share-batch-button"));
    await screen.findByTestId("batch-share-link");

    fireEvent.click(screen.getByTestId("batch-share-include-versions"));
    await waitFor(() => {
      const [payload] = vi.mocked(encodeBatchPayload).mock.calls.at(-1)!;
      expect(payload.b[0]).toMatchObject({ vn: "2.1" });
    });
  });
});

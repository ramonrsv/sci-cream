import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "fs";

import { parseReleases, readLatestRelease } from "./changelog";

/** A changelog as `cargo release` leaves it: Unreleased on top, then releases, newest first. */
const CHANGELOG = [
  "# Changelog",
  "",
  "<!-- next-header -->",
  "",
  "## [Unreleased] - ReleaseDate",
  "",
  "## [0.0.8] - 2026-08-25",
  "",
  "### Added",
  "",
  "- A feature, building on the [0.0.7] release.",
  "",
  "## [0.0.7] - 2026-08-07",
  "",
  "### Fixed",
  "",
  "- A bug.",
].join("\n");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseReleases", () => {
  it("lists every release, newest first, as the file orders them", () => {
    expect(parseReleases(CHANGELOG)).toEqual([
      { version: "0.0.8", date: "2026-08-25" },
      { version: "0.0.7", date: "2026-08-07" },
    ]);
  });

  it("skips the Unreleased section, which has no version or date yet", () => {
    expect(parseReleases("## [Unreleased] - ReleaseDate\n\n### Added\n\n- Pending.\n")).toEqual([]);
  });

  it("reads release headings only, not a version written anywhere else", () => {
    expect(parseReleases("### [0.0.9] - 2026-11-27\n\n- [0.0.9] - 2026-11-27\n")).toEqual([]);
  });
});

describe("readLatestRelease", () => {
  it("returns the newest release the file records", () => {
    vi.spyOn(fs, "readFileSync").mockReturnValue(CHANGELOG);
    expect(readLatestRelease("CHANGELOG.md")).toEqual({ version: "0.0.8", date: "2026-08-25" });
  });

  it("throws for a changelog with nothing released yet", () => {
    vi.spyOn(fs, "readFileSync").mockReturnValue("## [Unreleased] - ReleaseDate\n");
    expect(() => readLatestRelease("CHANGELOG.md")).toThrow("No release heading in CHANGELOG.md");
  });
});

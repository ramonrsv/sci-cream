import fs from "fs";

import { verifyDefined } from "@/lib/util";

/** A version a changelog records as released, from its `## [x.y.z] - YYYY-MM-DD` heading. */
export interface Release {
  version: string;
  /** Release date, `YYYY-MM-DD`, as the heading writes it. */
  date: string;
}

/** A release heading; `## [Unreleased] - ReleaseDate` carries no version, so it never matches. */
const RELEASE_HEADING = /^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})$/gm;

/** Every release a Keep a Changelog file records, in file order, which is newest first. */
export function parseReleases(markdown: string): Release[] {
  return [...markdown.matchAll(RELEASE_HEADING)].map(([, version, date]) => ({ version, date }));
}

/** The newest release recorded by the changelog at `file`; one recording none is an error. */
export function readLatestRelease(file: string): Release {
  const [latest] = parseReleases(fs.readFileSync(file, "utf8"));
  verifyDefined(latest, `No release heading in ${file}`);
  return latest;
}

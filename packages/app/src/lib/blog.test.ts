import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";

import { getPostAuthor } from "./blog";

const readFileSyncSpy = vi.spyOn(fs, "readFileSync");

const JANE = { name: "Jane Doe", url: "https://example.com/jane" };

beforeEach(() => {
  vi.resetAllMocks();
  readFileSyncSpy.mockImplementation((file: unknown) => {
    const name = String(file);
    if (!name.endsWith("content/blog/_authors.json")) throw new Error(`ENOENT: ${name}`);
    return JSON.stringify({ "jane-doe": JANE, anon: { name: "Anonymous" } });
  });
});

/** A post whose frontmatter names `author`. */
function post(author?: string) {
  return { slug: "hello", frontmatter: { title: "Hello", author } };
}

describe("getPostAuthor", () => {
  it("looks up the author the frontmatter names", () => {
    expect(getPostAuthor(post("jane-doe"))).toEqual(JANE);
  });

  it("gives an author without a page no URL", () => {
    expect(getPostAuthor(post("anon"))).toEqual({ name: "Anonymous" });
  });

  it("throws, naming the file, when the frontmatter names no author", () => {
    expect(() => getPostAuthor(post())).toThrow("content/blog/hello.md has no author");
  });

  it("throws, naming the file, for an author the authors file doesn't list", () => {
    expect(() => getPostAuthor(post("john-doe"))).toThrow(
      'content/blog/_authors.json does not list "john-doe", named by content/blog/hello.md',
    );
  });

  it("finds no author in the properties every object inherits", () => {
    expect(() => getPostAuthor(post("constructor"))).toThrow('does not list "constructor"');
  });
});

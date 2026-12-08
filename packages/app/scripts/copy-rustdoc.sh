#!/usr/bin/env bash
#
# copy-rustdoc.sh — Copy the crate's rustdoc output into `public/rustdoc-files/`, which the app's
# `/rustdoc/` pages show in a frame.
#
# Only the crate's `pnpm doc:site` build is copied, which `build:package` runs: other builds into
# `target/doc` can hold private items or use rustdoc's default icon, so they fail here instead.
#
# Each page is then rewritten as the app serves it (`scripts/rewrite-rustdoc.ts`): its citations
# wrapped as on the app's pages, and its DOM otherwise kept, but not rustdoc's encoding.
#
# Usage: ./scripts/copy-rustdoc.sh

set -euo pipefail

cd "$(dirname "$0")/.."

src=../../target/doc
dest=public/rustdoc-files
page="$src/sci_cream/index.html"

# `doc:site` passes `--cfg sci_cream_site_docs`, under which rustdoc writes exactly this icon link,
# and heads every page with `docs/site/in-header.html`, which fits the page to the app's frame.
if ! grep -qF '<link rel="icon" href="/icon.svg">' "$page" 2>/dev/null ||
  ! grep -qF 'const FILES = "/rustdoc-files/";' "$page"; then
  echo "No site docs build in $src; run \`pnpm --dir ../sci-cream doc:site\`." >&2
  exit 1
fi

rm -rf "$dest"
cp -R "$src" "$dest"
# Rustdoc's build lock, not a page.
rm -f "$dest/.lock"
pnpm tsx ./scripts/rewrite-rustdoc.ts

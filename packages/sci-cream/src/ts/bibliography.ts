// Generated from `docs/references/*.md` by `scripts/gen-data.ts` (`pnpm gen:data`).
// Its own entry, `./bibliography`, so the definitions stay out of the main entry's client bundles.
import bibliographyJson from "../../docs/generated/bibliography.json";

import type { Bibliography } from "./citations";

export { type Bibliography, citeBibliography } from "./citations";

/** The crate's bibliography, for {@link citeBibliography}. */
export const bibliography: Bibliography = new Map(Object.entries(bibliographyJson));

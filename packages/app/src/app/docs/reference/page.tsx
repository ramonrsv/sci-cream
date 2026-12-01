import type { Metadata } from "next";

import { docsHref } from "@/lib/docs";
import { getDocsNav } from "@/lib/docs-nav";
import { REFERENCE_FRONTMATTER, REFERENCE_SLUG } from "@/lib/docs-reference";
import { pageMetadata } from "@/lib/metadata";
import { docsBreadcrumbJsonLd } from "@/lib/structured-data";
import { verifyDefined } from "@/lib/util";
import { DocsIndex } from "@/app/_components/docs-index";
import { JsonLd } from "@/app/_elements/json-ld";

/** The index's title and blurb, as the docs nav shows them. */
export const metadata: Metadata = pageMetadata({
  title: REFERENCE_FRONTMATTER.title,
  description: REFERENCE_FRONTMATTER.description,
  path: docsHref(REFERENCE_SLUG),
});

/** The Reference's index: its chapters, as the docs nav nests them under it. */
export default async function ReferencePage() {
  const nav = await getDocsNav();
  const reference = nav.find(({ slug }) => slug === REFERENCE_SLUG);
  verifyDefined(reference, `content/docs/_nav.json does not list "${REFERENCE_SLUG}"`);

  return (
    <>
      <JsonLd data={docsBreadcrumbJsonLd(nav, REFERENCE_SLUG)} />
      <DocsIndex
        title={reference.title}
        description={reference.description}
        nav={reference.children}
      />
    </>
  );
}

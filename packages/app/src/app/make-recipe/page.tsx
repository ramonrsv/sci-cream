import type { Metadata } from "next";

import { MakeRecipeView } from "@/app/_components/make-recipe-view";
import { pageMetadata } from "@/lib/metadata";

/** Route metadata: the batch never reaches the server, so this describes the feature instead. */
export const metadata: Metadata = pageMetadata({
  title: "Make recipe",
  description:
    "Turn one or more ice cream recipes into a weighing checklist, share it as a link with " +
    "whoever is measuring, and save each batch you make.",
  path: "/make-recipe",
});

/** Make-recipe route: the weighing checklist, in owner or shared-link mode. */
export default function MakeRecipePage() {
  return <MakeRecipeView />;
}

import { RECENT_SIGN_UPS } from "@/lib/admin";
import { formatRelativeTime } from "@/lib/comments/comments";
import type { AdminSignUpJson } from "@/lib/data/admin";

/** `2 recipes`, or `No recipes yet`. */
function recipesText(recipes: number): string {
  if (recipes === 0) return "No recipes yet";
  return `${recipes.toLocaleString("en")} recipe${recipes === 1 ? "" : "s"}`;
}

/**
 * The newest users, by name alone, with how many recipes each has saved and when they joined.
 *
 * The list keeps room for all its rows, so its height does not depend on how many users there are.
 */
export function AdminRecentSignUps({ signUps }: { signUps: AdminSignUpJson[] }) {
  return (
    <section className="data-card px-3.5 py-2.5" aria-labelledby="recent-sign-ups">
      <h2 id="recent-sign-ups" className="mb-2 text-sm font-semibold">
        Recent sign-ups
      </h2>
      <ul
        className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 gap-y-1.5"
        style={{ gridTemplateRows: `repeat(${RECENT_SIGN_UPS}, 1.25rem)` }}
        aria-labelledby="recent-sign-ups"
      >
        {signUps.map(({ id, name, recipes, createdAt }) => (
          <li key={id} className="col-span-full grid grid-cols-subgrid items-baseline text-sm">
            <span className="truncate" title={name}>
              {name}
            </span>
            <span className="text-txt-sec text-right text-xs">{recipesText(recipes)}</span>
            <time dateTime={createdAt} className="text-txt-sec text-right text-xs">
              {formatRelativeTime(createdAt)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}

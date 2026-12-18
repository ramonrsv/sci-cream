/** Props for {@link ListCount} */
export interface ListCountProps {
  /** How many entries the list shows, after any search or filter */
  shown: number;
  /** How many entries there are in all, before any search or filter */
  total: number;
  /** What the entries are, singular and plural; without one the line reads "12 total" */
  noun?: [string, string];
  /** What follows the counts, such as how many shown are built-in and saved */
  detail?: string;
}

/**
 * The line heading a search list: "12 total", or "4 of 12" once a search or a filter narrows it,
 * then any detail. Always there, so narrowing changes only its words and nothing below moves.
 */
export function ListCount({ shown, total, noun, detail }: ListCountProps) {
  const counted = noun ? ` ${noun[total === 1 ? 0 : 1]}` : "";
  return (
    <p className="list-count" data-testid="list-count">
      <span className="text-primary font-medium">
        {shown < total ? `${shown} of ${total}${counted}` : `${total}${counted || " total"}`}
      </span>
      {detail && ` · ${detail}`}
    </p>
  );
}

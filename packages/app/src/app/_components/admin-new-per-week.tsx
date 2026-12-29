"use client";

import { useState } from "react";

import { ColumnChart } from "@/app/_elements/charts/column-chart";
import {
  SegmentedToggle,
  type SegmentedToggleOption,
} from "@/app/_elements/selects/segmented-toggle";
import type { AdminWeekJson } from "@/lib/data/admin";

/** What the chart can count, each a figure that every week carries. */
type Counted = Exclude<keyof AdminWeekJson, "start">;

const COUNTED_LABELS: Record<Counted, string> = {
  users: "Users",
  recipes: "Recipes",
  versions: "Versions",
  comments: "Comments",
};

const COUNTED_OPTIONS: SegmentedToggleOption<Counted>[] = (
  ["users", "recipes", "versions", "comments"] as const
).map((value) => ({ value, label: COUNTED_LABELS[value] }));

/** `Oct 5`. In UTC, as a bare date parses to its midnight there: elsewhere it may be Oct 4. */
const WEEK_FORMAT = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** The admin overview's chart of what is new each week, one kind at a time, recipes at first. */
export function AdminNewPerWeek({ weeks }: { weeks: AdminWeekJson[] }) {
  const [counted, setCounted] = useState<Counted>("recipes");

  return (
    <section className="data-card px-3.5 py-2.5" aria-labelledby="new-per-week">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="new-per-week" className="text-sm font-semibold">
          New per week
        </h2>
        <SegmentedToggle
          value={counted}
          onChange={setCounted}
          options={COUNTED_OPTIONS}
          ariaLabel="What to count"
          size="xs"
        />
      </div>
      <ColumnChart
        label={`${COUNTED_LABELS[counted]} per week`}
        columns={weeks.map((week) => ({
          name: WEEK_FORMAT.format(new Date(week.start)),
          value: week[counted],
        }))}
      />
    </section>
  );
}

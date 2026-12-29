"use client";

/** One chip of {@link FilterChips}: its value, its label, and how many entries it would leave. */
export interface FilterChipOption<T> {
  value: T;
  label: string;
  /** How many entries turning it on would leave; absent until they are counted. */
  count?: number;
}

/** Props for the generic {@link FilterChips} */
export interface FilterChipsProps<T> {
  /** The chips, in display order */
  options: FilterChipOption<T>[];
  /** The values turned on, in chip order; none means the list is not narrowed */
  selected: T[];
  /** Called with the new selection, in chip order, when a chip is pressed */
  onChange: (selected: T[]) => void;
  /** Accessible name of the group */
  ariaLabel: string;
}

/**
 * A chip per filter, with its count, each turned on and off by itself. For a few filters that wrap
 * onto another row at worst; a category's chips, in its color and a row that scrolls, are
 * `CategoryFilter`. As there, a chip that would leave nothing is disabled unless on.
 */
export function FilterChips<T extends string>({
  options,
  selected,
  onChange,
  ariaLabel,
}: FilterChipsProps<T>) {
  const toggle = (value: T) =>
    onChange(options.map((o) => o.value).filter((v) => (v === value) !== selected.includes(v)));

  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      {options.map(({ value, label, count }) => {
        const on = selected.includes(value);
        return (
          <button
            key={value}
            type="button"
            aria-pressed={on}
            aria-label={count === undefined ? label : `${label} (${count})`}
            disabled={!on && count === 0}
            onClick={() => toggle(value)}
            className="filter-chip"
          >
            {label}
            {count !== undefined && <span className="filter-chip-count">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

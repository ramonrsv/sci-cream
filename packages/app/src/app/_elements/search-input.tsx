import { Search } from "lucide-react";

import { SEARCH_INPUT_ICON_SIZE } from "@/lib/styles/sizes";

/** Props for {@link SearchInput} */
export interface SearchInputProps {
  /** The text in the field; the caller holds it. */
  value: string;
  /** Called with the new text on every keystroke. */
  onChange: (value: string) => void;
  /** Shown while the field is empty, and the field's accessible name. */
  placeholder?: string;
  /** Classes of the box around the field, such as how it grows in its row. */
  className?: string;
}

/** A search field with a magnifier at its start, as wide as its box. */
export function SearchInput({ value, onChange, placeholder, className = "" }: SearchInputProps) {
  return (
    <div className={`relative ${className}`}>
      <Search
        size={SEARCH_INPUT_ICON_SIZE}
        className="text-secondary pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="table-fillable-input w-full rounded-lg py-1 pr-2 pl-7"
      />
    </div>
  );
}

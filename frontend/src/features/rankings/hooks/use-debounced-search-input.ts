"use client";

import { useEffect, useState } from "react";

const DEBOUNCE_MS = 300;

/**
 * Local text-input state for a search box whose committed value lives
 * elsewhere (filter state). Typing is debounced before `onChange` is called,
 * and a change of the external `search` replaces the input text.
 */
export function useDebouncedSearchInput(
  search: string,
  onChange: (value: string) => void
) {
  const [value, setValue] = useState(search);
  const [lastSearch, setLastSearch] = useState(search);

  if (lastSearch !== search) {
    setLastSearch(search);
    setValue(search);
  }

  useEffect(() => {
    if (value === search) return;
    const timer = setTimeout(() => onChange(value), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, search, onChange]);

  return [value, setValue] as const;
}

"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";
import type { Messages } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchPlaces, type GeocodingResult } from "@/features/travel-footprint/lib/geocoding";

export type PlaceSearchLabels = Pick<
  Messages["travelFootprint"],
  "searchAction" | "searchPlaceholder" | "searching" | "searchNoResults" | "searchFailed"
>;

export type PlaceSearchSelection = {
  name: string;
  longitude: number;
  latitude: number;
};

/** Two latin characters is the point where a query becomes meaningful. */
const minimumQueryLength = 2;

/** CJK ideographs, kana and hangul can be meaningful in a single character. */
const singleCharacterSearchPattern =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/;

function meetsMinimumQueryLength(query: string): boolean {
  return query.length >= minimumQueryLength || singleCharacterSearchPattern.test(query);
}

type SearchStatus = "idle" | "loading" | "success" | "error";

export function PlaceSearch({
  labels,
  onSelect,
  className,
}: {
  labels: PlaceSearchLabels;
  onSelect: (place: PlaceSearchSelection) => void;
  className?: string;
}) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Close the dropdown when a click lands outside the component.
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const canSearch = meetsMinimumQueryLength(query.trim()) && status !== "loading";

  function runSearch() {
    if (!canSearch) return;
    setStatus("loading");
    setHighlighted(-1);
    setOpen(true);
    const controller = new AbortController();
    abortRef.current = controller;

    searchPlaces(query.trim(), { signal: controller.signal })
      .then((places) => {
        if (controller.signal.aborted) return;
        setResults(places);
        setStatus("success");
        setHighlighted(-1);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setResults([]);
        setStatus("error");
        setHighlighted(-1);
      });
  }

  function handleQueryChange(value: string) {
    abortRef.current?.abort();
    setQuery(value);
    setResults([]);
    setStatus("idle");
    setHighlighted(-1);
    setOpen(false);
  }

  function selectPlace(place: GeocodingResult) {
    onSelect({ name: place.name, longitude: place.longitude, latitude: place.latitude });
    handleQueryChange("");
  }

  function moveHighlight(delta: number) {
    if (results.length === 0) return;

    setHighlighted((current) => {
      const next = current + delta;

      if (next < 0) return results.length - 1;
      if (next >= results.length) return 0;
      return next;
    });
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open && results.length > 0) {
        setOpen(true);
        setHighlighted(0);
        return;
      }
      moveHighlight(1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open && results.length > 0) {
        setOpen(true);
        setHighlighted(results.length - 1);
        return;
      }
      moveHighlight(-1);
      return;
    }

    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (open && highlighted >= 0 && highlighted < results.length) {
        selectPlace(results[highlighted]);
      } else {
        runSearch();
      }
      return;
    }

    if (event.key === "Escape") {
      setOpen(false);
      setHighlighted(-1);
    }
  }

  const showListbox = status === "success" && results.length > 0;
  const activeDescendant =
    showListbox && highlighted >= 0 ? `${baseId}-option-${highlighted}` : undefined;

  return (
    <div ref={containerRef} className={cn("relative flex gap-2", className)}>
      <Input
        role="combobox"
        aria-expanded={open}
        aria-controls={showListbox ? listboxId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={activeDescendant}
        aria-label={labels.searchPlaceholder}
        placeholder={labels.searchPlaceholder}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => handleQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />

      <Button type="button" onClick={runSearch} disabled={!canSearch}>
        {labels.searchAction}
      </Button>
      {open && status !== "idle" ? (
        <div className="absolute top-full right-0 left-0 z-50 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover text-popover-foreground shadow-md">
          {status === "loading" ? (
            <div role="status" className="px-3 py-2 text-sm text-muted-foreground">
              {labels.searching}
            </div>
          ) : null}

          {status === "error" ? (
            <div role="status" className="px-3 py-2 text-sm text-muted-foreground">
              {labels.searchFailed}
            </div>
          ) : null}

          {status === "success" && results.length === 0 ? (
            <div role="status" className="px-3 py-2 text-sm text-muted-foreground">
              {labels.searchNoResults}
            </div>
          ) : null}

          {showListbox ? (
            <ul role="listbox" id={listboxId} className="py-1">
              {results.map((place, index) => (
                <li
                  key={place.id}
                  id={`${baseId}-option-${index}`}
                  role="option"
                  aria-selected={index === highlighted}
                  onMouseEnter={() => setHighlighted(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectPlace(place)}
                  className={cn(
                    "cursor-pointer px-3 py-1.5 text-sm",
                    index === highlighted
                      ? "bg-accent text-accent-foreground"
                      : "text-popover-foreground",
                  )}
                >
                  {place.name}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

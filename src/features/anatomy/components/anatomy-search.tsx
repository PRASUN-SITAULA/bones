import { useEffect, useRef, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { groupedSearchItems, searchAnatomy, type AnatomySearchItem } from "@/features/anatomy/utils/search";
import { cn } from "@/lib/utils";

const FEATURED_STRUCTURE_IDS = ["acl-left", "pcl-left", "femur-left", "tibia-left"];

export function AnatomySearch() {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const focusRegion = useAnatomyViewerStore((state) => state.focusRegion);
  const focusPosition = useAnatomyViewerStore((state) => state.focusPosition);
  const addRecentSearch = useAnatomyViewerStore((state) => state.addRecentSearch);
  const recentSearches = useAnatomyViewerStore((state) => state.recentSearches);
  const clearRecentSearches = useAnatomyViewerStore((state) => state.clearRecentSearches);

  const results = searchAnatomy(query);
  const grouped = groupedSearchItems(results);
  const trimmedQuery = query.trim();
  const isTyping = trimmedQuery.length >= 2;
  const shortcut = typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac") ? "⌘ K" : "Ctrl K";

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const chooseItem = (item: AnatomySearchItem) => {
    if (item.category === "regions" && item.regionId) {
      focusRegion(item.regionId);
    } else if (item.structureId) {
      selectStructure(item.structureId, { focus: true });
      addRecentSearch(item.structureId);
      if (item.focusPosition) focusPosition(item.focusPosition, 0.78);
    }
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
  };

  const chooseStructure = (id: string) => {
    selectStructure(id, { focus: true });
    addRecentSearch(id);
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % results.length);
    }
    if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + results.length) % results.length);
    }
    if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      chooseItem(results[activeIndex]);
    }
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const renderResult = (item: AnatomySearchItem) => {
    const index = results.indexOf(item);
    const color = item.type ? STRUCTURE_TYPE_COLORS[item.type] : "#65B8FF";
    return (
      <button
        key={item.id}
        type="button"
        className={cn(
          "flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
          index === activeIndex && "bg-muted",
        )}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => chooseItem(item)}
      >
        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">{item.label}</span>
          <span className="block truncate text-[11px] capitalize text-muted-foreground">{item.sublabel}</span>
        </span>
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    );
  };

  const renderSection = (title: string, items: AnatomySearchItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="px-1.5 py-1">
        <div className="micro-heading px-2 pb-1.5">{title}</div>
        <div className="space-y-0.5">{items.map(renderResult)}</div>
      </div>
    );
  };

  const recentStructures = recentSearches
    .map((id) => structureById.get(id))
    .filter((structure): structure is NonNullable<typeof structure> => Boolean(structure));
  const featuredStructures = FEATURED_STRUCTURE_IDS.map((id) => structureById.get(id)).filter(
    (structure): structure is NonNullable<typeof structure> => Boolean(structure),
  );

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          aria-label="Search bones, ligaments, tendons, landmarks"
          placeholder="Search bones, ligaments, tendons, landmarks..."
          className="h-10 w-full rounded-lg border border-border bg-secondary/70 pr-20 pl-10 text-xs text-foreground shadow-inner transition-colors outline-none placeholder:text-muted-foreground hover:border-border/80 focus:border-ring/60 focus:bg-secondary focus:ring-2 focus:ring-ring/15"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1.5">
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-heading text-[10px] text-muted-foreground sm:block">
            {shortcut}
          </kbd>
        </div>
      </div>

      {open ? (
        <div className="scientific-panel absolute top-12 right-0 left-0 z-50 max-h-[min(34rem,calc(100vh-7rem))] overflow-hidden rounded-lg border shadow-2xl">
          <div className="scrollbar-thin max-h-[inherit] overflow-y-auto p-1.5">
            {isTyping ? (
              results.length > 0 ? (
                <>
                  {renderSection("Structures", grouped.structures)}
                  {renderSection("Regions", grouped.regions)}
                  {renderSection("Landmarks", grouped.landmarks)}
                </>
              ) : (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <Search className="mb-3 size-6 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium text-foreground">No matching anatomy found</p>
                  <p className="mt-1 max-w-64 text-xs leading-relaxed text-muted-foreground">
                    Try a bone, ligament, abbreviation, region, or attachment landmark.
                  </p>
                </div>
              )
            ) : (
              <div className="space-y-2 px-1.5 py-1">
                {recentStructures.length > 0 ? (
                  <div>
                    <div className="flex items-center justify-between px-2 pb-1.5">
                      <span className="micro-heading">Recent searches</span>
                      <button
                        type="button"
                        className="cursor-pointer text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                        onClick={clearRecentSearches}
                      >
                        Clear
                      </button>
                    </div>
                    {recentStructures.map((structure) => (
                      <button
                        key={structure.id}
                        type="button"
                        className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-muted"
                        onClick={() => chooseStructure(structure.id)}
                      >
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: STRUCTURE_TYPE_COLORS[structure.type] }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-foreground">{structure.name}</span>
                          <span className="block truncate text-[11px] capitalize text-muted-foreground">
                            {structure.type} · {structure.region}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
                <div>
                  <div className="micro-heading px-2 pb-1.5">Suggested</div>
                  {featuredStructures.map((structure) => (
                    <button
                      key={structure.id}
                      type="button"
                      className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-muted"
                      onClick={() => chooseStructure(structure.id)}
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: STRUCTURE_TYPE_COLORS[structure.type] }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-foreground">{structure.name}</span>
                        <span className="block truncate text-[11px] capitalize text-muted-foreground">
                          {structure.type} · {structure.region}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

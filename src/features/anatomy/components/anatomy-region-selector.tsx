import { useEffect, useRef, useState } from "react";
import { ChevronDown, Crosshair } from "lucide-react";
import { ANATOMICAL_REGIONS, regionById } from "@/features/anatomy/data/mock-regions";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { cn } from "@/lib/utils";

export function AnatomyRegionSelector() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRegionId = useAnatomyViewerStore((state) => state.activeRegionId);
  const focusRegion = useAnatomyViewerStore((state) => state.focusRegion);
  const activeRegion = regionById.get(activeRegionId) ?? ANATOMICAL_REGIONS[0];

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <div ref={containerRef} className="absolute top-4 left-4 z-30">
      <button
        type="button"
        className="scientific-panel flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-left transition-colors hover:bg-muted/70"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Crosshair className="size-4 text-primary" aria-hidden="true" />
        <span>
          <span className="block font-heading text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Region</span>
          <span className="block text-xs font-medium text-foreground">{activeRegion.label}</span>
        </span>
        <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open ? (
        <div className="scientific-panel mt-2 grid w-72 grid-cols-2 gap-1 rounded-lg border p-2">
          {ANATOMICAL_REGIONS.map((region) => (
            <button
              key={region.id}
              type="button"
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                region.id === activeRegionId && "bg-primary/12 text-primary hover:bg-primary/15 hover:text-primary",
              )}
              onClick={() => {
                focusRegion(region.id);
                setOpen(false);
              }}
            >
              {region.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

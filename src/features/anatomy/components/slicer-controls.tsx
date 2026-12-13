import { ArrowUpDown, Eye, X } from "lucide-react";
import { SLICER_AXES } from "@/features/anatomy/data/slicer-planes";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { ClippingAxis } from "@/features/anatomy/types/anatomy";
import { cn } from "@/lib/utils";

const AXIS_ORDER: ClippingAxis[] = ["axial", "sagittal", "coronal"];

export function SlicerControls() {
  const clippingEnabled = useAnatomyViewerStore((state) => state.clippingEnabled);
  const clippingAxis = useAnatomyViewerStore((state) => state.clippingAxis);
  const clippingPosition = useAnatomyViewerStore((state) => state.clippingPosition);
  const clippingInverted = useAnatomyViewerStore((state) => state.clippingInverted);
  const setClippingEnabled = useAnatomyViewerStore((state) => state.setClippingEnabled);
  const setClippingAxis = useAnatomyViewerStore((state) => state.setClippingAxis);
  const setClippingPosition = useAnatomyViewerStore((state) => state.setClippingPosition);
  const toggleClippingInverted = useAnatomyViewerStore((state) => state.toggleClippingInverted);
  const alignCameraToSlice = useAnatomyViewerStore((state) => state.alignCameraToSlice);

  if (!clippingEnabled) return null;

  const spec = SLICER_AXES[clippingAxis];
  const fraction = (clippingPosition - spec.min) / (spec.max - spec.min);

  return (
    <section
      className="scientific-panel absolute top-4 left-4 z-30 w-[min(19.5rem,calc(100vw-1.5rem))] rounded-xl border p-3"
      aria-label="Cross-section slicer"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="micro-heading">Cross-section slicer</div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Flip slice direction"
            className={cn(
              "flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              clippingInverted && "bg-primary/15 text-primary",
            )}
            onClick={toggleClippingInverted}
          >
            <ArrowUpDown className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Align camera to cross-section"
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={alignCameraToSlice}
          >
            <Eye className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Close slicer"
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => setClippingEnabled(false)}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mb-2 grid grid-cols-3 gap-1" aria-label="Slice plane">
        {AXIS_ORDER.map((axis) => (
          <button
            key={axis}
            type="button"
            className={cn(
              "cursor-pointer rounded-md border border-border bg-secondary/60 px-1.5 py-1 text-center transition-colors hover:bg-muted",
              clippingAxis === axis && "border-primary/40 bg-primary/10",
            )}
            onClick={() => setClippingAxis(axis)}
          >
            <div className={cn("font-heading text-[10px] uppercase tracking-[0.08em] text-muted-foreground", clippingAxis === axis && "text-primary")}>
              {SLICER_AXES[axis].label}
            </div>
            <div className="text-[9px] text-muted-foreground/70">{SLICER_AXES[axis].subtitle}</div>
          </button>
        ))}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="micro-heading">Slice position</span>
          <span className="font-heading text-[10px] text-muted-foreground">
            {clippingPosition >= 0 ? "+" : ""}{clippingPosition.toFixed(2)} m · {Math.round(fraction * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={clippingPosition}
          aria-label={`${spec.label} slice position`}
          className="h-1.5 w-full cursor-pointer accent-primary"
          onChange={(event) => setClippingPosition(Number(event.target.value))}
        />
      </div>

      <div className="mt-2 flex flex-wrap gap-1" aria-label="Clinical levels">
        {spec.presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={cn(
              "cursor-pointer rounded-full border border-border bg-background/40 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary",
              Math.abs(clippingPosition - preset.position) < spec.step / 2 && "border-primary/40 bg-primary/10 text-primary",
            )}
            onClick={() => setClippingPosition(preset.position)}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </section>
  );
}

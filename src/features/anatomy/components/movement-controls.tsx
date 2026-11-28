import { Pause, Play, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { KNEE_FLEXION_MOVEMENT } from "@/features/anatomy/data/mock-movements";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

export function MovementControls() {
  const [collapsed, setCollapsed] = useState(false);
  const angle = useAnatomyViewerStore((state) => state.movementAngle);
  const playing = useAnatomyViewerStore((state) => state.movementPlaying);
  const setMovementAngle = useAnatomyViewerStore((state) => state.setMovementAngle);
  const setMovementPlaying = useAnatomyViewerStore((state) => state.setMovementPlaying);
  const resetMovement = useAnatomyViewerStore((state) => state.resetMovement);

  if (collapsed) {
    return (
      <button
        type="button"
        className="scientific-panel absolute bottom-20 left-4 z-30 hidden cursor-pointer rounded-lg border px-3 py-2 font-heading text-[10px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground sm:block"
        onClick={() => setCollapsed(false)}
      >
        Movement
      </button>
    );
  }

  return (
    <section className="scientific-panel absolute bottom-20 left-4 z-30 hidden w-72 rounded-xl border p-3 sm:block" aria-label="Movement controls">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="micro-heading">{KNEE_FLEXION_MOVEMENT.label}</div>
          <div className="mt-1 font-heading text-[10px] text-muted-foreground">
            {KNEE_FLEXION_MOVEMENT.minAngle}° — {KNEE_FLEXION_MOVEMENT.maxAngle}°
          </div>
        </div>
        <button
          type="button"
          aria-label="Collapse movement controls"
          className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          onClick={() => setCollapsed(true)}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <Slider
        value={angle}
        min={KNEE_FLEXION_MOVEMENT.minAngle}
        max={KNEE_FLEXION_MOVEMENT.maxAngle}
        step={1}
        onValueChange={(value) => {
          const nextValue = Array.isArray(value) ? value[0] : value;
          if (typeof nextValue === "number") setMovementAngle(nextValue);
        }}
        aria-label="Knee flexion angle"
        className="py-2"
      />

      <div className="mt-1 flex items-center justify-between">
        <div className="font-heading text-xs text-primary">Current angle: {Math.round(angle)}°</div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={playing ? "Pause animation" : "Play animation"}
            className="cursor-pointer rounded-md"
            onClick={() => setMovementPlaying(!playing)}
          >
            {playing ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Reset movement"
            className="cursor-pointer rounded-md"
            onClick={resetMovement}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {KNEE_FLEXION_MOVEMENT.presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={cn(
              "cursor-pointer rounded-md border border-border bg-secondary/60 px-2 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              Math.round(angle) === preset.angle && "border-primary/40 bg-primary/10 text-primary",
            )}
            onClick={() => setMovementAngle(preset.angle)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        Schematic motion prototype. Real ligament meshes use smooth positional blending, not validated biomechanics.
      </p>
    </section>
  );
}

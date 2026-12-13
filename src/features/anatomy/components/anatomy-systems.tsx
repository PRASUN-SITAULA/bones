import { useState } from "react";
import { ChevronRight, Layers } from "lucide-react";
import { muscleLayerForStructure } from "@/features/anatomy/data/muscle-layers";
import { ANATOMICAL_STRUCTURES, STRUCTURE_TYPE_COLORS } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { StructureType } from "@/features/anatomy/types/anatomy";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const SYSTEM_ORDER: { type: StructureType; label: string; description: string }[] = [
  { type: "bone", label: "Skeletal system", description: "Bones and bone groups" },
  { type: "ligament", label: "Ligament system", description: "Joint-stabilizing ligaments" },
  { type: "tendon", label: "Tendons", description: "Muscle-to-bone connectors" },
  { type: "muscle", label: "Muscles", description: "Superficial & deep muscular layers" },
  { type: "vessel", label: "Vessels", description: "Major arteries & veins" },
  { type: "joint", label: "Joints", description: "Major articular regions" },
  { type: "cartilage", label: "Cartilage", description: "Menisci and cartilage structures" },
];

export function AnatomySystems() {
  const [expandedTypes, setExpandedTypes] = useState<Set<StructureType>>(() => new Set(["bone"]));
  const layerVisibility = useAnatomyViewerStore((state) => state.layerVisibility);
  const toggleLayerVisibility = useAnatomyViewerStore((state) => state.toggleLayerVisibility);
  const showAllLayers = useAnatomyViewerStore((state) => state.showAllLayers);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const muscleLayerVisibility = useAnatomyViewerStore((state) => state.muscleLayerVisibility);
  const setMuscleLayerVisibility = useAnatomyViewerStore((state) => state.setMuscleLayerVisibility);
  const superficialMuscleMode = useAnatomyViewerStore((state) => state.superficialMuscleMode);
  const setSuperficialMuscleMode = useAnatomyViewerStore((state) => state.setSuperficialMuscleMode);
  const musclePeel = useAnatomyViewerStore((state) => state.musclePeel);
  const setMusclePeel = useAnatomyViewerStore((state) => state.setMusclePeel);

  const toggleExpanded = (type: StructureType) => {
    setExpandedTypes((current) => {
      const next = new Set(current);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  return (
    <div className="space-y-2 p-3">
      <button
        type="button"
        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-md border border-border bg-secondary/50 px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
        onClick={showAllLayers}
      >
        <Layers className="size-4 text-primary" aria-hidden="true" />
        All structures
        <span className="ml-auto font-heading text-[10px] text-muted-foreground">{ANATOMICAL_STRUCTURES.length}</span>
      </button>

      {SYSTEM_ORDER.map((system) => {
        const structures = ANATOMICAL_STRUCTURES.filter((structure) => structure.type === system.type);
        const open = expandedTypes.has(system.type);
        const visible = layerVisibility[system.type];
        return (
          <section key={system.type} className="overflow-hidden rounded-lg border border-border bg-secondary/25">
            <div className="flex min-h-11 items-center gap-2 px-2.5 py-2">
              <button
                type="button"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                aria-expanded={open}
                onClick={() => toggleExpanded(system.type)}
              >
                <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} aria-hidden="true" />
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: STRUCTURE_TYPE_COLORS[system.type] }} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-foreground">{system.label}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">{system.description}</span>
                </span>
                <span className="font-heading text-[10px] text-muted-foreground">{structures.length}</span>
              </button>
              <Switch
                checked={visible}
                onCheckedChange={() => toggleLayerVisibility(system.type)}
                size="sm"
                aria-label={`Toggle ${system.label}`}
              />
            </div>
            {system.type === "muscle" && open ? (
              <div className="space-y-2 border-t border-border bg-background/25 p-2">
                <div className="micro-heading">Muscle dissection</div>
                <div className="flex gap-1">
                  {(["superficial", "deep"] as const).map((layer) => {
                    const count = structures.filter((structure) => muscleLayerForStructure(structure) === layer).length;
                    return (
                      <button key={layer} type="button" className={cn("flex-1 cursor-pointer rounded-md border border-border px-2 py-1 text-[10px] capitalize text-muted-foreground hover:bg-muted", muscleLayerVisibility[layer] && "border-primary/35 bg-primary/10 text-primary")} onClick={() => setMuscleLayerVisibility(layer, !muscleLayerVisibility[layer])}>
                        {layer} ({count})
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 rounded-md border border-border p-0.5">
                  {(["solid", "faded", "hidden"] as const).map((mode) => (
                    <button key={mode} type="button" className={cn("cursor-pointer rounded px-1.5 py-1 text-[10px] capitalize text-muted-foreground", superficialMuscleMode === mode && "bg-primary/15 text-primary")} onClick={() => setSuperficialMuscleMode(mode)}>{mode}</button>
                  ))}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="micro-heading">Peel depth</span>
                    <span className="font-heading text-[10px] text-muted-foreground">
                      {musclePeel === 0 ? "Full" : musclePeel < 0.55 ? "Deep only" : musclePeel < 1 ? "Bare" : "Bare"} · {Math.round(musclePeel * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musclePeel * 100)}
                    aria-label="Muscle peel depth"
                    className="h-1.5 w-full cursor-pointer accent-primary"
                    onChange={(event) => setMusclePeel(Number(event.target.value) / 100)}
                  />
                </div>
              </div>
            ) : null}
            {open ? (
              <div className="max-h-56 space-y-0.5 overflow-y-auto border-t border-border p-1.5 scrollbar-thin">
                {structures.map((structure) => (
                  <button
                    key={structure.id}
                    type="button"
                    className={cn(
                      "flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-[11px] transition-colors hover:bg-muted",
                      selectedIds.includes(structure.id) && "bg-primary/10 text-primary",
                    )}
                    onClick={() => selectStructure(structure.id, { focus: true })}
                  >
                    <span className="min-w-0 flex-1 truncate">{structure.name}</span>
                    {structure.side === "left" || structure.side === "right" ? (
                      <span className="font-heading text-[9px] text-muted-foreground uppercase">{structure.side[0]}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

import { useState } from "react";
import { ChevronRight, Layers } from "lucide-react";
import { ANATOMICAL_STRUCTURES, STRUCTURE_TYPE_COLORS } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { StructureType } from "@/features/anatomy/types/anatomy";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const SYSTEM_ORDER: { type: StructureType; label: string; description: string }[] = [
  { type: "bone", label: "Skeletal system", description: "Bones and bone groups" },
  { type: "ligament", label: "Ligament system", description: "Joint-stabilizing ligaments" },
  { type: "tendon", label: "Tendons", description: "Muscle-to-bone connectors" },
  { type: "muscle", label: "Muscles", description: "Selected schematic muscle volumes" },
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

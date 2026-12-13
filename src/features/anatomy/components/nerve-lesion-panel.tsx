import { X, Zap } from "lucide-react";
import { NERVE_LESIONS, nerveLesionById } from "@/features/anatomy/data/neurovascular-data";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { cn } from "@/lib/utils";

export function NerveLesionPanel() {
  const open = useAnatomyViewerStore((state) => state.nerveLesionPanelOpen);
  const activeNerveLesion = useAnatomyViewerStore((state) => state.activeNerveLesion);
  const articulationSide = useAnatomyViewerStore((state) => state.articulationSide);
  const setActiveNerveLesion = useAnatomyViewerStore((state) => state.setActiveNerveLesion);
  const setNerveLesionPanelOpen = useAnatomyViewerStore((state) => state.setNerveLesionPanelOpen);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);

  if (!open) return null;

  const active = activeNerveLesion ? nerveLesionById.get(activeNerveLesion) : undefined;
  const muscleSide = articulationSide === "right" ? "right" : "left";

  return (
    <section
      className="scientific-panel absolute top-4 right-4 z-30 w-[min(21rem,calc(100vw-1.5rem))] max-h-[calc(100vh-10rem)] overflow-y-auto rounded-xl border p-3 scrollbar-thin"
      aria-label="Nerve lesion simulator"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="micro-heading">Nerve lesion simulator</div>
        <div className="flex items-center gap-1">
          {active ? (
            <button
              type="button"
              className="cursor-pointer rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] text-primary transition-colors hover:bg-primary/20"
              onClick={() => setActiveNerveLesion(null)}
            >
              Clear
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Close nerve lesion simulator"
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => setNerveLesionPanelOpen(false)}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {(["Upper Limb", "Lower Limb"] as const).map((region) => (
        <div key={region} className="mb-2">
          <div className="micro-heading mb-1">{region}</div>
          <div className="flex flex-wrap gap-1">
            {NERVE_LESIONS.filter((lesion) => lesion.region === region).map((lesion) => (
              <button
                key={lesion.id}
                type="button"
                className={cn(
                  "cursor-pointer rounded-full border border-border bg-background/40 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary",
                  activeNerveLesion === lesion.id && "border-primary/40 bg-primary/10 text-primary",
                )}
                onClick={() => setActiveNerveLesion(activeNerveLesion === lesion.id ? null : lesion.id)}
              >
                {lesion.name.replace(" nerve palsy", "")}
              </button>
            ))}
          </div>
        </div>
      ))}

      {active ? (
        <div className="mt-2 space-y-2 border-t border-border pt-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Zap className="size-3.5 text-primary" aria-hidden="true" />
            {active.name}
            <span className="rounded-full border border-border bg-background/40 px-1.5 py-px font-heading text-[9px] text-muted-foreground">{active.roots}</span>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Common cause</div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{active.commonCause}</p>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Clinical deficit</div>
            <p className="mt-0.5 text-xs leading-relaxed text-foreground/90">{active.clinicalSign}</p>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Affected muscles</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {active.affectedMuscles.map((baseId) => {
                const id = `${baseId}-${muscleSide}`;
                const muscle = structureById.get(id) ?? structureById.get(`${baseId}-${muscleSide === "left" ? "right" : "left"}`);
                if (!muscle) return null;
                return (
                  <button
                    key={baseId}
                    type="button"
                    className="cursor-pointer rounded-full border border-border bg-background/40 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                    onClick={() => selectStructure(muscle.id, { focus: true })}
                  >
                    {muscle.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Select a nerve lesion to highlight its denervated myotome in 3D.
        </p>
      )}
    </section>
  );
}

import { AnatomyRegionSelector } from "@/features/anatomy/components/anatomy-region-selector";
import { AnatomyToolbar } from "@/features/anatomy/components/anatomy-toolbar";
import { LearningModeOverlay } from "@/features/anatomy/components/learning-mode";
import { MovementControls } from "@/features/anatomy/components/movement-controls";
import { NerveLesionPanel } from "@/features/anatomy/components/nerve-lesion-panel";
import { SlicerControls } from "@/features/anatomy/components/slicer-controls";
import { AnatomyScene } from "@/features/anatomy/scene/anatomy-scene";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

export function AnatomyViewer() {
  const selectedCount = useAnatomyViewerStore((state) => state.selectedIds.length);
  const hiddenCount = useAnatomyViewerStore((state) => state.hiddenIds.length);
  const viewMode = useAnatomyViewerStore((state) => state.viewMode);
  const superficialMuscleMode = useAnatomyViewerStore((state) => state.superficialMuscleMode);
  const showAttachments = useAnatomyViewerStore((state) => state.showAttachments);

  return (
    <div id="anatomy-viewer-shell" className="relative h-full min-h-0 w-full overflow-hidden bg-background">
      <div className="viewer-crosshair pointer-events-none absolute inset-0 opacity-42" aria-hidden="true" />
      <AnatomyScene />
      <div className="pointer-events-none absolute top-4 right-4 z-30 hidden flex-col items-end gap-2 sm:flex">
        <div className="rounded-full border border-border bg-panel/88 px-3 py-1.5 font-heading text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
          BodyParts3D + HRA · CC BY 4.0 + UM MRI · CC0
        </div>
        <div className="flex gap-1.5">
          {selectedCount > 0 ? (
            <div className="rounded-full border border-primary/30 bg-primary/12 px-2.5 py-1 font-heading text-[9px] uppercase tracking-[0.1em] text-primary">
              {selectedCount} selected
            </div>
          ) : null}
          {hiddenCount > 0 ? (
            <div className="rounded-full border border-border bg-panel/88 px-2.5 py-1 font-heading text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
              {hiddenCount} hidden
            </div>
          ) : null}
          {superficialMuscleMode !== "solid" ? (
            <div className="rounded-full border border-primary/30 bg-primary/12 px-2.5 py-1 font-heading text-[9px] uppercase tracking-[0.1em] text-primary">
              {superficialMuscleMode === "faded" ? "Outer faded" : "Outer hidden"}
            </div>
          ) : null}
          {showAttachments ? (
            <div className="rounded-full border border-primary/30 bg-primary/12 px-2.5 py-1 font-heading text-[9px] uppercase tracking-[0.1em] text-primary">Attachments</div>
          ) : null}
          {viewMode !== "normal" ? (
            <div className="rounded-full border border-primary/30 bg-primary/12 px-2.5 py-1 font-heading text-[9px] uppercase tracking-[0.1em] text-primary">
              {viewMode === "xray" ? "X-ray" : "Isolated"}
            </div>
          ) : null}
        </div>
      </div>
      <AnatomyRegionSelector />
      <SlicerControls />
      <NerveLesionPanel />
      <MovementControls />
      <LearningModeOverlay />
      <AnatomyToolbar />
    </div>
  );
}

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { applyRealMeshPresentation, type RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

type AnatomyState = ReturnType<typeof useAnatomyViewerStore.getState>;

function fullPresentationChanged(state: AnatomyState, previous: AnatomyState) {
  return state.selectedIds !== previous.selectedIds
    || state.hiddenIds !== previous.hiddenIds
    || state.isolatedId !== previous.isolatedId
    || state.activeRegionId !== previous.activeRegionId
    || state.viewMode !== previous.viewMode
    || state.layerVisibility !== previous.layerVisibility
    || state.muscleLayerVisibility !== previous.muscleLayerVisibility
    || state.superficialMuscleMode !== previous.superficialMuscleMode
    || state.showAttachments !== previous.showAttachments
    || state.showBiomechanics !== previous.showBiomechanics
    || state.musclePeel !== previous.musclePeel
    || state.articulationSide !== previous.articulationSide
    || state.activeNerveLesion !== previous.activeNerveLesion;
}

export function useRealMeshPresentation(entries: RealMeshEntry[]) {
  const invalidate = useThree((state) => state.invalidate);
  const get = useThree((state) => state.get);

  useEffect(() => {
    const applyAll = () => {
      const state = useAnatomyViewerStore.getState();
      for (const entry of entries) applyRealMeshPresentation(entry, state);
      invalidate();
    };

    applyAll();
    get().gl.shadowMap.needsUpdate = true;
    return useAnatomyViewerStore.subscribe((state, previous) => {
      if (fullPresentationChanged(state, previous)) {
        applyAll();
        return;
      }
      if (state.hoveredId === previous.hoveredId) return;
      let matched = false;
      for (const entry of entries) {
        if (entry.structure.id === state.hoveredId || entry.structure.id === previous.hoveredId) {
          applyRealMeshPresentation(entry, state);
          matched = true;
        }
      }
      if (matched) invalidate();
    });
  }, [entries, invalidate, get]);
}

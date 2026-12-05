import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { applyRealMeshPresentation, type RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

type AnatomyState = ReturnType<typeof useAnatomyViewerStore.getState>;

function presentationStateChanged(state: AnatomyState, previous: AnatomyState) {
  return state.selectedIds !== previous.selectedIds
    || state.hiddenIds !== previous.hiddenIds
    || state.isolatedId !== previous.isolatedId
    || state.activeRegionId !== previous.activeRegionId
    || state.viewMode !== previous.viewMode
    || state.layerVisibility !== previous.layerVisibility
    || state.hoveredId !== previous.hoveredId
    || state.muscleLayerVisibility !== previous.muscleLayerVisibility
    || state.superficialMuscleMode !== previous.superficialMuscleMode
    || state.showAttachments !== previous.showAttachments;
}

export function useRealMeshPresentation(entries: RealMeshEntry[]) {
  const invalidate = useThree((state) => state.invalidate);
  const get = useThree((state) => state.get);

  useEffect(() => {
    const applyAll = () => {
      const state = useAnatomyViewerStore.getState();
      for (const entry of entries) applyRealMeshPresentation(entry, state);
      get().gl.shadowMap.needsUpdate = true;
      invalidate();
    };

    applyAll();
    return useAnatomyViewerStore.subscribe((state, previous) => {
      if (presentationStateChanged(state, previous)) applyAll();
    });
  }, [entries, invalidate, get]);
}

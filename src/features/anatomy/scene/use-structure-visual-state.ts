import type { ThreeEvent } from "@react-three/fiber";
import { ANATOMY_SELECTION_COLOR, getStructureOpacity } from "@/features/anatomy/scene/visual-presentation";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure } from "@/features/anatomy/types/anatomy";

export function useStructureVisualState(structure: AnatomicalStructure) {
  const hovered = useAnatomyViewerStore((state) => state.hoveredId === structure.id);
  const selected = useAnatomyViewerStore((state) => state.selectedIds.includes(structure.id));
  const related = useAnatomyViewerStore((state) => !state.selectedIds.includes(structure.id)
    && state.selectedIds.some((selectedId) => structureById.get(selectedId)?.relatedStructures.includes(structure.id)));
  const hidden = useAnatomyViewerStore((state) => state.hiddenIds.includes(structure.id));
  const layerVisible = useAnatomyViewerStore((state) => state.layerVisibility[structure.type]);
  const isolatedVisible = useAnatomyViewerStore((state) => !state.isolatedId || state.isolatedId === structure.id);
  const opacity = useAnatomyViewerStore((state) => getStructureOpacity(structure, state.viewMode, state.activeRegionId));
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setHoveredId = useAnatomyViewerStore((state) => state.setHoveredId);

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    selectStructure(structure.id, {
      additive: event.shiftKey || event.metaKey || event.ctrlKey,
    });
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHoveredId(structure.id);
    document.body.style.cursor = "pointer";
  };

  const handlePointerOut = () => {
    setHoveredId(null);
    document.body.style.cursor = "";
  };

  return {
    selected,
    hovered,
    hidden,
    layerVisible,
    isolatedVisible,
    baseColor: selected ? ANATOMY_SELECTION_COLOR : STRUCTURE_TYPE_COLORS[structure.type],
    opacity,
    related,
    handleClick,
    handlePointerOver,
    handlePointerOut,
  };
}

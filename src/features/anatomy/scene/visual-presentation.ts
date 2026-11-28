import { regionById } from "@/features/anatomy/data/mock-regions";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import type { AnatomicalStructure, StructureType, ViewMode } from "@/features/anatomy/types/anatomy";

export const ANATOMY_SELECTION_COLOR = "#65B8FF";

export interface AnatomyVisualSnapshot {
  selectedIds: string[];
  hiddenIds: string[];
  isolatedId: string | null;
  activeRegionId: string;
  viewMode: ViewMode;
  layerVisibility: Record<StructureType, boolean>;
}

export interface StructureVisualPresentation {
  visible: boolean;
  selected: boolean;
  hidden: boolean;
  layerVisible: boolean;
  related: boolean;
  baseColor: string;
  opacity: number;
}

export function getStructureOpacity(
  structure: AnatomicalStructure,
  viewMode: ViewMode,
  activeRegionId: string,
): number {
  const xrayOpacity = structure.type === "bone" ? 0.24 : 0.36;
  const typeOpacity = structure.type === "joint"
    ? 0.32
    : structure.type === "muscle"
      ? 0.78
      : structure.type === "bone"
        ? 1
        : 0.94;
  const activeRegion = regionById.get(activeRegionId);
  const belongsToRegion = !activeRegion?.treePath
    || activeRegion.treePath.every((part, index) => structure.treePath[index] === part);
  const regionOpacity = activeRegionId === "full-body" || belongsToRegion ? 1 : 0.34;
  return (viewMode === "xray" ? xrayOpacity : typeOpacity) * regionOpacity;
}

export function getStructureVisualPresentation(
  structure: AnatomicalStructure,
  state: AnatomyVisualSnapshot,
): StructureVisualPresentation {
  const selected = state.selectedIds.includes(structure.id);
  const hidden = state.hiddenIds.includes(structure.id);
  const layerVisible = state.layerVisibility[structure.type];
  const related = !selected
    && state.selectedIds.some((selectedId) => structureById.get(selectedId)?.relatedStructures.includes(structure.id));
  const baseColor = selected ? ANATOMY_SELECTION_COLOR : STRUCTURE_TYPE_COLORS[structure.type];
  const opacity = getStructureOpacity(structure, state.viewMode, state.activeRegionId);
  const visible = layerVisible && !hidden && (!state.isolatedId || state.isolatedId === structure.id);

  return { visible, selected, hidden, layerVisible, related, baseColor, opacity };
}

import { regionById } from "@/features/anatomy/data/mock-regions";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import { muscleLayerForStructure } from "@/features/anatomy/data/muscle-layers";
import type { AnatomicalStructure, MuscleLayer, StructureType, SuperficialMuscleMode, ViewMode } from "@/features/anatomy/types/anatomy";

export const ANATOMY_SELECTION_COLOR = "#65B8FF";

export interface AnatomyVisualSnapshot {
  selectedIds: string[];
  hiddenIds: string[];
  isolatedId: string | null;
  activeRegionId: string;
  viewMode: ViewMode;
  layerVisibility: Record<StructureType, boolean>;
  muscleLayerVisibility: Record<MuscleLayer, boolean>;
  superficialMuscleMode: SuperficialMuscleMode;
  showAttachments: boolean;
  musclePeel: number;
}

export interface StructureVisualPresentation {
  visible: boolean;
  selected: boolean;
  hidden: boolean;
  layerVisible: boolean;
  related: boolean;
  baseColor: string;
  opacity: number;
  attachmentRole?: "origin" | "insertion" | "tendon" | null;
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
      ? 1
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
  const muscleLayer = muscleLayerForStructure(structure);
  let opacity = getStructureOpacity(structure, state.viewMode, state.activeRegionId);
  let visible = layerVisible && !hidden && (!state.isolatedId || state.isolatedId === structure.id);
  if (muscleLayer && !state.muscleLayerVisibility[muscleLayer]) visible = false;
  if (muscleLayer === "superficial" && state.superficialMuscleMode === "hidden") visible = false;
  if (muscleLayer === "superficial" && state.superficialMuscleMode === "faded" && !selected) opacity *= 0.22;

  if (structure.type === "muscle" && state.musclePeel > 0 && muscleLayer) {
    const factor = muscleLayer === "superficial"
      ? Math.max(0, Math.min(1, 1 - state.musclePeel / 0.55))
      : state.musclePeel <= 0.5
        ? 1
        : Math.max(0, Math.min(1, 1 - (state.musclePeel - 0.5) / 0.5));
    if (factor <= 0.02) {
      visible = false;
      opacity = 0;
    } else {
      opacity *= factor;
    }
  }

  let attachmentRole: StructureVisualPresentation["attachmentRole"] = null;
  const primary = state.selectedIds.length > 0 ? structureById.get(state.selectedIds[0]) : undefined;
  if (!selected && state.showAttachments && primary) {
    if (primary.attachmentPoints?.some((attachment) => attachment.kind === "origin" && attachment.structureId === structure.id)) attachmentRole = "origin";
    else if (primary.attachmentPoints?.some((attachment) => attachment.kind === "insertion" && attachment.structureId === structure.id)) attachmentRole = "insertion";
    else if (structure.type === "tendon" && primary.relatedStructures.includes(structure.id)) attachmentRole = "tendon";
  }

  return { visible, selected, hidden, layerVisible, related, baseColor, opacity, attachmentRole };
}

import * as THREE from "three";
import { nerveLesionById } from "@/features/anatomy/data/neurovascular-data";
import { applyBiomechanicsToEntry, biomechanicsEligibleSide } from "@/features/anatomy/scene/biomechanics-overlay";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { ANATOMY_SELECTION_COLOR, getStructureVisualPresentation } from "@/features/anatomy/scene/visual-presentation";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure } from "@/features/anatomy/types/anatomy";

export interface RealMeshEntry {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  structure: AnatomicalStructure;
  naturalBaseColor?: string;
}

export function anatomyIdFromObject(object: THREE.Object3D): string | null {
  let current: THREE.Object3D | null = object;
  while (current) {
    const anatomyId: unknown = current.userData.anatomyId;
    if (typeof anatomyId === "string") return anatomyId;
    current = current.parent;
  }
  return null;
}

export function applyRealMeshPresentation(
  entry: RealMeshEntry,
  state: ReturnType<typeof useAnatomyViewerStore.getState>,
) {
  const presentation = getStructureVisualPresentation(entry.structure, state);
  const hovered = state.hoveredId === entry.structure.id;
  const opacity = presentation.opacity;
  const transparent = opacity < 1;
  entry.mesh.visible = presentation.visible;
  if (presentation.visible) entry.mesh.layers.enable(0);
  else entry.mesh.layers.disable(0);
  const baseColor = presentation.selected ? presentation.baseColor : entry.naturalBaseColor ?? presentation.baseColor;
  entry.material.color.set(baseColor);
  entry.material.opacity = opacity;
  entry.material.transparent = transparent;
  entry.material.depthWrite = !transparent;
  entry.material.depthTest = state.viewMode === "xray" ? opacity >= 0.99 : true;
  const attachmentColor = presentation.attachmentRole === "origin"
    ? "#67D5B0"
    : presentation.attachmentRole === "insertion"
      ? "#E6B76A"
      : presentation.attachmentRole === "tendon"
        ? "#65B8FF"
        : null;
  entry.material.emissive.set(
    presentation.selected
      ? ANATOMY_SELECTION_COLOR
      : attachmentColor ?? (hovered || presentation.related ? baseColor : "#000000"),
  );
  entry.material.emissiveIntensity = presentation.selected ? 0.32 : attachmentColor ? 0.24 : hovered || presentation.related ? 0.18 : 0;

  if (state.activeNerveLesion && entry.structure.type === "muscle" && !presentation.selected && !hovered) {
    const lesion = nerveLesionById.get(state.activeNerveLesion);
    const { baseId, side } = parseSidedId(entry.structure.id);
    const sideMatches = state.articulationSide === "bilateral" || side === null || side === state.articulationSide;
    if (lesion && sideMatches && lesion.affectedMuscles.includes(baseId)) {
      entry.material.color.set("#E11D48");
      entry.material.emissive.set("#E11D48");
      entry.material.emissiveIntensity = 0.36;
      entry.material.opacity = 1;
      entry.material.transparent = false;
      entry.material.depthWrite = true;
      return;
    }
    if (lesion && presentation.visible) {
      entry.material.opacity = Math.min(opacity, 0.24);
      entry.material.transparent = true;
      entry.material.depthWrite = false;
    }
  }

  if (
    state.showBiomechanics
    && !presentation.selected
    && !hovered
    && !presentation.attachmentRole
    && biomechanicsEligibleSide(entry.structure.id, state.articulationSide)
  ) {
    applyBiomechanicsToEntry(entry, state, resolveJointAngles(state));
  }
}

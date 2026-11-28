import { BODYPARTS3D_CENTERS } from "@/features/anatomy/data/bodyparts3d-generated";
import { HRA_LIGAMENT_CENTERS } from "@/features/anatomy/data/hra-ligaments-generated";
import type { AnatomicalStructure, Vec3 } from "@/features/anatomy/types/anatomy";

export const BODYPARTS3D_SKELETON_URL = "/assets/anatomy/bodyparts3d-skeleton.glb";
export const BODYPARTS3D_MANIFEST_URL = "/assets/anatomy/bodyparts3d-manifest.json";
export const HRA_LIGAMENTS_URL = "/assets/anatomy/hra-knee-ligaments.glb";
export const HRA_LIGAMENTS_MANIFEST_URL = "/assets/anatomy/hra-ligaments-manifest.json";
export const BODYPARTS3D_ATTRIBUTION =
  "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International";
export const HRA_ATTRIBUTION =
  "HuBMAP Human Reference Atlas Visible Human Male reference geometry licensed under CC Attribution 4.0 International";

export const BODYPARTS3D_STRUCTURE_IDS = new Set([
  "skull",
  "mandible",
  "cervical-vertebrae",
  "thoracic-vertebrae",
  "lumbar-vertebrae",
  "sacrum",
  "sternum",
  "ribs",
  "pelvis",
  "clavicle-left",
  "clavicle-right",
  "scapula-left",
  "scapula-right",
  "humerus-left",
  "humerus-right",
  "radius-left",
  "radius-right",
  "ulna-left",
  "ulna-right",
  "femur-left",
  "femur-right",
  "patella-left",
  "patella-right",
  "tibia-left",
  "tibia-right",
  "fibula-left",
  "fibula-right",
  "talus-left",
  "talus-right",
  "calcaneus-left",
  "calcaneus-right",
  "hand-bones-left",
  "hand-bones-right",
  "foot-bones-left",
  "foot-bones-right",
]);

export const HRA_KNEE_STRUCTURE_IDS = new Set([
  "acl-left",
  "acl-right",
  "pcl-left",
  "pcl-right",
  "mcl-left",
  "mcl-right",
  "lcl-left",
  "lcl-right",
  "patellar-ligament-left",
  "patellar-ligament-right",
  "meniscus-left",
  "meniscus-right",
]);

export function isBodyParts3DStructure(id: string): boolean {
  return BODYPARTS3D_STRUCTURE_IDS.has(id);
}

export function isRealBoneStructure(structure: AnatomicalStructure): boolean {
  return structure.type === "bone" && isBodyParts3DStructure(structure.id);
}

export function isHraKneeStructureId(id: string): boolean {
  return HRA_KNEE_STRUCTURE_IDS.has(id);
}

export function isHraKneeStructure(structure: AnatomicalStructure): boolean {
  return isHraKneeStructureId(structure.id);
}

export function anchorForStructure(structure: AnatomicalStructure): Vec3 {
  if (isRealBoneStructure(structure)) return BODYPARTS3D_CENTERS[structure.id] ?? structure.anchor;
  if (isHraKneeStructure(structure)) return HRA_LIGAMENT_CENTERS[structure.id] ?? structure.anchor;
  return structure.anchor;
}

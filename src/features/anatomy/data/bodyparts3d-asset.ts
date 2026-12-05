import { BODYPARTS3D_CENTERS } from "@/features/anatomy/data/bodyparts3d-generated";
import { BODYPARTS3D_MUSCLE_CENTERS } from "@/features/anatomy/data/bodyparts3d-muscles-generated";
import { HRA_LIGAMENT_CENTERS } from "@/features/anatomy/data/hra-ligaments-generated";
import { UM_LOWER_LIMB_CENTERS } from "@/features/anatomy/data/um-lower-limb-generated";
import type { AnatomicalStructure, Vec3 } from "@/features/anatomy/types/anatomy";

export const BODYPARTS3D_SKELETON_URL = "/assets/anatomy/bodyparts3d-skeleton.glb";
export const BODYPARTS3D_MANIFEST_URL = "/assets/anatomy/bodyparts3d-manifest.json";
export const HRA_LIGAMENTS_URL = "/assets/anatomy/hra-knee-ligaments.glb";
export const HRA_LIGAMENTS_MANIFEST_URL = "/assets/anatomy/hra-ligaments-manifest.json";
export const UM_LOWER_LIMB_URL = "/assets/anatomy/um-lower-limb-soft-tissues.glb";
export const UM_LOWER_LIMB_MANIFEST_URL = "/assets/anatomy/um-lower-limb-manifest.json";
export const BODYPARTS3D_MUSCLES_URL = "/assets/anatomy/bodyparts3d-muscles.glb";
export const BODYPARTS3D_MUSCLES_MANIFEST_URL = "/assets/anatomy/bodyparts3d-muscles-manifest.json";
export const BODYPARTS3D_ATTRIBUTION =
  "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International";
export const HRA_ATTRIBUTION =
  "HuBMAP Human Reference Atlas Visible Human Male reference geometry licensed under CC Attribution 4.0 International";
export const UM_LOWER_LIMB_ATTRIBUTION =
  "Universiti Malaya lower-extremity MRI segmentation dataset dedicated to the public domain under CC0 1.0";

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

export const BODYPARTS3D_MUSCLE_STRUCTURE_IDS = new Set([
  "deltoid-left",
  "deltoid-right",
  "biceps-muscle-left",
  "biceps-muscle-right",
  "quadriceps-muscle-left",
  "quadriceps-muscle-right",
  "hamstrings-left",
  "hamstrings-right",
  "gastrocnemius-left",
  "gastrocnemius-right",
  "biceps-tendon-left",
  "biceps-tendon-right",
  "rotator-cuff-left",
  "rotator-cuff-right",
  "hamstring-tendons-left",
  "hamstring-tendons-right",
  "pectoralis-major-left",
  "pectoralis-major-right",
  "trapezius-left",
  "trapezius-right",
  "serratus-anterior-left",
  "serratus-anterior-right",
  "external-oblique-left",
  "external-oblique-right",
  "erector-spinae-left",
  "erector-spinae-right",
  "sternocleidomastoid-left",
  "sternocleidomastoid-right",
  "triceps-brachii-left",
  "triceps-brachii-right",
  "forearm-flexors-left",
  "forearm-flexors-right",
  "forearm-extensors-left",
  "forearm-extensors-right",
  "gluteus-maximus-left",
  "gluteus-maximus-right",
  "gluteus-medius-left",
  "gluteus-medius-right",
  "hip-adductors-left",
  "hip-adductors-right",
  "soleus-left",
  "soleus-right",
  "tibialis-anterior-left",
  "tibialis-anterior-right",
]);

export const UM_LOWER_LIMB_STRUCTURE_IDS = new Set([
  "achilles-left",
  "achilles-right",
  "quadriceps-tendon-left",
  "quadriceps-tendon-right",
  "patellar-ligament-left",
  "patellar-ligament-right",
  "acl-left",
  "acl-right",
  "pcl-left",
  "pcl-right",
  "mcl-left",
  "mcl-right",
  "lcl-left",
  "lcl-right",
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

export function isBodyParts3DMuscleStructureId(id: string): boolean {
  return BODYPARTS3D_MUSCLE_STRUCTURE_IDS.has(id);
}

export function isBodyParts3DMuscleStructure(structure: AnatomicalStructure): boolean {
  return isBodyParts3DMuscleStructureId(structure.id);
}

export function isUmLowerLimbStructureId(id: string): boolean {
  return UM_LOWER_LIMB_STRUCTURE_IDS.has(id);
}

export function isUmLowerLimbStructure(structure: AnatomicalStructure): boolean {
  return isUmLowerLimbStructureId(structure.id);
}

export function anchorForStructure(structure: AnatomicalStructure): Vec3 {
  if (isRealBoneStructure(structure)) return BODYPARTS3D_CENTERS[structure.id] ?? structure.anchor;
  if (isBodyParts3DMuscleStructure(structure)) return BODYPARTS3D_MUSCLE_CENTERS[structure.id] ?? structure.anchor;
  if (isUmLowerLimbStructure(structure)) return UM_LOWER_LIMB_CENTERS[structure.id] ?? structure.anchor;
  if (isHraKneeStructure(structure)) return HRA_LIGAMENT_CENTERS[structure.id] ?? structure.anchor;
  return structure.anchor;
}

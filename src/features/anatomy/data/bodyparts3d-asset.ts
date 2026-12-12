import { BODYPARTS3D_CENTERS } from "@/features/anatomy/data/bodyparts3d-generated";
import { BODYPARTS3D_MUSCLE_CENTERS } from "@/features/anatomy/data/bodyparts3d-muscles-generated";
import { BODYPARTS3D_VESSEL_CENTERS, BODYPARTS3D_VESSEL_IDS, BODYPARTS3D_VESSEL_ROLES } from "@/features/anatomy/data/bodyparts3d-vessels-generated";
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
export const BODYPARTS3D_VESSELS_URL = "/assets/anatomy/bodyparts3d-vessels.glb";
export const BODYPARTS3D_VESSELS_MANIFEST_URL = "/assets/anatomy/bodyparts3d-vessels-manifest.json";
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
  "abductor-digiti-minimi-foot-left",
  "abductor-digiti-minimi-foot-right",
  "abductor-hallucis-left",
  "abductor-hallucis-right",
  "adductor-brevis-left",
  "adductor-brevis-right",
  "adductor-longus-left",
  "adductor-longus-right",
  "adductor-magnus-left",
  "adductor-magnus-right",
  "biceps-femoris-left",
  "biceps-femoris-right",
  "biceps-muscle-left",
  "biceps-muscle-right",
  "biceps-tendon-left",
  "biceps-tendon-right",
  "brachioradialis-left",
  "brachioradialis-right",
  "deltoid-left",
  "deltoid-right",
  "extensor-carpi-radialis-brevis-left",
  "extensor-carpi-radialis-brevis-right",
  "extensor-carpi-radialis-longus-left",
  "extensor-carpi-radialis-longus-right",
  "extensor-carpi-ulnaris-left",
  "extensor-carpi-ulnaris-right",
  "extensor-digitorum-left",
  "extensor-digitorum-right",
  "external-oblique-left",
  "external-oblique-right",
  "flexor-carpi-radialis-left",
  "flexor-carpi-radialis-right",
  "flexor-digitorum-brevis-left",
  "flexor-digitorum-brevis-right",
  "flexor-digitorum-profundus-left",
  "flexor-digitorum-profundus-right",
  "flexor-digitorum-superficialis-left",
  "flexor-digitorum-superficialis-right",
  "foot-lumbricals-interossei-left",
  "foot-lumbricals-interossei-right",
  "gastrocnemius-left",
  "gastrocnemius-right",
  "gluteus-maximus-left",
  "gluteus-maximus-right",
  "gluteus-medius-left",
  "gluteus-medius-right",
  "gluteus-minimus-left",
  "gluteus-minimus-right",
  "gracilis-left",
  "gracilis-right",
  "hallucis-deep-muscles-left",
  "hallucis-deep-muscles-right",
  "hamstring-tendons-left",
  "hamstring-tendons-right",
  "hand-interossei-left",
  "hand-interossei-right",
  "hand-lumbricals-left",
  "hand-lumbricals-right",
  "hypothenar-muscles-left",
  "hypothenar-muscles-right",
  "iliocostalis-left",
  "iliocostalis-right",
  "longissimus-thoracis-left",
  "longissimus-thoracis-right",
  "pectoralis-major-left",
  "pectoralis-major-right",
  "rectus-femoris-left",
  "rectus-femoris-right",
  "rotator-cuff-left",
  "rotator-cuff-right",
  "semimembranosus-left",
  "semimembranosus-right",
  "semitendinosus-left",
  "semitendinosus-right",
  "serratus-anterior-left",
  "serratus-anterior-right",
  "soleus-left",
  "soleus-right",
  "spinalis-thoracis-left",
  "spinalis-thoracis-right",
  "supraspinatus-left",
  "supraspinatus-right",
  "infraspinatus-left",
  "infraspinatus-right",
  "teres-minor-left",
  "teres-minor-right",
  "subscapularis-left",
  "subscapularis-right",
  "teres-major-left",
  "teres-major-right",
  "pectoralis-minor-left",
  "pectoralis-minor-right",
  "iliopsoas-left",
  "iliopsoas-right",
  "piriformis-left",
  "piriformis-right",
  "sartorius-left",
  "sartorius-right",
  "tensor-fasciae-latae-left",
  "tensor-fasciae-latae-right",
  "sternocleidomastoid-left",
  "sternocleidomastoid-right",
  "thenar-muscles-left",
  "thenar-muscles-right",
  "tibialis-anterior-left",
  "tibialis-anterior-right",
  "trapezius-left",
  "trapezius-right",
  "triceps-brachii-left",
  "triceps-brachii-right",
  "vastus-intermedius-left",
  "vastus-intermedius-right",
  "vastus-lateralis-left",
  "vastus-lateralis-right",
  "vastus-medialis-left",
  "vastus-medialis-right",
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

const realVesselIdSet = new Set<string>(BODYPARTS3D_VESSEL_IDS);

export function isRealVesselStructure(structure: Pick<AnatomicalStructure, "id" | "type">): boolean {
  return structure.type === "vessel" && realVesselIdSet.has(structure.id);
}

export function vesselRoleForId(id: string): "artery" | "vein" | undefined {
  return BODYPARTS3D_VESSEL_ROLES[id];
}

export function anchorForStructure(structure: AnatomicalStructure): Vec3 {
  if (isRealBoneStructure(structure)) return BODYPARTS3D_CENTERS[structure.id] ?? structure.anchor;
  if (isBodyParts3DMuscleStructure(structure)) return BODYPARTS3D_MUSCLE_CENTERS[structure.id] ?? structure.anchor;
  if (isUmLowerLimbStructure(structure)) return UM_LOWER_LIMB_CENTERS[structure.id] ?? structure.anchor;
  if (isHraKneeStructure(structure)) return HRA_LIGAMENT_CENTERS[structure.id] ?? structure.anchor;
  if (isRealVesselStructure(structure)) return BODYPARTS3D_VESSEL_CENTERS[structure.id] ?? structure.anchor;
  return structure.anchor;
}

import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import type { AnatomicalStructure, MuscleLayer } from "@/features/anatomy/types/anatomy";

export const SUPERFICIAL_MUSCLE_BASE_IDS = new Set([
  "deltoid", "pectoralis-major", "trapezius", "latissimus-dorsi", "external-oblique", "rectus-abdominis", "sternocleidomastoid",
  "biceps-muscle", "triceps-brachii", "brachioradialis", "flexor-carpi-radialis", "flexor-digitorum-superficialis",
  "extensor-carpi-radialis-longus", "extensor-digitorum", "extensor-carpi-ulnaris", "gluteus-maximus", "rectus-femoris",
  "vastus-lateralis", "vastus-medialis", "biceps-femoris", "semitendinosus", "adductor-longus", "gracilis",
  "gastrocnemius", "tibialis-anterior", "thenar-muscles", "hypothenar-muscles", "abductor-hallucis", "flexor-digitorum-brevis",
  "abductor-digiti-minimi-foot", "sartorius", "tensor-fasciae-latae",
]);

export const DEEP_MUSCLE_BASE_IDS = new Set([
  "serratus-anterior", "iliocostalis", "longissimus-thoracis", "spinalis-thoracis", "flexor-digitorum-profundus",
  "extensor-carpi-radialis-brevis", "gluteus-medius", "gluteus-minimus", "vastus-intermedius", "semimembranosus",
  "adductor-brevis", "adductor-magnus", "soleus", "hand-lumbricals", "hand-interossei", "hallucis-deep-muscles",
  "foot-lumbricals-interossei", "supraspinatus", "infraspinatus", "teres-minor", "subscapularis", "teres-major",
  "pectoralis-minor", "iliopsoas", "piriformis",
]);

export function muscleLayerForStructure(structure: AnatomicalStructure): MuscleLayer | null {
  if (structure.type !== "muscle") return null;
  const baseId = parseSidedId(structure.id).baseId;
  if (DEEP_MUSCLE_BASE_IDS.has(baseId)) return "deep";
  return "superficial";
}

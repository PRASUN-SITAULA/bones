import { structureById } from "@/features/anatomy/data/mock-structures";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import type { StructureSide } from "@/features/anatomy/types/anatomy";

export type NerveLesionId =
  | "axillary"
  | "long-thoracic"
  | "suprascapular"
  | "musculocutaneous"
  | "radial"
  | "median"
  | "ulnar"
  | "superior-gluteal"
  | "femoral"
  | "obturator"
  | "common-fibular"
  | "tibial"
  | "sciatic";

export interface NerveLesionSpec {
  id: NerveLesionId;
  name: string;
  roots: string;
  region: "Upper Limb" | "Lower Limb";
  commonCause: string;
  clinicalSign: string;
  affectedMuscles: string[];
}

export interface NeurovascularInfo {
  nerve: string;
  roots: string;
  lesionId?: NerveLesionId;
  arteries: string[];
  vesselIds: string[];
}

export const NERVE_LESIONS: NerveLesionSpec[] = [
  {
    id: "axillary",
    name: "Axillary nerve palsy",
    roots: "C5–C6",
    region: "Upper Limb",
    commonCause: "Anterior shoulder dislocation or surgical neck fracture of the humerus stretching the nerve in the quadrangular space.",
    clinicalSign: "Loss of arm abduction 15°–90° with regimental badge anesthesia over the lateral shoulder.",
    affectedMuscles: ["deltoid", "teres-minor"],
  },
  {
    id: "long-thoracic",
    name: "Long thoracic nerve palsy",
    roots: "C5–C7",
    region: "Upper Limb",
    commonCause: "Surgical trauma during mastectomy or axillary node clearance, or traction injury.",
    clinicalSign: "Winged scapula — the medial scapular border lifts off the thorax when pushing against a wall.",
    affectedMuscles: ["serratus-anterior"],
  },
  {
    id: "suprascapular",
    name: "Suprascapular nerve palsy",
    roots: "C5–C6",
    region: "Upper Limb",
    commonCause: "Compression under the superior transverse scapular ligament, often by a paralabral cyst.",
    clinicalSign: "Weak abduction initiation and external rotation with infraspinatus wasting.",
    affectedMuscles: ["supraspinatus", "infraspinatus"],
  },
  {
    id: "musculocutaneous",
    name: "Musculocutaneous nerve palsy",
    roots: "C5–C7",
    region: "Upper Limb",
    commonCause: "Rare isolated injury — penetrating trauma or anterior shoulder dislocation.",
    clinicalSign: "Weak elbow flexion in supination with sensory loss over the lateral forearm.",
    affectedMuscles: ["biceps-muscle"],
  },
  {
    id: "radial",
    name: "Radial nerve palsy",
    roots: "C5–T1",
    region: "Upper Limb",
    commonCause: "Midshaft humeral fracture or Saturday night palsy compressing the spiral groove.",
    clinicalSign: "Wrist drop — inability to extend the wrist, fingers, and thumb with preserved triceps in low lesions.",
    affectedMuscles: ["triceps-brachii", "brachioradialis", "extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-carpi-ulnaris", "extensor-digitorum"],
  },
  {
    id: "median",
    name: "Median nerve palsy",
    roots: "C6–T1",
    region: "Upper Limb",
    commonCause: "Carpal tunnel compression distally, or supracondylar humeral fracture proximally.",
    clinicalSign: "Ape hand — loss of thumb opposition and thenar wasting with sensory loss over the lateral palm.",
    affectedMuscles: ["flexor-carpi-radialis", "flexor-digitorum-superficialis", "flexor-digitorum-profundus", "thenar-muscles", "hand-lumbricals"],
  },
  {
    id: "ulnar",
    name: "Ulnar nerve palsy",
    roots: "C8–T1",
    region: "Upper Limb",
    commonCause: "Cubital tunnel compression at the elbow or medial epicondyle fracture.",
    clinicalSign: "Ulnar claw hand — hyperextended MCP joints and flexed IP joints of the ring and little fingers.",
    affectedMuscles: ["flexor-carpi-ulnaris", "hypothenar-muscles", "hand-interossei", "hand-lumbricals"],
  },
  {
    id: "superior-gluteal",
    name: "Superior gluteal nerve palsy",
    roots: "L4–S1",
    region: "Lower Limb",
    commonCause: "Hip arthroplasty or intramuscular gluteal injection injury.",
    clinicalSign: "Trendelenburg gait — the pelvis drops toward the unsupported side during single-leg stance.",
    affectedMuscles: ["gluteus-medius", "gluteus-minimus", "tensor-fasciae-latae"],
  },
  {
    id: "femoral",
    name: "Femoral nerve palsy",
    roots: "L2–L4",
    region: "Lower Limb",
    commonCause: "Retroperitoneal hematoma, pelvic mass, or hip surgery compression.",
    clinicalSign: "Loss of knee extension and weak hip flexion with absent knee jerk.",
    affectedMuscles: ["iliopsoas", "rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius", "sartorius"],
  },
  {
    id: "obturator",
    name: "Obturator nerve palsy",
    roots: "L2–L4",
    region: "Lower Limb",
    commonCause: "Pelvic surgery, obturator hernia, or pelvic fracture.",
    clinicalSign: "Loss of thigh adduction with sensory loss over the medial thigh.",
    affectedMuscles: ["adductor-longus", "adductor-brevis", "adductor-magnus", "gracilis"],
  },
  {
    id: "common-fibular",
    name: "Common fibular nerve palsy",
    roots: "L4–S2",
    region: "Lower Limb",
    commonCause: "Compression at the fibular neck — crossed legs, plaster cast, or fibular head fracture.",
    clinicalSign: "Foot drop — inability to dorsiflex or evert the foot with a high-stepping gait.",
    affectedMuscles: ["tibialis-anterior"],
  },
  {
    id: "tibial",
    name: "Tibial nerve palsy",
    roots: "L4–S3",
    region: "Lower Limb",
    commonCause: "Popliteal fossa trauma or tarsal tunnel compression posterior to the medial malleolus.",
    clinicalSign: "Loss of plantarflexion and toe flexion with sole numbness and a flattened medial arch.",
    affectedMuscles: ["gastrocnemius", "soleus", "flexor-digitorum-brevis", "abductor-hallucis", "abductor-digiti-minimi-foot", "foot-lumbricals-interossei", "hallucis-deep-muscles"],
  },
  {
    id: "sciatic",
    name: "Sciatic nerve palsy",
    roots: "L4–S3",
    region: "Lower Limb",
    commonCause: "Posterior hip dislocation or misplaced intramuscular gluteal injection.",
    clinicalSign: "Loss of knee flexion and all movement below the knee, with sensory loss over the leg and foot.",
    affectedMuscles: ["biceps-femoris", "semitendinosus", "semimembranosus", "adductor-magnus"],
  },
];

function info(nerve: string, roots: string, arteries: string[], vesselIds: string[], lesionId?: NerveLesionId): NeurovascularInfo {
  return lesionId ? { nerve, roots, arteries, vesselIds, lesionId } : { nerve, roots, arteries, vesselIds };
}

const NEUROVASCULAR_BY_BASE_ID: Record<string, NeurovascularInfo> = {
  deltoid: info("Axillary nerve", "C5–C6", ["posterior circumflex humeral artery"], ["axillary-artery"], "axillary"),
  supraspinatus: info("Suprascapular nerve", "C5–C6", ["suprascapular artery"], ["subclavian-artery"], "suprascapular"),
  infraspinatus: info("Suprascapular nerve", "C5–C6", ["suprascapular artery", "circumflex scapular artery"], ["subclavian-artery"], "suprascapular"),
  "teres-minor": info("Axillary nerve", "C5–C6", ["posterior circumflex humeral artery"], ["axillary-artery"], "axillary"),
  subscapularis: info("Upper and lower subscapular nerves", "C5–C7", ["subscapular artery"], ["axillary-artery"]),
  "teres-major": info("Lower subscapular nerve", "C5–C7", ["subscapular artery"], ["axillary-artery"]),
  "pectoralis-major": info("Medial and lateral pectoral nerves", "C5–T1", ["thoracoacromial artery"], ["axillary-artery"]),
  "pectoralis-minor": info("Medial pectoral nerve", "C8–T1", ["thoracoacromial artery"], ["axillary-artery"]),
  "serratus-anterior": info("Long thoracic nerve", "C5–C7", ["lateral thoracic artery"], ["axillary-artery"], "long-thoracic"),
  "latissimus-dorsi": info("Thoracodorsal nerve", "C6–C8", ["thoracodorsal artery"], ["axillary-artery"]),
  trapezius: info("Spinal accessory nerve (CN XI) with cervical plexus proprioception", "C3–C4", ["transverse cervical artery"], ["subclavian-artery"]),
  sternocleidomastoid: info("Spinal accessory nerve (CN XI)", "C2–C3", ["occipital artery", "superior thyroid artery"], ["subclavian-artery"]),
  "biceps-muscle": info("Musculocutaneous nerve", "C5–C7", ["brachial artery"], ["brachial-artery"], "musculocutaneous"),
  "triceps-brachii": info("Radial nerve", "C6–C8", ["deep brachial artery"], ["brachial-artery"], "radial"),
  brachioradialis: info("Radial nerve", "C5–C7", ["radial recurrent artery"], ["radial-artery"], "radial"),
  "flexor-carpi-radialis": info("Median nerve", "C6–C7", ["anterior ulnar recurrent artery"], ["ulnar-artery"], "median"),
  "flexor-carpi-ulnaris": info("Ulnar nerve", "C8–T1", ["ulnar artery"], ["ulnar-artery"], "ulnar"),
  "flexor-digitorum-superficialis": info("Median nerve", "C8–T1", ["ulnar artery"], ["ulnar-artery"], "median"),
  "flexor-digitorum-profundus": info("Anterior interosseous (median) and ulnar nerves", "C8–T1", ["ulnar artery", "anterior interosseous artery"], ["ulnar-artery"], "median"),
  "extensor-carpi-radialis-longus": info("Radial nerve", "C6–C7", ["radial recurrent artery"], ["radial-artery"], "radial"),
  "extensor-carpi-radialis-brevis": info("Deep branch of radial nerve", "C7–C8", ["radial artery"], ["radial-artery"], "radial"),
  "extensor-carpi-ulnaris": info("Posterior interosseous nerve", "C7–C8", ["posterior interosseous artery"], ["ulnar-artery"], "radial"),
  "extensor-digitorum": info("Posterior interosseous nerve", "C7–C8", ["posterior interosseous artery"], ["ulnar-artery"], "radial"),
  "thenar-muscles": info("Recurrent branch of median nerve", "C8–T1", ["superficial palmar arch"], ["radial-artery"], "median"),
  "hypothenar-muscles": info("Deep branch of ulnar nerve", "C8–T1", ["deep palmar arch"], ["ulnar-artery"], "ulnar"),
  "hand-lumbricals": info("Median (1st–2nd) and deep ulnar (3rd–4th) nerves", "C8–T1", ["superficial and deep palmar arches"], ["ulnar-artery"]),
  "hand-interossei": info("Deep branch of ulnar nerve", "C8–T1", ["deep palmar arch"], ["ulnar-artery"], "ulnar"),
  "gluteus-maximus": info("Inferior gluteal nerve", "L5–S2", ["inferior and superior gluteal arteries"], ["iliac-artery"]),
  "gluteus-medius": info("Superior gluteal nerve", "L4–S1", ["superior gluteal artery"], ["iliac-artery"], "superior-gluteal"),
  "gluteus-minimus": info("Superior gluteal nerve", "L4–S1", ["superior gluteal artery"], ["iliac-artery"], "superior-gluteal"),
  "tensor-fasciae-latae": info("Superior gluteal nerve", "L4–S1", ["ascending lateral circumflex femoral artery"], ["femoral-artery"], "superior-gluteal"),
  piriformis: info("Nerve to piriformis", "S1–S2", ["superior and inferior gluteal arteries"], ["iliac-artery"]),
  iliopsoas: info("Femoral nerve and direct lumbar plexus branches", "L1–L3", ["iliolumbar artery"], ["iliac-artery"], "femoral"),
  "rectus-femoris": info("Femoral nerve", "L2–L4", ["lateral circumflex femoral artery"], ["femoral-artery"], "femoral"),
  "vastus-lateralis": info("Femoral nerve", "L2–L4", ["lateral circumflex femoral artery"], ["femoral-artery"], "femoral"),
  "vastus-medialis": info("Femoral nerve", "L2–L4", ["femoral artery"], ["femoral-artery"], "femoral"),
  "vastus-intermedius": info("Femoral nerve", "L2–L4", ["lateral circumflex femoral artery"], ["femoral-artery"], "femoral"),
  sartorius: info("Femoral nerve", "L2–L3", ["femoral artery"], ["femoral-artery"], "femoral"),
  "adductor-longus": info("Obturator nerve (anterior division)", "L2–L4", ["profunda femoris artery"], ["femoral-artery"], "obturator"),
  "adductor-brevis": info("Obturator nerve", "L2–L4", ["profunda femoris artery"], ["femoral-artery"], "obturator"),
  "adductor-magnus": info("Obturator nerve and sciatic (tibial) nerve", "L2–L4", ["profunda femoris artery"], ["femoral-artery"], "obturator"),
  gracilis: info("Obturator nerve", "L2–L4", ["medial circumflex femoral artery"], ["femoral-artery"], "obturator"),
  "biceps-femoris": info("Sciatic nerve — tibial (long head) and common fibular (short head) divisions", "L5–S2", ["profunda femoris perforating arteries"], ["femoral-artery"], "sciatic"),
  semitendinosus: info("Sciatic nerve — tibial division", "L5–S2", ["profunda femoris perforating arteries"], ["femoral-artery"], "sciatic"),
  semimembranosus: info("Sciatic nerve — tibial division", "L5–S2", ["profunda femoris perforating arteries"], ["femoral-artery"], "sciatic"),
  gastrocnemius: info("Tibial nerve", "S1–S2", ["sural arteries from popliteal artery"], ["popliteal-artery"], "tibial"),
  soleus: info("Tibial nerve", "S1–S2", ["posterior tibial artery", "fibular artery"], ["popliteal-artery"], "tibial"),
  "tibialis-anterior": info("Deep fibular nerve", "L4–L5", ["anterior tibial artery"], ["popliteal-artery"], "common-fibular"),
  "flexor-digitorum-brevis": info("Medial plantar nerve", "S1–S2", ["posterior tibial artery"], ["popliteal-artery"], "tibial"),
  "abductor-hallucis": info("Medial plantar nerve", "S1–S2", ["medial plantar artery"], ["popliteal-artery"], "tibial"),
  "abductor-digiti-minimi-foot": info("Lateral plantar nerve", "S1–S2", ["lateral plantar artery"], ["popliteal-artery"], "tibial"),
  "foot-lumbricals-interossei": info("Medial and lateral plantar nerves", "S1–S2", ["plantar arterial arch"], ["popliteal-artery"], "tibial"),
  "hallucis-deep-muscles": info("Medial plantar nerve", "S1–S2", ["medial plantar artery"], ["popliteal-artery"], "tibial"),
  "external-oblique": info("Thoracoabdominal nerves", "T7–T11", ["lower posterior intercostal arteries"], ["aorta"]),
  "rectus-abdominis": info("Thoracoabdominal nerves", "T7–T12", ["superior and inferior epigastric arteries"], ["aorta"]),
  iliocostalis: info("Dorsal rami of spinal nerves", "T1–L3", ["posterior intercostal arteries"], ["aorta"]),
  "longissimus-thoracis": info("Dorsal rami of spinal nerves", "T1–L5", ["posterior intercostal arteries"], ["aorta"]),
  "spinalis-thoracis": info("Dorsal rami of spinal nerves", "T2–T12", ["posterior intercostal arteries"], ["aorta"]),
};

export const nerveLesionById = new Map(NERVE_LESIONS.map((item) => [item.id, item]));

export function getNeurovascularInfo(structureId: string): NeurovascularInfo | null {
  const { baseId } = parseSidedId(structureId);
  return NEUROVASCULAR_BY_BASE_ID[baseId] ?? null;
}

export function resolveVesselStructureId(baseVesselId: string, side?: StructureSide): string {
  if (baseVesselId === "aorta" || baseVesselId === "vena-cava") return baseVesselId;
  const candidate = `${baseVesselId}-${side === "right" ? "right" : "left"}`;
  if (structureById.has(candidate)) return candidate;
  const fallback = `${baseVesselId}-${side === "right" ? "left" : "right"}`;
  return structureById.has(fallback) ? fallback : candidate;
}

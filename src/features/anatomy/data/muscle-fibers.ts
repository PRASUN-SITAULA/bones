export type FiberArchitecture = "fusiform" | "parallel" | "convergent" | "unipennate" | "bipennate" | "multipennate";

export interface MuscleFiberSpec {
  architecture: FiberArchitecture;
  pennationDeg: number;
  summary: string;
}

const FIBER_SPECS: Record<string, MuscleFiberSpec> = {
  deltoid: { architecture: "multipennate", pennationDeg: 20, summary: "Multipennate fascicles converge on intramuscular septa, packing high force into a compact shoulder cap." },
  "biceps-muscle": { architecture: "fusiform", pennationDeg: 0, summary: "Parallel fusiform fascicles favor excursion and elbow flexion speed over raw force." },
  biceps: { architecture: "fusiform", pennationDeg: 0, summary: "Parallel fusiform fascicles favor excursion and elbow flexion speed over raw force." },
  "triceps-brachii": { architecture: "bipennate", pennationDeg: 15, summary: "Bipennate fascicles feather off a central tendon, trading excursion for extension force." },
  triceps: { architecture: "bipennate", pennationDeg: 15, summary: "Bipennate fascicles feather off a central tendon, trading excursion for extension force." },
  "rectus-femoris": { architecture: "bipennate", pennationDeg: 14, summary: "Bipennate fascicles flank the central tendon for powerful knee extension and hip flexion." },
  "vastus-lateralis": { architecture: "unipennate", pennationDeg: 18, summary: "Unipennate fascicles angle into the lateral quadriceps tendon, the largest force producer of the extensors." },
  "vastus-medialis": { architecture: "unipennate", pennationDeg: 22, summary: "Steeply unipennate fascicles guide patellar tracking through terminal knee extension." },
  "vastus-intermedius": { architecture: "unipennate", pennationDeg: 10, summary: "Deep unipennate fascicles pull nearly straight along the femoral shaft." },
  "biceps-femoris": { architecture: "unipennate", pennationDeg: 16, summary: "Unipennate fascicles feed the long lateral hamstring tendon for knee flexion and hip extension." },
  semitendinosus: { architecture: "fusiform", pennationDeg: 10, summary: "Long fusiform fascicles maximize excursion across hip and knee." },
  semimembranosus: { architecture: "unipennate", pennationDeg: 15, summary: "Unipennate fascicles angle off the flat medial tendon membrane." },
  gastrocnemius: { architecture: "bipennate", pennationDeg: 17, summary: "Bipennate fascicles converge on the Achilles aponeurosis for explosive plantarflexion." },
  soleus: { architecture: "multipennate", pennationDeg: 25, summary: "Steeply multipennate fascicles deliver sustained postural plantarflexion force." },
  "tibialis-anterior": { architecture: "unipennate", pennationDeg: 11, summary: "Unipennate fascicles dorsiflex and invert the foot during swing phase." },
  "pectoralis-major": { architecture: "convergent", pennationDeg: 12, summary: "Convergent fan fascicles funnel a broad clavicular-sternal origin into the humeral insertion." },
  "latissimus-dorsi": { architecture: "convergent", pennationDeg: 14, summary: "Convergent fascicles sweep from the wide thoracolumbar origin into the humeral floor." },
  trapezius: { architecture: "convergent", pennationDeg: 10, summary: "Convergent fascicle fans elevate, retract, and depress the scapula by region." },
  supraspinatus: { architecture: "bipennate", pennationDeg: 12, summary: "Bipennate fascicles initiate abduction and compress the humeral head into the glenoid." },
  infraspinatus: { architecture: "multipennate", pennationDeg: 16, summary: "Multipennate fascicles externally rotate and center the humeral head." },
  subscapularis: { architecture: "multipennate", pennationDeg: 18, summary: "Broad multipennate fascicles internally rotate and stabilize the anterior glenohumeral joint." },
  "teres-minor": { architecture: "unipennate", pennationDeg: 10, summary: "Small unipennate fascicles assist external rotation of the humerus." },
  "teres-major": { architecture: "parallel", pennationDeg: 8, summary: "Near-parallel fascicles adduct and internally rotate the arm." },
  "pectoralis-minor": { architecture: "parallel", pennationDeg: 6, summary: "Parallel fascicles protract and depress the scapula toward the ribs." },
  "gluteus-maximus": { architecture: "parallel", pennationDeg: 5, summary: "Coarse parallel fascicles drive powerful hip extension and external rotation." },
  "gluteus-medius": { architecture: "convergent", pennationDeg: 15, summary: "Convergent fan fascicles abduct and stabilize the pelvis in single-leg stance." },
  "gluteus-minimus": { architecture: "convergent", pennationDeg: 14, summary: "Deep convergent fascicles fine-tune hip abduction and internal rotation." },
  iliopsoas: { architecture: "unipennate", pennationDeg: 12, summary: "Unipennate fascicles make it the prime mover of hip flexion." },
  piriformis: { architecture: "parallel", pennationDeg: 4, summary: "Parallel fascicles externally rotate the extended hip and abduct the flexed hip." },
  sartorius: { architecture: "parallel", pennationDeg: 0, summary: "The longest strap-like parallel muscle favors speed across hip and knee." },
  "tensor-fasciae-latae": { architecture: "unipennate", pennationDeg: 8, summary: "Short unipennate fascicles tension the iliotibial band for hip abduction." },
  brachioradialis: { architecture: "fusiform", pennationDeg: 2, summary: "Nearly parallel fusiform fascicles flex the elbow fastest in mid-pronation." },
  "flexor-carpi-radialis": { architecture: "unipennate", pennationDeg: 8, summary: "Unipennate fascicles flex and radially deviate the wrist." },
  "flexor-carpi-ulnaris": { architecture: "unipennate", pennationDeg: 9, summary: "Unipennate fascicles flex and ulnarly deviate the wrist." },
  "flexor-digitorum-superficialis": { architecture: "bipennate", pennationDeg: 12, summary: "Bipennate fascicles flex the proximal interphalangeal joints." },
  "flexor-digitorum-profundus": { architecture: "unipennate", pennationDeg: 10, summary: "Unipennate fascicles are the sole flexors of the distal interphalangeal joints." },
  "extensor-carpi-radialis-longus": { architecture: "unipennate", pennationDeg: 7, summary: "Unipennate fascicles extend and radially deviate the wrist." },
  "extensor-carpi-radialis-brevis": { architecture: "unipennate", pennationDeg: 8, summary: "Unipennate fascicles extend the wrist at the carpometacarpal base." },
  "extensor-carpi-ulnaris": { architecture: "unipennate", pennationDeg: 9, summary: "Unipennate fascicles extend and ulnarly deviate the wrist." },
  "extensor-digitorum": { architecture: "unipennate", pennationDeg: 8, summary: "Unipennate fascicles extend the fingers through the extensor hood." },
  "flexor-digitorum-brevis": { architecture: "fusiform", pennationDeg: 4, summary: "Plantar fusiform fascicles flex the lateral four toes." },
  brachialis: { architecture: "unipennate", pennationDeg: 8, summary: "Unipennate fascicles are the workhorse of pure elbow flexion." },
  sternocleidomastoid: { architecture: "parallel", pennationDeg: 0, summary: "Parallel fascicles flex the neck and rotate the head contralaterally." },
};

const DEFAULT_FIBER_SPEC: MuscleFiberSpec = {
  architecture: "parallel",
  pennationDeg: 6,
  summary: "Longitudinal fascicle alignment along the line of pull.",
};

function baseIdFor(structureId: string): string {
  if (structureId.endsWith("-left") || structureId.endsWith("-right")) return structureId.slice(0, -5).replace(/-$/, "");
  return structureId;
}

export function getMuscleFiberSpec(structureId: string): MuscleFiberSpec {
  const baseId = baseIdFor(structureId);
  return FIBER_SPECS[baseId] ?? FIBER_SPECS[structureId] ?? DEFAULT_FIBER_SPEC;
}

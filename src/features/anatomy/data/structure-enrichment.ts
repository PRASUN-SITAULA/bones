import { structureById } from "@/features/anatomy/data/mock-structures";
import type { JointId } from "@/features/anatomy/scene/joint-kinematics";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import type { AnatomicalStructure } from "@/features/anatomy/types/anatomy";

export interface JointMoverGroup {
  movement: string;
  primeMovers: string[];
  stabilizers?: string[];
}

export interface JointPrimeMovers {
  jointId: JointId;
  label: string;
  groups: JointMoverGroup[];
}

type MoverGroupSpec = Omit<JointMoverGroup, "primeMovers" | "stabilizers"> & {
  primeMovers: string[];
  stabilizers?: string[];
};

const JOINT_MOVERS: Partial<Record<JointId, { label: string; groups: MoverGroupSpec[] }>> = {
  knee: {
    label: "Knee joint",
    groups: [
      { movement: "Knee extension", primeMovers: ["rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius"], stabilizers: ["quadriceps-tendon", "patellar-ligament"] },
      { movement: "Knee flexion", primeMovers: ["biceps-femoris", "semitendinosus", "semimembranosus"], stabilizers: ["gastrocnemius", "gracilis", "hamstring-tendons"] },
    ],
  },
  shoulder: {
    label: "Shoulder joint",
    groups: [
      { movement: "Abduction", primeMovers: ["deltoid", "rotator-cuff"], stabilizers: ["trapezius", "serratus-anterior"] },
      { movement: "Flexion", primeMovers: ["deltoid", "pectoralis-major", "biceps-muscle"], stabilizers: ["rotator-cuff", "biceps-tendon"] },
      { movement: "Extension / adduction", primeMovers: ["latissimus-dorsi", "pectoralis-major"], stabilizers: ["triceps-brachii"] },
    ],
  },
  elbow: {
    label: "Elbow joint",
    groups: [
      { movement: "Elbow flexion", primeMovers: ["biceps-muscle", "brachioradialis"], stabilizers: ["flexor-carpi-radialis"] },
      { movement: "Elbow extension", primeMovers: ["triceps-brachii"] },
    ],
  },
  wrist: {
    label: "Wrist joint",
    groups: [
      { movement: "Wrist flexion", primeMovers: ["flexor-carpi-radialis", "flexor-digitorum-superficialis", "flexor-digitorum-profundus"] },
      { movement: "Wrist extension", primeMovers: ["extensor-carpi-radialis-longus", "extensor-carpi-radialis-brevis", "extensor-digitorum", "extensor-carpi-ulnaris"] },
    ],
  },
  hip: {
    label: "Hip joint",
    groups: [
      { movement: "Hip flexion", primeMovers: ["rectus-femoris", "adductor-longus", "adductor-brevis"], stabilizers: ["gracilis"] },
      { movement: "Hip abduction", primeMovers: ["gluteus-medius", "gluteus-minimus"], stabilizers: ["gluteus-maximus"] },
      { movement: "Hip extension", primeMovers: ["gluteus-maximus", "biceps-femoris", "semitendinosus", "semimembranosus"] },
    ],
  },
  ankle: {
    label: "Ankle joint",
    groups: [
      { movement: "Plantarflexion", primeMovers: ["gastrocnemius", "soleus"], stabilizers: ["achilles"] },
      { movement: "Dorsiflexion", primeMovers: ["tibialis-anterior"] },
    ],
  },
  neck: {
    label: "Cervical spine",
    groups: [
      { movement: "Rotation", primeMovers: ["sternocleidomastoid"], stabilizers: ["trapezius"] },
    ],
  },
};

const BASE_ID_TO_JOINT: Record<string, JointId> = {
  femur: "knee",
  tibia: "knee",
  fibula: "knee",
  patella: "knee",
  "knee-joint": "knee",
  acl: "knee",
  pcl: "knee",
  mcl: "knee",
  lcl: "knee",
  meniscus: "knee",
  "quadriceps-tendon": "knee",
  "patellar-ligament": "knee",
  "patellar-tendon": "knee",
  "hamstring-tendons": "knee",
  "rectus-femoris": "knee",
  "vastus-lateralis": "knee",
  "vastus-medialis": "knee",
  "vastus-intermedius": "knee",
  "biceps-femoris": "knee",
  semitendinosus: "knee",
  semimembranosus: "knee",
  gracilis: "knee",
  gastrocnemius: "knee",
  clavicle: "shoulder",
  scapula: "shoulder",
  humerus: "shoulder",
  "shoulder-joint": "shoulder",
  "coracoclavicular-ligament": "shoulder",
  "glenohumeral-ligaments": "shoulder",
  deltoid: "shoulder",
  "rotator-cuff": "shoulder",
  "biceps-tendon": "shoulder",
  "pectoralis-major": "shoulder",
  trapezius: "shoulder",
  "serratus-anterior": "shoulder",
  "latissimus-dorsi": "shoulder",
  "elbow-joint": "elbow",
  "biceps-muscle": "elbow",
  "triceps-brachii": "elbow",
  brachioradialis: "elbow",
  radius: "wrist",
  ulna: "wrist",
  "hand-bones": "wrist",
  "flexor-carpi-radialis": "wrist",
  "flexor-digitorum-superficialis": "wrist",
  "flexor-digitorum-profundus": "wrist",
  "extensor-carpi-radialis-longus": "wrist",
  "extensor-carpi-radialis-brevis": "wrist",
  "extensor-digitorum": "wrist",
  "extensor-carpi-ulnaris": "wrist",
  "thenar-muscles": "wrist",
  "hypothenar-muscles": "wrist",
  "hand-lumbricals": "wrist",
  "hand-interossei": "wrist",
  "hip-joint": "hip",
  "gluteus-maximus": "hip",
  "gluteus-medius": "hip",
  "gluteus-minimus": "hip",
  "adductor-longus": "hip",
  "adductor-brevis": "hip",
  "adductor-magnus": "hip",
  talus: "ankle",
  calcaneus: "ankle",
  "foot-bones": "ankle",
  "ankle-joint": "ankle",
  "deltoid-ligament": "ankle",
  atfl: "ankle",
  cfl: "ankle",
  ptfl: "ankle",
  achilles: "ankle",
  soleus: "ankle",
  "tibialis-anterior": "ankle",
  sternocleidomastoid: "neck",
  supraspinatus: "shoulder",
  infraspinatus: "shoulder",
  "teres-minor": "shoulder",
  subscapularis: "shoulder",
  "teres-major": "shoulder",
  "pectoralis-minor": "shoulder",
  iliopsoas: "hip",
  piriformis: "hip",
  sartorius: "hip",
  "tensor-fasciae-latae": "hip",
};

export function getJointPrimeMovers(structure: AnatomicalStructure): JointPrimeMovers | null {
  const parsed = parseSidedId(structure.id);
  const jointId = BASE_ID_TO_JOINT[parsed.baseId];
  if (!jointId) return null;
  const spec = JOINT_MOVERS[jointId];
  if (!spec) return null;
  const side = parsed.side ?? "left";
  const resolveIds = (baseIds: string[]) =>
    baseIds
      .map((baseId) => structureById.get(`${baseId}-${side}`)?.id ?? structureById.get(`${baseId}-left`)?.id)
      .filter((id): id is string => Boolean(id));
  const groups: JointMoverGroup[] = spec.groups.map((group) => ({
    movement: group.movement,
    primeMovers: resolveIds(group.primeMovers),
    stabilizers: group.stabilizers ? resolveIds(group.stabilizers) : undefined,
  })).filter((group) => group.primeMovers.length > 0);
  if (groups.length === 0) return null;
  return { jointId, label: spec.label, groups };
}

const MOVEMENT_BEHAVIOR_NOTES: Record<string, string> = {
  acl: "The ACL tightens as the knee approaches full extension and relaxes slightly in mid-flexion; during deep flexion its anteromedial bundle stays taut while the posterolateral bundle slackens. Watch it shift from slack blue to taut amber-red as you extend the knee.",
  pcl: "The PCL slackens near full extension and tightens progressively beyond about 80° of knee flexion, resisting posterior translation of the tibia as the femoral condyles roll backward.",
  mcl: "The superficial MCL remains near-isometric through the middle of the range but tightens in deep flexion as its tibial attachment migrates posteriorly with the rolling condyles.",
  lcl: "The LCL is taut near extension and slackens markedly with knee flexion as the lateral femoral epicondyle rolls back toward the fibular head.",
  meniscus: "The menisci glide posteriorly with the femoral condyles during flexion, staying compressed between the rolling joint surfaces.",
  "quadriceps-tendon": "The quadriceps tendon wraps progressively over the femoral trochlea during knee flexion, transmitting extensor force into the patella as its moment arm increases.",
  "patellar-ligament": "The patellar ligament stays nearly constant in length, translating the patella's trochlear glide into tibial motion; it tightens whenever the extensor mechanism is loaded in flexion.",
  "hamstring-tendons": "The hamstring tendons tighten as the knee extends or the hip flexes, and slacken when the knee is flexed with the hip neutral.",
  gastrocnemius: "The gastrocnemius crosses both knee and ankle: it shortens as a flexion agonist when the knee bends, and acts as a powerful plantarflexor when the ankle plantarflexes.",
  "rectus-femoris": "The rectus femoris is stretched as the knee flexes (antagonist) but contracts as a prime mover during hip flexion, since it crosses both joints.",
  "vastus-lateralis": "The vastus lateralis lengthens and eccentrically controls knee flexion; it is the primary extensor antagonist you see highlighted in blue during flexion.",
  "vastus-medialis": "The vastus medialis lengthens during knee flexion and provides the medial stabilizing pull on the patella during extension.",
  soleus: "The soleus plantarflexes the ankle regardless of knee position and is stretched during dorsiflexion.",
  "tibialis-anterior": "The tibialis anterior contracts during dorsiflexion and is stretched as the ankle plantarflexes.",
  achilles: "The Achilles tendon tightens under load during dorsiflexion and transmits calf force into the calcaneus during plantarflexion; it also shortens slightly when the knee flexes.",
  deltoid: "The deltoid is the prime mover of shoulder abduction, assisted by the rotator cuff; during flexion its anterior fibers dominate. Its distal half follows the humerus while the origin stays anchored to the scapula and clavicle.",
  "rotator-cuff": "The rotator cuff compresses the humeral head into the glenoid throughout abduction and flexion, steering the ball in the socket while the deltoid provides power.",
  "coracoclavicular-ligament": "The coracoclavicular ligament couples the scapula to the clavicle: as the clavicle elevates at the sternoclavicular joint, the ligament transmits that motion into scapular upward rotation.",
  "glenohumeral-ligaments": "The glenohumeral ligaments are loose in mid-range and tighten near end-range abduction and rotation, acting as passive restraints at the anterior capsule.",
  "biceps-tendon": "The long head of the biceps tendon slides in the bicipital groove as the shoulder elevates and is tensioned when elbow flexion combines with shoulder flexion.",
  "biceps-muscle": "The biceps brachii shortens and bulges during elbow flexion; because it crosses the shoulder, its proximal end is also influenced by shoulder position. Watch the belly contract as flexion increases.",
  "triceps-brachii": "The triceps is the elbow extension agonist: it lengthens and controls elbow flexion eccentrically, while its long head is also affected by shoulder position.",
  brachioradialis: "The brachioradialis assists elbow flexion especially in mid-pronation, and its humeral origin stays pinned to the lateral supracondylar ridge as the forearm rotates.",
  "pectoralis-major": "The pectoralis major is a powerful shoulder flexor and adductor; its humeral insertion follows the arm while its sternal origin stays fixed to the trunk.",
  "latissimus-dorsi": "The latissimus dorsi extends and adducts the shoulder: it lengthens as the arm elevates overhead and is a key abduction antagonist.",
  trapezius: "The trapezius upwardly rotates the scapula in synergy with the serratus anterior during arm elevation, forming the scapular half of the scapulohumeral rhythm.",
  "serratus-anterior": "The serratus anterior protracts and upwardly rotates the scapula, keeping it glued to the thoracic wall as the arm elevates.",
  "flexor-carpi-radialis": "The flexor carpi radialis is a prime wrist flexor; its humeral origin stays fixed at the medial epicondyle while the distal tendon crosses the wrist.",
  "flexor-digitorum-superficialis": "The flexor digitorum superficialis flexes the wrist and fingers, lengthening across the dorsum of the wrist during extension.",
  "extensor-carpi-radialis-longus": "The extensor carpi radialis longus is a prime wrist extensor, stretching across the flexed wrist and shortening during extension.",
  "extensor-digitorum": "The extensor digitorum extends the fingers and assists wrist extension; it is tensioned when the wrist flexes.",
  "gluteus-medius": "The gluteus medius is the prime hip abductor and the key pelvic stabilizer during single-leg stance.",
  "gluteus-minimus": "The gluteus minimus assists the gluteus medius in abduction and internal rotation of the hip.",
  "gluteus-maximus": "The gluteus maximus is the powerful hip extensor, lengthening as the hip flexes forward.",
  "adductor-longus": "The adductor longus adducts and assists hip flexion; it is stretched during wide hip abduction.",
  "adductor-magnus": "The adductor magnus resists abduction and extends the hip from a flexed position.",
  "atfl": "The anterior talofibular ligament is the most commonly injured ankle ligament: it tightens in plantarflexion-inversion and slackens in dorsiflexion.",
  cfl: "The calcaneofibular ligament stays tensioned through most of the ankle range and resists inversion of the calcaneus.",
  ptfl: "The posterior talofibular ligament is the strongest lateral ankle ligament, tightening in dorsiflexion.",
  "deltoid-ligament": "The deltoid ligament fans from the medial malleolus into the talus and calcaneus, resisting eversion across the medial ankle.",
  sternocleidomastoid: "Each sternocleidomastoid rotates the head to the opposite side: turning left activates the right SCM and lengthens the left. Rotate the neck and watch them trade roles.",
  supraspinatus: "During shoulder abduction the supraspinatus initiates the first thirty degrees of elevation and tension rises through its tendon as it passes beneath the acromion.",
  infraspinatus: "During shoulder movement the infraspinatus externally rotates the humeral head and provides posterior compression, lengthening as the shoulder internally rotates.",
  "teres-minor": "The teres minor assists infraspinatus in external rotation and helps seat the humeral head during elevation.",
  subscapularis: "The subscapularis internally rotates the humerus and forms the anterior cuff wall, tightening across the joint as the arm externally rotates.",
  "teres-major": "The teres major adducts and extends the shoulder, stretching as the arm rises into abduction and forward flexion.",
  "pectoralis-minor": "The pectoralis minor protracts the coracoid process during forward reaching and lengthens as the scapula upwardly rotates in elevation.",
  iliopsoas: "During hip flexion the iliopsoas contracts as the prime mover lifting the thigh, and stretches posteriorly during hip extension and lunging.",
  piriformis: "The piriformis externally rotates the extended hip and lengthens in flexion, where its function shifts toward abduction.",
  sartorius: "The sartorius flexes both hip and knee, shortening during cross-legged postures and stretching when the hip extends with the knee straight.",
  "tensor-fasciae-latae": "The tensor fasciae latae tensions the iliotibial band during hip flexion and abduction, stabilizing the lateral knee in single-leg stance.",
  aorta: "The aorta does not deform with joint movement; it distributes pulsatile systemic flow from the heart to all arterial branches.",
  "femoral-artery": "The femoral artery pulses within the femoral triangle and is gently compressed against the femoral head during forceful hip flexion.",
  "popliteal-artery": "The popliteal artery passes deep behind the knee and is gently stretched taut in full extension and slackened in deep flexion.",
  "brachial-artery": "The brachial artery courses medially along the humerus and becomes palpable in the cubital fossa during elbow extension.",
  "radial-artery": "The radial artery runs along the lateral forearm; wrist extension straightens its course where the pulse is palpated.",

};

export function getMovementBehaviorNote(baseId: string): string | null {
  return MOVEMENT_BEHAVIOR_NOTES[baseId] ?? null;
}

const CLINICAL_NOTES: Record<string, { title: string; summary: string }[]> = {
  acl: [
    { title: "ACL tear", summary: "One of the most common serious knee injuries, typically from non-contact pivoting or sudden deceleration. Presents with a pop, rapid swelling, and instability; often requires reconstruction in active patients." },
  ],
  pcl: [
    { title: "PCL injury (dashboard injury)", summary: "Usually caused by a posteriorly directed blow to the proximal tibia — classically the knee striking the dashboard. Often managed non-operatively unless combined with other ligament damage." },
  ],
  mcl: [
    { title: "MCL sprain", summary: "Results from valgus stress to the knee, common in contact sports. Graded I–III; most isolated injuries heal with bracing and rehabilitation." },
  ],
  lcl: [
    { title: "LCL sprain", summary: "Caused by varus stress; far less common than MCL injury. High-grade tears are frequently associated with posterolateral corner injuries that may need surgery." },
  ],
  meniscus: [
    { title: "Meniscal tear", summary: "Traumatic tears occur with twisting on a loaded knee; degenerative tears are common with age. Joint line pain, catching, and locking are classic symptoms." },
  ],
  "patellar-ligament": [
    { title: "Patellar tendinopathy (jumper's knee)", summary: "Overuse injury of the patellar tendon at its patellar attachment, common in jumping sports. Presents with anterior knee pain aggravated by loading the extensor mechanism." },
    { title: "Patellofemoral pain", summary: "Anterior knee pain related to patellar tracking and extensor loading, often aggravated by stairs, squatting, or prolonged sitting." },
  ],
  "patellar-tendon": [
    { title: "Patellar tendinopathy (jumper's knee)", summary: "Overuse injury of the patellar tendon at its patellar attachment, common in jumping sports. Presents with anterior knee pain aggravated by loading the extensor mechanism." },
  ],
  patella: [
    { title: "Patellofemoral pain syndrome", summary: "Pain around or behind the patella related to tracking, alignment, or overload; aggravated by stairs, squats, and prolonged sitting." },
  ],
  "rotator-cuff": [
    { title: "Rotator cuff impingement & tear", summary: "The cuff can be compressed under the acromion during overhead motion, causing impingement pain. Degenerative or traumatic tears produce weakness in abduction and external rotation." },
  ],
  "glenohumeral-ligaments": [
    { title: "Anterior shoulder instability / Bankart lesion", summary: "Anterior dislocation can tear the anterior inferior glenohumeral ligament complex and labrum, leading to recurrent instability, especially in young athletes." },
  ],
  "coracoclavicular-ligament": [
    { title: "AC joint separation", summary: "A fall onto the shoulder can rupture the acromioclavicular and coracoclavicular ligaments, producing a visible step-off deformity graded I–VI by severity." },
  ],
  "biceps-tendon": [
    { title: "Biceps tendinopathy", summary: "Overuse irritation of the long head of the biceps tendon in the bicipital groove, causing anterior shoulder pain worse with lifting and overhead activity." },
  ],
  "biceps-muscle": [
    { title: "Biceps tendinopathy", summary: "Overuse irritation of the long head of the biceps tendon in the bicipital groove, causing anterior shoulder pain worse with lifting and overhead activity." },
  ],
  brachioradialis: [
    { title: "Lateral epicondylitis (tennis elbow)", summary: "Overuse degeneration of the common extensor origin at the lateral epicondyle, producing pain with gripping and wrist extension." },
  ],
  "extensor-carpi-radialis-longus": [
    { title: "Lateral epicondylitis (tennis elbow)", summary: "Overuse degeneration of the common extensor origin at the lateral epicondyle, producing pain with gripping and wrist extension." },
  ],
  "extensor-carpi-radialis-brevis": [
    { title: "Lateral epicondylitis (tennis elbow)", summary: "The extensor carpi radialis brevis origin is the structure most consistently implicated in tennis elbow." },
  ],
  "flexor-carpi-radialis": [
    { title: "Medial epicondylitis (golfer's elbow)", summary: "Overuse degeneration of the common flexor origin at the medial epicondyle, causing pain with wrist flexion and gripping." },
    { title: "Wrist flexor strain", summary: "Repetitive flexion-loading can strain the wrist flexors, presenting as volar wrist pain aggravated by resisted flexion." },
  ],
  "flexor-digitorum-superficialis": [
    { title: "Medial epicondylitis (golfer's elbow)", summary: "Overuse degeneration of the common flexor origin at the medial epicondyle, causing pain with wrist flexion and gripping." },
  ],
  "gluteus-medius": [
    { title: "Hip abductor weakness / Trendelenburg gait", summary: "Weakness or tearing of the gluteus medius causes the pelvis to drop toward the opposite side during single-leg stance — the Trendelenburg sign — often implicated in lateral hip pain." },
  ],
  "gluteus-minimus": [
    { title: "Hip abductor weakness / Trendelenburg gait", summary: "Weakness or tearing of the hip abductors causes the pelvis to drop toward the opposite side during single-leg stance." },
  ],
  atfl: [
    { title: "Lateral ankle sprain / ATFL tear", summary: "The most common ankle ligament injury, occurring with inversion in plantarflexion. The ATFL is injured first, followed by the CFL in more severe sprains." },
  ],
  cfl: [
    { title: "Lateral ankle sprain", summary: "The CFL is the second ligament injured in inversion sprains; combined ATFL–CFL injury indicates a higher-grade sprain with longer recovery." },
  ],
  achilles: [
    { title: "Achilles tendinopathy", summary: "Overuse degeneration of the mid-portion or insertion of the Achilles tendon, common in runners; presents with morning stiffness and activity-related pain." },
    { title: "Achilles rupture", summary: "Sudden dorsiflexion or push-off can rupture the tendon, classically feeling like a kick to the calf with loss of plantarflexion power." },
  ],
  gastrocnemius: [
    { title: "Calf strain", summary: "Sudden acceleration or overstretch can tear the medial gastrocnemius ('tennis leg'), producing sharp calf pain and difficulty pushing off." },
  ],
  sternocleidomastoid: [
    { title: "Cervical strain / torticollis", summary: "Acute spasm or strain of the SCM and cervical muscles can lock the head in rotation and lateral flexion (wry neck), usually resolving with conservative care." },
  ],
  supraspinatus: [{ title: "Supraspinatus impingement & tear", summary: "The most commonly torn cuff tendon; repetitive compression beneath the acromion causes painful arc syndrome and degenerative tears." }],
  infraspinatus: [{ title: "Infraspinatus tendinopathy", summary: "Posterior cuff overload in throwing athletes produces posterior shoulder pain and weakened external rotation." }],
  subscapularis: [{ title: "Subscapularis tear", summary: "Anterior cuff tears weaken internal rotation and may accompany biceps pulley instability after trauma." }],
  "teres-major": [{ title: "Teres major strain", summary: "Forceful eccentric loading in throwing or pulling can strain the teres major near its humeral insertion." }],
  iliopsoas: [{ title: "Iliopsoas strain & snapping hip", summary: "Hip flexor strains occur in sprinting and kicking; the tendon may snap audibly over the anterior hip capsule in snapping hip syndrome." }],
  piriformis: [{ title: "Piriformis syndrome", summary: "Deep gluteal pain with sciatica-like radiation can occur when the piriformis irritates the adjacent sciatic nerve." }],
  sartorius: [{ title: "Sartorius & ASIS avulsion", summary: "Adolescent athletes can avulse the anterior superior iliac spine apophysis where the sartorius originates during sprinting." }],
  "tensor-fasciae-latae": [{ title: "Iliotibial band syndrome", summary: "TFL over-tension contributes to lateral knee pain in runners as the iliotibial band compresses the lateral femoral epicondyle." }],
  aorta: [{ title: "Aortic aneurysm", summary: "Pathological dilation of the aortic wall, most often abdominal, risks rupture and is monitored by diameter on imaging." }],
  "femoral-artery": [{ title: "Femoral artery access complications", summary: "The femoral artery is the standard catheterization access site; pseudoaneurysm and hematoma are recognized puncture complications." }],
  "popliteal-artery": [{ title: "Popliteal artery entrapment", summary: "An aberrant medial gastrocnemius head can compress the artery during exercise, causing claudication in young athletes." }],
  "brachial-artery": [{ title: "Brachial artery injury", summary: "Supracondylar humerus fractures in children can injure the brachial artery, threatening forearm perfusion." }],
  "radial-artery": [{ title: "Radial artery catheterization", summary: "The radial artery is the preferred wrist access for coronary procedures because the dual palmar blood supply protects the hand." }],

};

export function getClinicalNotes(baseId: string): { title: string; summary: string }[] {
  return CLINICAL_NOTES[baseId] ?? [];
}

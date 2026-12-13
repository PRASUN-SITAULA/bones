import { Html, Line } from "@react-three/drei";
import * as THREE from "three";
import { JOINT_MOVEMENTS } from "@/features/anatomy/data/mock-movements";
import {
  LEFT_JOINT_PIVOTS,
  mirrorX,
  transformWorldPointForSegment,
  type JointId,
  type KinematicSegment,
} from "@/features/anatomy/scene/joint-kinematics";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

interface RomPlaneSpec {
  pivotSegment: KinematicSegment | "static";
  zeroDir: Vec3;
  sweepDir: Vec3;
  radius: number;
}

const ROM_PLANES: Record<JointId, RomPlaneSpec> = {
  knee: { pivotSegment: "left-thigh", zeroDir: [0, -1, 0], sweepDir: [0, 0, -1], radius: 0.3 },
  shoulder: { pivotSegment: "left-scapula", zeroDir: [0, -1, 0], sweepDir: [1, 0, 0], radius: 0.3 },
  "shoulder-flexion": { pivotSegment: "left-scapula", zeroDir: [0, -1, 0], sweepDir: [0, 0, 1], radius: 0.3 },
  elbow: { pivotSegment: "left-upper-arm", zeroDir: [0, -1, 0], sweepDir: [0, 0, 1], radius: 0.24 },
  wrist: { pivotSegment: "left-forearm", zeroDir: [0, -1, 0], sweepDir: [0, 0, 1], radius: 0.18 },
  hip: { pivotSegment: "static", zeroDir: [0, -1, 0], sweepDir: [0, 0, 1], radius: 0.32 },
  "hip-abduction": { pivotSegment: "static", zeroDir: [0, -1, 0], sweepDir: [1, 0, 0], radius: 0.32 },
  ankle: { pivotSegment: "left-lower-leg", zeroDir: [0, 0, 1], sweepDir: [0, -1, 0], radius: 0.2 },
  neck: { pivotSegment: "static", zeroDir: [0, 0, 1], sweepDir: [1, 0, 0], radius: 0.2 },
};

function pivotFor(joint: JointId): Vec3 {
  return LEFT_JOINT_PIVOTS[joint];
}

function arcPoints(center: Vec3, spec: RomPlaneSpec, fromDeg: number, toDeg: number, segments: number): THREE.Vector3[] {
  const zero = new THREE.Vector3(...spec.zeroDir).normalize();
  const sweep = new THREE.Vector3(...spec.sweepDir).normalize();
  const points: THREE.Vector3[] = [];
  for (let index = 0; index <= segments; index += 1) {
    const angleDeg = fromDeg + ((toDeg - fromDeg) * index) / segments;
    const rad = (angleDeg * Math.PI) / 180;
    const direction = new THREE.Vector3()
      .copy(zero)
      .multiplyScalar(Math.cos(rad))
      .addScaledVector(sweep, Math.sin(rad));
    points.push(new THREE.Vector3(
      center[0] + direction.x * spec.radius,
      center[1] + direction.y * spec.radius,
      center[2] + direction.z * spec.radius,
    ));
  }
  return points;
}

function rightSegmentFor(segment: KinematicSegment | "static"): KinematicSegment | "static" {
  if (segment.startsWith("left-")) return `right-${segment.slice("left-".length)}` as KinematicSegment;
  return segment;
}

export function JointRomGuide() {
  const showRomGuide = useAnatomyViewerStore((state) => state.showRomGuide);
  const activeJoint = useAnatomyViewerStore((state) => state.activeJoint);
  const jointAngles = useAnatomyViewerStore((state) => state.jointAngles);
  const articulationSide = useAnatomyViewerStore((state) => state.articulationSide);

  if (!showRomGuide) return null;

  const mirrored = articulationSide === "right";
  const movement = JOINT_MOVEMENTS[activeJoint];
  const baseSpec = ROM_PLANES[activeJoint];
  const spec: RomPlaneSpec = mirrored
    ? {
      ...baseSpec,
      pivotSegment: rightSegmentFor(baseSpec.pivotSegment),
      zeroDir: [-baseSpec.zeroDir[0], baseSpec.zeroDir[1], baseSpec.zeroDir[2]],
      sweepDir: [-baseSpec.sweepDir[0], baseSpec.sweepDir[1], baseSpec.sweepDir[2]],
    }
    : baseSpec;
  const pivot = mirrored ? mirrorX(pivotFor(activeJoint)) : pivotFor(activeJoint);
  const center = spec.pivotSegment === "static"
    ? pivot
    : transformWorldPointForSegment(pivot, spec.pivotSegment, jointAngles, articulationSide);
  const currentAngle = jointAngles[activeJoint];

  const romArc = arcPoints(center, spec, movement.minAngle, movement.maxAngle, 28);
  const sweptArc = Math.abs(currentAngle) >= 1
    ? arcPoints(center, spec, 0, currentAngle, Math.max(4, Math.round(Math.abs(currentAngle) / 4)))
    : null;
  const zeroRay = [new THREE.Vector3(...center), ...arcPoints(center, { ...spec, radius: spec.radius * 1.12 }, 0, 0, 1).slice(0, 1)];
  const needleTip = arcPoints(center, { ...spec, radius: spec.radius * 1.12 }, currentAngle, currentAngle, 1)[0];
  const needleRay = [new THREE.Vector3(...center), needleTip];
  const midAngle = currentAngle / 2;
  const labelPoint = Math.abs(currentAngle) >= 1
    ? arcPoints(center, { ...spec, radius: spec.radius * 1.32 }, midAngle, midAngle, 1)[0]
    : arcPoints(center, { ...spec, radius: spec.radius * 1.32 }, movement.maxAngle * 0.5, movement.maxAngle * 0.5, 1)[0];

  return (
    <group name="joint-rom-guide">
      <Line points={romArc} color="#64748B" lineWidth={1.5} dashed dashScale={12} />
      {sweptArc ? <Line points={sweptArc} color="#65B8FF" lineWidth={2.8} /> : null}
      <Line points={zeroRay} color="#475569" lineWidth={1.2} />
      <Line points={needleRay} color="#65B8FF" lineWidth={2} />
      <mesh position={center}>
        <sphereGeometry args={[0.014, 14, 10]} />
        <meshBasicMaterial color="#65B8FF" depthWrite={false} transparent opacity={0.9} />
      </mesh>
      <mesh position={center}>
        <torusGeometry args={[0.035, 0.0035, 8, 28]} />
        <meshBasicMaterial color="#65B8FF" depthWrite={false} transparent opacity={0.5} />
      </mesh>
      <Html position={labelPoint} center zIndexRange={[32, 0]}>
        <div className="pointer-events-none rounded-md border border-border bg-background/85 px-1.5 py-0.5 font-heading text-[10px] whitespace-nowrap text-foreground shadow-sm backdrop-blur">
          {Math.round(currentAngle)}° <span className="text-muted-foreground">({movement.minAngle}°–{movement.maxAngle}°)</span>
        </div>
      </Html>
    </group>
  );
}

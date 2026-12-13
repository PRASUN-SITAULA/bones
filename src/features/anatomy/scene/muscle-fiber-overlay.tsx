import { Html, Line } from "@react-three/drei";
import { anchorForStructure } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { getMuscleFiberSpec } from "@/features/anatomy/data/muscle-fibers";
import {
  segmentForStructureId,
  transformWorldPointForSegment,
} from "@/features/anatomy/scene/joint-kinematics";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { Vec3 } from "@/features/anatomy/types/anatomy";

function toVector(point: Vec3): [number, number, number] {
  return [point[0], point[1], point[2]];
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len < 1e-6 ? [0, 1, 0] : scale(a, 1 / len);
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function lerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rotateAboutAxis(direction: Vec3, axis: Vec3, angleRad: number): Vec3 {
  const unit = normalize(axis);
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const term1 = scale(direction, cos);
  const term2 = scale(cross(unit, direction), sin);
  const term3 = scale(unit, (unit[0] * direction[0] + unit[1] * direction[1] + unit[2] * direction[2]) * (1 - cos));
  return add(add(term1, term2), term3);
}

export function MuscleFiberOverlay() {
  const showMuscleFibers = useAnatomyViewerStore((state) => state.showMuscleFibers);
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const jointAngles = useAnatomyViewerStore((state) => state.jointAngles);
  const articulationSide = useAnatomyViewerStore((state) => state.articulationSide);

  if (!showMuscleFibers || selectedIds.length === 0) return null;
  const structure = structureById.get(selectedIds[0]);
  if (!structure || structure.type !== "muscle") return null;

  const spec = getMuscleFiberSpec(structure.id);

  let origin: Vec3;
  let insertion: Vec3;
  const attachments = structure.attachmentPoints ?? [];
  const originPoint = attachments.find((point) => point.kind === "origin");
  const insertionPoint = attachments.find((point) => point.kind === "insertion");
  if (originPoint && insertionPoint) {
    origin = transformWorldPointForSegment(originPoint.position, segmentForStructureId(originPoint.structureId), jointAngles, articulationSide);
    insertion = transformWorldPointForSegment(insertionPoint.position, segmentForStructureId(insertionPoint.structureId), jointAngles, articulationSide);
  } else {
    const center = transformWorldPointForSegment(anchorForStructure(structure), segmentForStructureId(structure.id), jointAngles, articulationSide);
    origin = add(center, [0, 0.14, 0]);
    insertion = add(center, [0, -0.14, 0]);
  }

  const axis = sub(insertion, origin);
  const span = length(axis);
  if (span < 0.02) return null;
  const lineDir = normalize(axis);
  let lateral = normalize(cross(lineDir, [0, 0, 1]));
  if (length(cross(lineDir, [0, 0, 1])) < 0.1) {
    lateral = normalize(cross(lineDir, [1, 0, 0]));
  }
  const pennationRad = (spec.pennationDeg * Math.PI) / 180;
  const fiberCount = spec.architecture === "multipennate" ? 7 : spec.architecture === "convergent" ? 6 : 5;
  const bellyWidth = Math.min(0.075, span * 0.16);
  const center = lerp(origin, insertion, 0.5);

  const lines: { key: string; points: [number, number, number][] }[] = [];
  for (let index = 0; index < fiberCount; index += 1) {
    const fraction = index / (fiberCount - 1);
    const lateralOffset = (fraction - 0.5) * 2 * bellyWidth;

    if (spec.architecture === "convergent") {
      const start = add(origin, scale(lateral, lateralOffset * 2.3));
      const end = add(insertion, scale(lateral, lateralOffset * 0.25));
      lines.push({ key: `fan-${index}`, points: [toVector(start), toVector(end)] });
      continue;
    }

    if (spec.architecture === "bipennate" || spec.architecture === "multipennate") {
      const chevrons: [number, number, number][] = [];
      const chevronCount = spec.architecture === "multipennate" ? 3 : 2;
      for (let chevron = 0; chevron < chevronCount; chevron += 1) {
        const t0 = chevron / chevronCount;
        const t1 = (chevron + 0.5) / chevronCount;
        const t2 = (chevron + 1) / chevronCount;
        const spineStart = lerp(origin, insertion, t0);
        const spineMid = lerp(origin, insertion, t1);
        const spineEnd = lerp(origin, insertion, t2);
        const featherLen = span / chevronCount * 0.5;
        for (const sign of [-1, 1]) {
          const dir = rotateAboutAxis(lineDir, lateral, sign * pennationRad);
          const tip = add(spineMid, scale(lateral, sign * (bellyWidth + lateralOffset * 0.4)));
          const from = add(tip, scale(dir, -featherLen * 0.5));
          const to = add(tip, scale(dir, featherLen * 0.5));
          lines.push({ key: `chev-${index}-${chevron}-${sign}`, points: [toVector(from), toVector(to)] });
        }
        if (chevron === 0) chevrons.push(toVector(spineStart));
        chevrons.push(toVector(spineEnd));
      }
      lines.push({ key: `spine-${index}`, points: chevrons });
      continue;
    }

    const tilted = rotateAboutAxis(lineDir, lateral, spec.architecture === "unipennate" ? pennationRad : pennationRad * 0.4);
    const midline = lerp(origin, insertion, 0.5);
    const centerOffset = add(midline, scale(lateral, lateralOffset));
    const halfLen = span * (spec.architecture === "unipennate" ? 0.42 : 0.46);
    const start = add(centerOffset, scale(tilted, -halfLen));
    const end = add(centerOffset, scale(tilted, halfLen));
    lines.push({ key: `fiber-${index}`, points: [toVector(start), toVector(end)] });
  }

  return (
    <group name="muscle-fiber-overlay">
      {lines.map((line) => (
        <Line key={line.key} points={line.points} color="#FBBF24" lineWidth={2} transparent opacity={0.92} />
      ))}
      <Line points={[toVector(origin), toVector(insertion)]} color="#94A3B8" lineWidth={1} dashed dashScale={18} transparent opacity={0.6} />
      <Html position={toVector(add(center, scale(lateral, bellyWidth + 0.09)))} center zIndexRange={[32, 0]}>
        <div className="pointer-events-none rounded-md border border-border bg-background/85 px-1.5 py-0.5 font-heading text-[10px] whitespace-nowrap text-foreground shadow-sm backdrop-blur">
          {spec.architecture} · ~{spec.pennationDeg}° pennation
        </div>
      </Html>
    </group>
  );
}

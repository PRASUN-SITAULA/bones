import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh } from "@react-three/drei";
import * as THREE from "three";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { createConnectiveTissueMaterial, LIGAMENT_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/connective-tissue-material";
import {
  LEFT_JOINT_PIVOTS,
  rotatePointAroundX,
  smoothstep,
  transformGlenohumeralPoint,
  transformHipPoint,
  transformKneePoint,
  transformWorldPointForSegment,
  transformWorldScapulaPoint,
  type JointId,
} from "@/features/anatomy/scene/joint-kinematics";
import { applyBiomechanicsOverlayToEntries, biomechanicsAnglesChanged, createOverlayAngleTracker } from "@/features/anatomy/scene/biomechanics-overlay";
import { anatomyIdFromObject, applyRealMeshPresentation, type RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { StructureSide, Vec3 } from "@/features/anatomy/types/anatomy";

export const SCHEMATIC_JOINT_LIGAMENT_BASE_IDS = new Set([
  "coracoclavicular-ligament",
  "glenohumeral-ligaments",
  "deltoid-ligament",
  "atfl",
  "cfl",
  "ptfl",
]);

interface LigamentBandSpec {
  from: Vec3;
  mid: Vec3;
  to: Vec3;
  startWidth: number;
  midWidth: number;
  endWidth: number;
  thickness: number;
}

const BAND_SPECS: Record<string, LigamentBandSpec[]> = {
  "coracoclavicular-ligament": [
    { from: [0.367, 2.734, -0.141], mid: [0.386, 2.700, -0.108], to: [0.405, 2.665, -0.075], startWidth: 0.036, midWidth: 0.022, endWidth: 0.028, thickness: 0.014 },
    { from: [0.426, 2.735, -0.157], mid: [0.424, 2.709, -0.102], to: [0.422, 2.683, -0.048], startWidth: 0.034, midWidth: 0.026, endWidth: 0.028, thickness: 0.013 },
  ],
  "glenohumeral-ligaments": [
    { from: [0.440, 2.665, -0.072], mid: [0.475, 2.652, -0.046], to: [0.503, 2.629, -0.049], startWidth: 0.022, midWidth: 0.016, endWidth: 0.020, thickness: 0.009 },
    { from: [0.446, 2.610, -0.098], mid: [0.495, 2.595, -0.062], to: [0.535, 2.570, -0.066], startWidth: 0.026, midWidth: 0.020, endWidth: 0.024, thickness: 0.009 },
    { from: [0.448, 2.565, -0.118], mid: [0.495, 2.525, -0.084], to: [0.537, 2.505, -0.080], startWidth: 0.030, midWidth: 0.024, endWidth: 0.028, thickness: 0.010 },
  ],
  "deltoid-ligament": [
    { from: [0.152, -1.485, -0.082], mid: [0.162, -1.515, -0.055], to: [0.190, -1.541, -0.032], startWidth: 0.024, midWidth: 0.022, endWidth: 0.028, thickness: 0.009 },
    { from: [0.149, -1.488, -0.098], mid: [0.156, -1.536, -0.100], to: [0.186, -1.583, -0.103], startWidth: 0.026, midWidth: 0.024, endWidth: 0.030, thickness: 0.010 },
    { from: [0.152, -1.489, -0.112], mid: [0.162, -1.524, -0.125], to: [0.184, -1.555, -0.136], startWidth: 0.024, midWidth: 0.022, endWidth: 0.026, thickness: 0.010 },
  ],
  atfl: [
    { from: [0.305, -1.522, -0.113], mid: [0.296, -1.536, -0.075], to: [0.267, -1.549, -0.042], startWidth: 0.024, midWidth: 0.020, endWidth: 0.022, thickness: 0.008 },
  ],
  cfl: [
    { from: [0.301, -1.545, -0.155], mid: [0.302, -1.578, -0.149], to: [0.284, -1.610, -0.141], startWidth: 0.018, midWidth: 0.015, endWidth: 0.018, thickness: 0.010 },
  ],
  ptfl: [
    { from: [0.298, -1.546, -0.171], mid: [0.284, -1.554, -0.168], to: [0.263, -1.560, -0.149], startWidth: 0.022, midWidth: 0.018, endWidth: 0.020, thickness: 0.010 },
  ],
};

function mirrorX(point: Vec3): Vec3 {
  return [-point[0], point[1], point[2]];
}

function widthAt(spec: LigamentBandSpec, t: number) {
  if (t <= 0.5) {
    const k = 0.5 - 0.5 * Math.cos((t / 0.5) * Math.PI);
    return spec.startWidth + (spec.midWidth - spec.startWidth) * k;
  }
  const k = 0.5 - 0.5 * Math.cos(((t - 0.5) / 0.5) * Math.PI);
  return spec.midWidth + (spec.endWidth - spec.midWidth) * k;
}

function createLigamentGeometry(bands: LigamentBandSpec[], side: StructureSide): { geometry: THREE.BufferGeometry; longitudinalT: Float32Array } {
  const steps = 12;
  const radialSegments = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const longitudinal: number[] = [];

  for (const band of bands) {
    const points = side === "right"
      ? [mirrorX(band.from), mirrorX(band.mid), mirrorX(band.to)]
      : [band.from, band.mid, band.to];
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const ringCount = steps + 1;
    const bandStart = positions.length / 3;

    for (let section = 0; section < ringCount; section += 1) {
      const t = section / steps;
      const center = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const reference = Math.abs(tangent.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(tangent, reference).normalize();
      const v = new THREE.Vector3().crossVectors(tangent, u).normalize();
      const width = widthAt(band, t) * 0.5;
      const thickness = band.thickness * (0.85 + 0.15 * Math.cos((t - 0.5) * Math.PI)) * 0.5;

      for (let ringIndex = 0; ringIndex < radialSegments; ringIndex += 1) {
        const angle = (ringIndex / radialSegments) * Math.PI * 2;
        const offsetU = Math.cos(angle) * width;
        const offsetV = Math.sin(angle) * thickness;
        positions.push(
          center.x + u.x * offsetU + v.x * offsetV,
          center.y + u.y * offsetU + v.y * offsetV,
          center.z + u.z * offsetU + v.z * offsetV,
        );
        uvs.push(ringIndex / radialSegments, t);
        longitudinal.push(t);
      }
    }

    for (let section = 0; section < steps; section += 1) {
      const ringA = bandStart + section * radialSegments;
      const ringB = bandStart + (section + 1) * radialSegments;
      for (let ringIndex = 0; ringIndex < radialSegments; ringIndex += 1) {
        const next = (ringIndex + 1) % radialSegments;
        indices.push(ringA + ringIndex, ringB + ringIndex, ringB + next);
        indices.push(ringA + ringIndex, ringB + next, ringA + next);
      }
    }

    const bottomCenter = positions.length / 3;
    const bottomPoint = curve.getPoint(0);
    positions.push(bottomPoint.x, bottomPoint.y, bottomPoint.z);
    uvs.push(0.5, 0);
    longitudinal.push(0);
    const topCenter = positions.length / 3;
    const topPoint = curve.getPoint(1);
    positions.push(topPoint.x, topPoint.y, topPoint.z);
    uvs.push(0.5, 1);
    longitudinal.push(1);

    const firstRing = bandStart;
    const lastRing = bandStart + steps * radialSegments;
    for (let ringIndex = 0; ringIndex < radialSegments; ringIndex += 1) {
      const next = (ringIndex + 1) % radialSegments;
      indices.push(bottomCenter, firstRing + next, firstRing + ringIndex);
      indices.push(topCenter, lastRing + ringIndex, lastRing + next);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, longitudinalT: new Float32Array(longitudinal) };
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

interface LigamentDeformation {
  entry: RealMeshEntry;
  attribute: THREE.BufferAttribute;
  basePositions: Float32Array;
  longitudinalT: Float32Array;
  lastA: number;
  lastB: number;
  lastC: number;
}

function deformLigament(deformation: LigamentDeformation, angles: Record<JointId, number>) {
  const id = deformation.entry.structure.id;
  const isShoulder = id === "coracoclavicular-ligament-left" || id === "glenohumeral-ligaments-left";
  const angleA = isShoulder ? angles.shoulder : angles.ankle;
  const angleB = isShoulder ? angles["shoulder-flexion"] : angles.knee;
  const angleC = isShoulder ? 0 : angles.hip + angles["hip-abduction"] * 1000;
  if (
    Math.abs(angleA - deformation.lastA) < 0.01
    && Math.abs(angleB - deformation.lastB) < 0.01
    && Math.abs(angleC - deformation.lastC) < 0.01
  ) return;
  deformation.lastA = angleA;
  deformation.lastB = angleB;
  deformation.lastC = angleC;

  const positions = deformation.attribute.array;
  if (!(positions instanceof Float32Array)) return;
  const base = deformation.basePositions;
  const ts = deformation.longitudinalT;

  for (let index = 0; index < base.length; index += 3) {
    const point: Vec3 = [base[index], base[index + 1], base[index + 2]];
    const t = ts[index / 3];
    const w = smoothstep(0.08, 0.92, t);
    let transformed: Vec3 = point;
    if (id === "coracoclavicular-ligament-left") {
      const clavP = transformWorldPointForSegment(point, "left-clavicle", angles);
      const scapP = transformWorldPointForSegment(point, "left-scapula", angles);
      transformed = lerpVec3(clavP, scapP, w);
    } else if (id === "glenohumeral-ligaments-left") {
      const inScapula = transformGlenohumeralPoint(point, w, angles.shoulder, angles["shoulder-flexion"]);
      transformed = transformWorldScapulaPoint(inScapula, 1, angles.shoulder, angles["shoulder-flexion"]);
    } else {
      const ankleRot = rotatePointAroundX(point, LEFT_JOINT_PIVOTS.ankle, ((angles.ankle * Math.PI) / 180) * w);
      const afterKnee = transformKneePoint(ankleRot, 1, angles.knee);
      transformed = transformHipPoint(afterKnee, angles);
    }
    positions[index] = transformed[0];
    positions[index + 1] = transformed[1];
    positions[index + 2] = transformed[2];
  }
  deformation.attribute.needsUpdate = true;
  deformation.entry.mesh.geometry.computeVertexNormals();
  (deformation.entry.mesh.geometry as THREE.BufferGeometry & { boundsTree?: { refit: () => void } }).boundsTree?.refit();
}

interface SchematicLigamentEntry extends RealMeshEntry {
  deformation?: LigamentDeformation;
}

export function SchematicJointLigaments() {
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setHoveredId = useAnatomyViewerStore((state) => state.setHoveredId);
  const entries = useMemo(() => {
    const result: SchematicLigamentEntry[] = [];
    for (const side of ["left", "right"] as const) {
      for (const baseId of SCHEMATIC_JOINT_LIGAMENT_BASE_IDS) {
        const id = `${baseId}-${side}`;
        const structure = structureById.get(id);
        const specs = BAND_SPECS[baseId];
        if (!structure || !specs) continue;
        const { geometry, longitudinalT } = createLigamentGeometry(specs, side);
        const material = createConnectiveTissueMaterial("ligament");
        material.side = THREE.DoubleSide;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.anatomyId = id;
        mesh.name = `schematic-${id}`;
        const entry: SchematicLigamentEntry = { mesh, material, structure, naturalBaseColor: LIGAMENT_NATURAL_BASE_COLOR };
        if (side === "left") {
          const attribute = geometry.getAttribute("position");
          if (attribute instanceof THREE.BufferAttribute && attribute.array instanceof Float32Array) {
            entry.deformation = {
              entry,
              attribute,
              basePositions: new Float32Array(attribute.array),
              longitudinalT,
              lastA: Number.NaN,
              lastB: Number.NaN,
              lastC: Number.NaN,
            };
          }
        }
        result.push(entry);
      }
    }
    return result;
  }, []);

  useRealMeshPresentation(entries);

  const overlayAnglesRef = useRef<number[]>(createOverlayAngleTracker());

  useFrame(() => {
    const state = useAnatomyViewerStore.getState();
    const angles = resolveJointAngles(state);
    for (const entry of entries) {
      if (entry.deformation) deformLigament(entry.deformation, angles);
    }
    if (biomechanicsAnglesChanged(overlayAnglesRef.current, angles)) {
      applyBiomechanicsOverlayToEntries(entries, state, applyRealMeshPresentation);
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    const anatomyId = anatomyIdFromObject(event.object);
    if (!anatomyId) return;
    event.stopPropagation();
    selectStructure(anatomyId, { additive: event.shiftKey || event.metaKey || event.ctrlKey });
  };
  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    const anatomyId = anatomyIdFromObject(event.object);
    if (!anatomyId) return;
    event.stopPropagation();
    setHoveredId(anatomyId);
    document.body.style.cursor = "pointer";
  };
  const handlePointerOut = () => {
    setHoveredId(null);
    document.body.style.cursor = "";
  };

  return (
    <Bvh firstHitOnly>
      <group
        name="schematic-joint-ligaments"
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {entries.map((entry) => <primitive key={entry.structure.id} object={entry.mesh} />)}
      </group>
    </Bvh>
  );
}

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Bvh } from "@react-three/drei";
import * as THREE from "three";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { createMuscleTissueMaterial, MUSCLE_NATURAL_BASE_COLOR } from "@/features/anatomy/scene/muscle-tissue-material";
import { applyBiomechanicsOverlayToEntries, biomechanicsAnglesChanged, createOverlayAngleTracker } from "@/features/anatomy/scene/biomechanics-overlay";
import { anatomyIdFromObject, applyRealMeshPresentation, type RealMeshEntry } from "@/features/anatomy/scene/real-mesh-utils";
import { smoothstep } from "@/features/anatomy/scene/joint-kinematics";
import { applyAnatomicalRigPose, buildSkinnedMesh, createAnatomicalRig, RIG_BONE, sideBones } from "@/features/anatomy/scene/anatomical-rig";
import { resolveJointAngles } from "@/features/anatomy/stores/movement-runtime";
import { useRealMeshPresentation } from "@/features/anatomy/scene/use-real-mesh-presentation";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { StructureSide } from "@/features/anatomy/types/anatomy";

interface LoftSection {
  y: number;
  centerX: number;
  centerZ: number;
  width: number;
  thickness: number;
}

function createLoftGeometry(sections: LoftSection[]): THREE.BufferGeometry {
  const radialSegments = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const minY = sections[0].y;
  const maxY = sections[sections.length - 1].y;

  for (const [sectionIndex, section] of sections.entries()) {
    const v = (section.y - minY) / Math.max(maxY - minY, 0.0001);
    for (let ringIndex = 0; ringIndex < radialSegments; ringIndex += 1) {
      const angle = (ringIndex / radialSegments) * Math.PI * 2;
      const x = section.centerX + Math.cos(angle) * section.width * 0.5;
      const z = section.centerZ + Math.sin(angle) * section.thickness * 0.5;
      positions.push(x, section.y, z);
      uvs.push(ringIndex / radialSegments, v);
    }
    if (sectionIndex === 0) continue;
    const previous = (sectionIndex - 1) * radialSegments;
    const current = sectionIndex * radialSegments;
    for (let ringIndex = 0; ringIndex < radialSegments; ringIndex += 1) {
      const next = (ringIndex + 1) % radialSegments;
      indices.push(previous + ringIndex, current + ringIndex, current + next);
      indices.push(previous + ringIndex, current + next, previous + next);
    }
  }

  const bottomCenter = positions.length / 3;
  positions.push(sections[0].centerX, sections[0].y, sections[0].centerZ);
  uvs.push(0.5, 0);
  const topCenter = positions.length / 3;
  const top = sections[sections.length - 1];
  positions.push(top.centerX, top.y, top.centerZ);
  uvs.push(0.5, 1);
  const topRing = (sections.length - 1) * radialSegments;
  for (let ringIndex = 0; ringIndex < radialSegments; ringIndex += 1) {
    const next = (ringIndex + 1) % radialSegments;
    indices.push(bottomCenter, next, ringIndex);
    indices.push(topCenter, topRing + ringIndex, topRing + next);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function rectusSections(side: StructureSide): LoftSection[] {
  const s = side === "left" ? 1 : -1;
  const sections: LoftSection[] = [];
  for (let index = 0; index <= 18; index += 1) {
    const v = index / 18;
    const y = 0.98 + v * 1.17;
    const width = 0.065 + (0.125 - 0.065) * (0.25 + 0.75 * v);
    const centerX = s * (0.018 + width * 0.5);
    const abdominalCurve = Math.sin(v * Math.PI * 0.78);
    let centerZ = 0.145 + v * 0.14 + abdominalCurve * 0.035;
    let thickness = 0.032;
    for (const intersection of [0.38, 0.60, 0.80]) {
      const influence = Math.exp(-((v - intersection) ** 2) / 0.0012);
      centerZ -= influence * 0.008;
      thickness *= 1 - influence * 0.28;
    }
    sections.push({ y, centerX, centerZ, width, thickness });
  }
  return sections;
}

function latissimusSections(side: StructureSide): LoftSection[] {
  const s = side === "left" ? 1 : -1;
  const keys: LoftSection[] = [
    { y: 1.15, centerX: s * 0.05, centerZ: -0.345, width: 0.09, thickness: 0.018 },
    { y: 1.32, centerX: s * 0.18, centerZ: -0.335, width: 0.22, thickness: 0.024 },
    { y: 1.65, centerX: s * 0.34, centerZ: -0.285, width: 0.27, thickness: 0.024 },
    { y: 2.05, centerX: s * 0.43, centerZ: -0.235, width: 0.22, thickness: 0.020 },
    { y: 2.28, centerX: s * 0.47, centerZ: -0.175, width: 0.12, thickness: 0.016 },
    { y: 2.47, centerX: s * 0.49, centerZ: -0.105, width: 0.045, thickness: 0.012 },
  ];
  const sections: LoftSection[] = [];
  for (let keyIndex = 0; keyIndex < keys.length - 1; keyIndex += 1) {
    for (let step = 0; step < 4; step += 1) {
      const t = step / 4;
      const a = keys[keyIndex];
      const b = keys[keyIndex + 1];
      sections.push({
        y: a.y + (b.y - a.y) * t,
        centerX: a.centerX + (b.centerX - a.centerX) * t,
        centerZ: a.centerZ + (b.centerZ - a.centerZ) * t,
        width: a.width + (b.width - a.width) * t,
        thickness: a.thickness + (b.thickness - a.thickness) * t,
      });
    }
  }
  sections.push(keys[keys.length - 1]);
  return sections;
}

export function SchematicTrunkMuscles() {
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setHoveredId = useAnatomyViewerStore((state) => state.setHoveredId);
  const prepared = useMemo(() => {
    const result: RealMeshEntry[] = [];
    const rig = createAnatomicalRig();
    const skinnedRoot = new THREE.Group();
    skinnedRoot.name = "trunk-muscle-skinned-root";
    skinnedRoot.add(rig.rootBone);
    for (const side of ["left", "right"] as const) {
      for (const baseId of ["rectus-abdominis", "latissimus-dorsi"] as const) {
        const id = `${baseId}-${side}`;
        const structure = structureById.get(id);
        if (!structure) continue;
        const geometry = createLoftGeometry(baseId === "rectus-abdominis" ? rectusSections(side) : latissimusSections(side));
        const material = createMuscleTissueMaterial();
        material.side = THREE.DoubleSide;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData.anatomyId = id;
        mesh.name = `schematic-${id}`;
        if (baseId === "latissimus-dorsi") {
          const bones = sideBones(side);
          const skinned = buildSkinnedMesh(mesh, material, rig, (point) => {
            const w = smoothstep(2.10, 2.44, point[1]);
            return [[RIG_BONE.root, 1 - w], [bones.humerus, w]];
          });
          skinned.userData.anatomyId = id;
          skinnedRoot.add(skinned);
          result.push({ mesh: skinned, material, structure, naturalBaseColor: MUSCLE_NATURAL_BASE_COLOR });
          continue;
        }
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        result.push({ mesh, material, structure, naturalBaseColor: MUSCLE_NATURAL_BASE_COLOR });
      }
    }
    return { entries: result, rig, skinnedRoot };
  }, []);
  const entries = prepared.entries;

  useRealMeshPresentation(entries);

  const overlayAnglesRef = useRef<number[]>(createOverlayAngleTracker());

  useFrame(() => {
    const state = useAnatomyViewerStore.getState();
    const angles = resolveJointAngles(state);
    applyAnatomicalRigPose(prepared.rig, angles, state.articulationSide);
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
        name="schematic-trunk-muscles"
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {entries.filter((entry) => !(entry.mesh instanceof THREE.SkinnedMesh)).map((entry) => <primitive key={entry.structure.id} object={entry.mesh} />)}
        <primitive object={prepared.skinnedRoot} />
      </group>
    </Bvh>
  );
}

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { STRUCTURE_TYPE_COLORS } from "@/features/anatomy/data/mock-structures";
import { connectorSpecFor } from "@/features/anatomy/scene/dynamic-connectors";
import { useStructureVisualState } from "@/features/anatomy/scene/use-structure-visual-state";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { resolveMovementAngle } from "@/features/anatomy/stores/movement-runtime";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure, Vec3 } from "@/features/anatomy/types/anatomy";

const LOCAL_Y = new THREE.Vector3(0, 1, 0);
const TEMP_FROM = new THREE.Vector3();
const TEMP_TO = new THREE.Vector3();
const TEMP_DIRECTION = new THREE.Vector3();
const TEMP_INITIAL_FROM = new THREE.Vector3();
const TEMP_INITIAL_TO = new THREE.Vector3();

function rotateAroundX(point: Vec3, pivot: Vec3, angleRadians: number): Vec3 {
  const relativeY = point[1] - pivot[1];
  const relativeZ = point[2] - pivot[2];
  const cosine = Math.cos(angleRadians);
  const sine = Math.sin(angleRadians);
  return [
    point[0],
    pivot[1] + relativeY * cosine - relativeZ * sine,
    pivot[2] + relativeY * sine + relativeZ * cosine,
  ];
}

function connectorEndpoints(structureId: string, pivot: Vec3, angleDegrees: number) {
  const connector = connectorSpecFor(structureId);
  if (!connector) return null;
  const angleRadians = (angleDegrees * Math.PI) / 180;
  const insertion = rotateAroundX(connector.insertion, pivot, angleRadians);
  const originIsBelowKnee = connector.origin[1] < pivot[1] - 0.12;
  const origin = originIsBelowKnee ? rotateAroundX(connector.origin, pivot, angleRadians) : connector.origin;
  return { origin, insertion, radius: connector.radius };
}

export function DynamicConnectorMesh({
  structure,
  pivot,
}: {
  structure: AnatomicalStructure;
  pivot: Vec3;
}) {
  const state = useStructureVisualState(structure);
  const connector = connectorSpecFor(structure.id);
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const side = parseSidedId(structure.id).side;
  const initial = useMemo(() => connectorEndpoints(structure.id, pivot, 0), [structure.id, pivot]);

  useFrame(() => {
    const group = groupRef.current;
    const mesh = meshRef.current;
    const endpoints = connectorEndpoints(
      structure.id,
      pivot,
      side === "left" ? resolveMovementAngle(useAnatomyViewerStore.getState()) : 0,
    );
    if (!group || !mesh || !endpoints || !initial) return;

    const from = TEMP_FROM.set(...endpoints.origin);
    const to = TEMP_TO.set(...endpoints.insertion);
    const direction = TEMP_DIRECTION.subVectors(to, from);
    const distance = Math.max(direction.length(), 0.001);
    const initialFrom = TEMP_INITIAL_FROM.set(...initial.origin);
    const initialTo = TEMP_INITIAL_TO.set(...initial.insertion);
    const initialDistance = Math.max(initialTo.distanceTo(initialFrom), 0.001);
    const shaftLength = Math.max(distance - endpoints.radius * 0.7, 0.01);
    const initialShaftLength = Math.max(initialDistance - endpoints.radius * 0.7, 0.01);

    group.position.addVectors(from, to).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(LOCAL_Y, direction.normalize());
    mesh.scale.set(1, shaftLength / initialShaftLength, 1);
  });

  if (!connector || !initial || !state.layerVisible || state.hidden) return null;
  if (!state.isolatedVisible) return null;

  const initialFrom = new THREE.Vector3(...initial.origin);
  const initialTo = new THREE.Vector3(...initial.insertion);
  const initialDistance = Math.max(initialTo.distanceTo(initialFrom), 0.001);
  const initialShaftLength = Math.max(initialDistance - connector.radius * 0.7, 0.01);
  const color = state.selected ? "#65B8FF" : STRUCTURE_TYPE_COLORS[structure.type];
  const opacity = state.opacity;
  const transparent = opacity < 1;

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    state.handleClick(event);
  };

  return (
    <group onClick={handleClick} onPointerOver={state.handlePointerOver} onPointerOut={state.handlePointerOut}>
      <group ref={groupRef}>
        <mesh ref={meshRef} castShadow receiveShadow>
          <capsuleGeometry args={[connector.radius, initialShaftLength, 8, 18]} />
          <meshStandardMaterial
            color={color}
            roughness={0.58}
            metalness={0.04}
            transparent={transparent}
            opacity={opacity}
            depthWrite={!transparent}
            depthTest={opacity >= 0.99}
            emissive={state.selected ? "#65B8FF" : state.hovered || state.related ? color : "#000000"}
            emissiveIntensity={state.selected ? 0.32 : state.hovered || state.related ? 0.18 : 0}
          />
        </mesh>
      </group>
    </group>
  );
}

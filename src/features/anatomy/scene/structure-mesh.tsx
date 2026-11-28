import { useMemo } from "react";
import * as THREE from "three";
import { useStructureVisualState } from "@/features/anatomy/scene/use-structure-visual-state";
import { getVisualSpecs, type PrimitiveSpec } from "@/features/anatomy/scene/visual-specs";
import type { AnatomicalStructure, Vec3 } from "@/features/anatomy/types/anatomy";

const SELECTION_COLOR = "#65B8FF";

function ScientificMaterial({
  color,
  opacity,
  selected,
  hovered,
}: {
  color: string;
  opacity: number;
  selected: boolean;
  hovered: boolean;
}) {
  const transparent = opacity < 1;
  return (
    <meshStandardMaterial
      color={color}
      roughness={0.58}
      metalness={0.04}
      transparent={transparent}
      opacity={opacity}
      depthWrite={!transparent}
      depthTest={opacity >= 0.99}
      emissive={selected ? SELECTION_COLOR : hovered ? color : "#000000"}
      emissiveIntensity={selected ? 0.32 : hovered ? 0.18 : 0}
    />
  );
}

function CapsulePrimitive({
  spec,
  color,
  opacity,
  selected,
  hovered,
}: {
  spec: Extract<PrimitiveSpec, { kind: "capsule" }>;
  color: string;
  opacity: number;
  selected: boolean;
  hovered: boolean;
}) {
  const transform = useMemo(() => {
    const from = new THREE.Vector3(...spec.from);
    const to = new THREE.Vector3(...spec.to);
    const direction = new THREE.Vector3().subVectors(to, from);
    const distance = Math.max(direction.length(), 0.001);
    const midpoint = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize(),
    );
    return { distance, midpoint, quaternion };
  }, [spec]);

  const primitiveOpacity = opacity * (spec.opacity ?? 1);
  const primitiveColor = spec.color ?? color;
  const shaftLength = Math.max(transform.distance - spec.radius * 0.7, 0.01);

  return (
    <group position={transform.midpoint} quaternion={transform.quaternion}>
      <mesh castShadow receiveShadow>
        <capsuleGeometry args={[spec.radius, shaftLength, 8, 18]} />
        <ScientificMaterial color={primitiveColor} opacity={primitiveOpacity} selected={selected} hovered={hovered} />
      </mesh>
      {spec.bulbs ? (
        <>
          <mesh position={[0, transform.distance / 2, 0]} castShadow receiveShadow>
            <sphereGeometry args={[spec.radius * 1.48, 18, 14]} />
            <ScientificMaterial color={primitiveColor} opacity={primitiveOpacity} selected={selected} hovered={hovered} />
          </mesh>
          <mesh position={[0, -transform.distance / 2, 0]} castShadow receiveShadow>
            <sphereGeometry args={[spec.radius * 1.34, 18, 14]} />
            <ScientificMaterial color={primitiveColor} opacity={primitiveOpacity} selected={selected} hovered={hovered} />
          </mesh>
        </>
      ) : null}
    </group>
  );
}

function TubePrimitive({
  spec,
  color,
  opacity,
  selected,
  hovered,
}: {
  spec: Extract<PrimitiveSpec, { kind: "tube" }>;
  color: string;
  opacity: number;
  selected: boolean;
  hovered: boolean;
}) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(spec.points.map((point) => new THREE.Vector3(...point)));
    return new THREE.TubeGeometry(curve, 36, spec.radius, 8, false);
  }, [spec]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <ScientificMaterial
        color={spec.color ?? color}
        opacity={opacity * (spec.opacity ?? 1)}
        selected={selected}
        hovered={hovered}
      />
    </mesh>
  );
}

function PrimitiveMesh({
  spec,
  color,
  opacity,
  selected,
  hovered,
}: {
  spec: PrimitiveSpec;
  color: string;
  opacity: number;
  selected: boolean;
  hovered: boolean;
}) {
  const primitiveOpacity = opacity * (spec.opacity ?? 1);
  const primitiveColor = spec.color ?? color;
  if (spec.kind === "capsule") {
    return <CapsulePrimitive spec={spec} color={primitiveColor} opacity={opacity} selected={selected} hovered={hovered} />;
  }
  if (spec.kind === "tube") {
    return <TubePrimitive spec={spec} color={primitiveColor} opacity={opacity} selected={selected} hovered={hovered} />;
  }
  if (spec.kind === "ellipsoid") {
    return (
      <mesh position={spec.position} scale={spec.scale} rotation={spec.rotation} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 18]} />
        <ScientificMaterial color={primitiveColor} opacity={primitiveOpacity} selected={selected} hovered={hovered} />
      </mesh>
    );
  }
  if (spec.kind === "box") {
    return (
      <mesh position={spec.position} rotation={spec.rotation} castShadow receiveShadow>
        <boxGeometry args={spec.size} />
        <ScientificMaterial color={primitiveColor} opacity={primitiveOpacity} selected={selected} hovered={hovered} />
      </mesh>
    );
  }
  return (
    <mesh position={spec.position} rotation={spec.rotation} scale={spec.scale} castShadow receiveShadow>
      <torusGeometry args={[spec.radius, spec.tube, 12, 48]} />
      <ScientificMaterial color={primitiveColor} opacity={primitiveOpacity} selected={selected} hovered={hovered} />
    </mesh>
  );
}

export function StructureMesh({ structure }: { structure: AnatomicalStructure }) {
  const state = useStructureVisualState(structure);
  const specs = getVisualSpecs(structure.id);

  if (!state.layerVisible || state.hidden || specs.length === 0) return null;
  if (!state.isolatedVisible) return null;

  return (
    <group
      onClick={state.handleClick}
      onPointerOver={state.handlePointerOver}
      onPointerOut={state.handlePointerOut}
    >
      {specs.map((spec, index) => (
        <PrimitiveMesh
          key={`${structure.id}-${index}`}
          spec={spec}
          color={state.baseColor}
          opacity={state.opacity}
          selected={state.selected}
          hovered={state.hovered || state.related}
        />
      ))}
    </group>
  );
}

export function ConnectorCapsule({
  from,
  to,
  radius,
  color,
  opacity,
  selected,
  hovered,
}: {
  from: Vec3;
  to: Vec3;
  radius: number;
  color: string;
  opacity: number;
  selected: boolean;
  hovered: boolean;
}) {
  const spec: Extract<PrimitiveSpec, { kind: "capsule" }> = { kind: "capsule", from, to, radius };
  return <CapsulePrimitive spec={spec} color={color} opacity={opacity} selected={selected} hovered={hovered} />;
}


import { Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { ClippingAxis } from "@/features/anatomy/types/anatomy";

const PLANE_SIZES: Record<ClippingAxis, { width: number; height: number; centerY: number }> = {
  axial: { width: 2.2, height: 1.0, centerY: 0 },
  sagittal: { width: 1.0, height: 5.5, centerY: 0.93 },
  coronal: { width: 2.2, height: 5.5, centerY: 0.93 },
};

export function CrossSectionSlicer() {
  const clippingEnabled = useAnatomyViewerStore((state) => state.clippingEnabled);
  const clippingAxis = useAnatomyViewerStore((state) => state.clippingAxis);
  const clippingPosition = useAnatomyViewerStore((state) => state.clippingPosition);
  const clippingInverted = useAnatomyViewerStore((state) => state.clippingInverted);
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);

  const plane = useMemo(() => {
    const constant = clippingInverted ? -clippingPosition : clippingPosition;
    if (clippingAxis === "axial") {
      return new THREE.Plane(new THREE.Vector3(0, clippingInverted ? 1 : -1, 0), constant);
    }
    if (clippingAxis === "sagittal") {
      return new THREE.Plane(new THREE.Vector3(clippingInverted ? 1 : -1, 0, 0), constant);
    }
    return new THREE.Plane(new THREE.Vector3(0, 0, clippingInverted ? 1 : -1), constant);
  }, [clippingAxis, clippingPosition, clippingInverted]);

  useEffect(() => {
    const { gl, scene } = get();
    gl.clippingPlanes = clippingEnabled ? [plane] : [];
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh && object.name !== "cross-section-indicator") {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshStandardMaterial) {
            material.side = clippingEnabled ? THREE.DoubleSide : THREE.FrontSide;
            material.needsUpdate = true;
          }
        }
      }
    });
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => {
      gl.clippingPlanes = [];
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            if (material instanceof THREE.MeshStandardMaterial) {
              material.side = THREE.FrontSide;
              material.needsUpdate = true;
            }
          }
        }
      });
      invalidate();
    };
  }, [get, plane, clippingEnabled, invalidate]);

  const size = PLANE_SIZES[clippingAxis];
  const frame = useMemo(() => {
    const halfW = size.width / 2;
    const halfH = size.height / 2;
    const corners: [number, number, number][] = clippingAxis === "axial"
      ? [
        [-halfW, 0, -halfH],
        [halfW, 0, -halfH],
        [halfW, 0, halfH],
        [-halfW, 0, halfH],
        [-halfW, 0, -halfH],
      ]
      : clippingAxis === "sagittal"
        ? [
          [0, size.centerY - halfH, -halfW],
          [0, size.centerY - halfH, halfW],
          [0, size.centerY + halfH, halfW],
          [0, size.centerY + halfH, -halfW],
          [0, size.centerY - halfH, -halfW],
        ]
        : [
          [-halfW, size.centerY - halfH, 0],
          [halfW, size.centerY - halfH, 0],
          [halfW, size.centerY + halfH, 0],
          [-halfW, size.centerY + halfH, 0],
          [-halfW, size.centerY - halfH, 0],
        ];
    return corners;
  }, [clippingAxis, size]);

  if (!clippingEnabled) return null;

  const offset = 0.002;
  const position: [number, number, number] = clippingAxis === "axial"
    ? [0, clippingPosition + (clippingInverted ? offset : -offset), 0]
    : clippingAxis === "sagittal"
      ? [clippingPosition + (clippingInverted ? offset : -offset), 0, 0]
      : [0, 0, clippingPosition + (clippingInverted ? offset : -offset)];

  const rotation: [number, number, number] = clippingAxis === "axial"
    ? [-Math.PI / 2, 0, 0]
    : clippingAxis === "sagittal"
      ? [0, Math.PI / 2, 0]
      : [0, 0, 0];

  const fillCenter: [number, number, number] = clippingAxis === "axial"
    ? [0, 0, 0]
    : [0, size.centerY, 0];

  return (
    <group name="cross-section-slicer">
      <group position={position}>
        <mesh name="cross-section-indicator" position={fillCenter} rotation={rotation}>
          <planeGeometry args={[size.width, size.height]} />
          <meshBasicMaterial color="#65B8FF" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <Line points={frame} color="#65B8FF" lineWidth={1.6} transparent opacity={0.85} />
      </group>
    </group>
  );
}

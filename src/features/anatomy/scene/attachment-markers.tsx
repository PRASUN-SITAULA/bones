import type { ThreeEvent } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import * as THREE from "three";
import { anchorForStructure } from "@/features/anatomy/data/bodyparts3d-asset";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { segmentForStructureId, transformWorldPointForSegment } from "@/features/anatomy/scene/joint-kinematics";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure, Vec3 } from "@/features/anatomy/types/anatomy";

export function AttachmentMarkers() {
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const showAttachments = useAnatomyViewerStore((state) => state.showAttachments);
  const focusPosition = useAnatomyViewerStore((state) => state.focusPosition);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const jointAngles = useAnatomyViewerStore((state) => state.jointAngles);
  const structure = selectedIds.length > 0 ? structureById.get(selectedIds[0]) : undefined;
  const attachments = structure?.attachmentPoints ?? [];
  if (!showAttachments || !structure || attachments.length === 0) return null;

  const transformPosition = (position: Vec3, structureId: string): Vec3 =>
    transformWorldPointForSegment(position, segmentForStructureId(structureId), jointAngles);

  const origin = attachments.find((attachment) => attachment.kind === "origin");
  const insertion = attachments.find((attachment) => attachment.kind === "insertion");
  const linkedTendons = structure.relatedStructures
    .map((id) => structureById.get(id))
    .filter((candidate): candidate is AnatomicalStructure => Boolean(candidate && candidate.type === "tendon"));
  const tendon = linkedTendons[0];
  const anchorStructure = tendon ?? structure;
  const middleAnchor = transformPosition(
    anchorForStructure(anchorStructure),
    anchorStructure.id,
  );
  const curvePoints = origin && insertion
    ? new THREE.CatmullRomCurve3([
      new THREE.Vector3(...transformPosition(origin.position, origin.structureId)),
      new THREE.Vector3(...middleAnchor),
      new THREE.Vector3(...transformPosition(insertion.position, insertion.structureId)),
    ]).getPoints(20)
    : null;

  const focusAttachment = (event: ThreeEvent<MouseEvent>, position: Vec3) => {
    event.stopPropagation();
    focusPosition(position, 0.72);
  };

  return (
    <group>
      {curvePoints ? <Line points={curvePoints} color="#65B8FF" lineWidth={2.2} dashed dashScale={7} /> : null}
      {attachments.map((attachment) => {
        const color = attachment.kind === "origin" ? "#67D5B0" : "#E6B76A";
        const position = transformPosition(attachment.position, attachment.structureId);
        return (
          <group key={attachment.id} position={position}>
            <mesh onClick={(event) => focusAttachment(event, position)}>
              <sphereGeometry args={[0.026, 18, 14]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.34} />
            </mesh>
            <mesh rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.044, 0.006, 12, 28]} />
              <meshBasicMaterial color={color} transparent opacity={0.78} depthWrite={false} />
            </mesh>
            <mesh scale={1.75}>
              <sphereGeometry args={[0.03, 18, 14]} />
              <meshBasicMaterial color={color} transparent opacity={0.18} depthWrite={false} />
            </mesh>
            <Html center position={[0, 0.075, 0]} zIndexRange={[35, 0]}>
              <button
                type="button"
                className="flex max-w-44 items-center gap-1 truncate rounded-full border border-border bg-background/90 px-2 py-1 text-[10px] text-foreground shadow-md backdrop-blur"
                onClick={() => focusPosition(position, 0.72)}
              >
                <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="truncate">{attachment.kind}: {attachment.landmark}</span>
              </button>
            </Html>
          </group>
        );
      })}
      {tendon && structure.type === "muscle" ? (
        <group position={middleAnchor}>
          <mesh onClick={(event) => { event.stopPropagation(); selectStructure(tendon.id, { focus: true }); }}>
            <sphereGeometry args={[0.022, 16, 12]} />
            <meshStandardMaterial color="#65B8FF" emissive="#65B8FF" emissiveIntensity={0.45} />
          </mesh>
          <Html center position={[0, 0.055, 0]} zIndexRange={[35, 0]}>
            <button type="button" className="rounded-full border border-border bg-background/90 px-2 py-1 text-[10px] text-foreground shadow-md" onClick={() => selectStructure(tendon.id, { focus: true })}>tendon</button>
          </Html>
        </group>
      ) : null}
    </group>
  );
}

import type { ThreeEvent } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

export function AttachmentMarkers() {
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const focusPosition = useAnatomyViewerStore((state) => state.focusPosition);
  const structure = selectedIds.length > 0 ? structureById.get(selectedIds[0]) : undefined;
  const attachments = structure?.attachmentPoints ?? [];

  if (!structure || attachments.length === 0) return null;

  const origin = attachments.find((attachment) => attachment.kind === "origin");
  const insertion = attachments.find((attachment) => attachment.kind === "insertion");

  const focusAttachment = (event: ThreeEvent<MouseEvent>, position: [number, number, number]) => {
    event.stopPropagation();
    focusPosition(position, 0.72);
  };

  return (
    <group>
      {origin && insertion ? (
        <Line points={[origin.position, insertion.position]} color="#65B8FF" lineWidth={1.5} dashed dashScale={8} />
      ) : null}
      {attachments.map((attachment) => {
        const color = attachment.kind === "origin" ? "#67D5B0" : "#E6B76A";
        return (
          <group key={attachment.id} position={attachment.position}>
            <mesh onClick={(event) => focusAttachment(event, attachment.position)}>
              <sphereGeometry args={[0.03, 18, 14]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
            </mesh>
            <mesh scale={1.6}>
              <sphereGeometry args={[0.03, 18, 14]} />
              <meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} />
            </mesh>
            <Html center position={[0, 0.065, 0]} zIndexRange={[35, 0]}>
              <button
                type="button"
                className="attachment-marker-label"
                onClick={() => focusPosition(attachment.position, 0.72)}
              >
                <span style={{ backgroundColor: color }} />
                {attachment.kind}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

import { Html } from "@react-three/drei";
import { anchorForStructure } from "@/features/anatomy/data/bodyparts3d-asset";
import { ANATOMICAL_STRUCTURES, structureById, STRUCTURE_TYPE_COLORS } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

export function AnatomyLabels() {
  const labelMode = useAnatomyViewerStore((state) => state.labelMode);
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const hiddenIds = useAnatomyViewerStore((state) => state.hiddenIds);
  const layerVisibility = useAnatomyViewerStore((state) => state.layerVisibility);
  const isolatedId = useAnatomyViewerStore((state) => state.isolatedId);

  if (labelMode === "off") return null;

  const hiddenSet = new Set(hiddenIds);
  const selectedSet = new Set(selectedIds);
  const structures = ANATOMICAL_STRUCTURES.filter((structure) => {
    if (!layerVisibility[structure.type] || hiddenSet.has(structure.id)) return false;
    if (isolatedId && isolatedId !== structure.id) return false;
    return labelMode === "all" || selectedSet.has(structure.id);
  });

  return (
    <>
      {structures.map((structure) => (
        <Html
          key={structure.id}
          position={anchorForStructure(structure)}
          center
          zIndexRange={[30, 0]}
        >
          <div className="anatomy-label" style={{ borderColor: `${STRUCTURE_TYPE_COLORS[structure.type]}66` }}>
            <span className="anatomy-label__dot" style={{ backgroundColor: STRUCTURE_TYPE_COLORS[structure.type] }} />
            {structure.abbreviation ?? structure.name.replace(/^(Left|Right) /, "")}
          </div>
        </Html>
      ))}
    </>
  );
}

export function HoverTooltip() {
  const hoveredId = useAnatomyViewerStore((state) => state.hoveredId);
  const structure = hoveredId ? structureById.get(hoveredId) : undefined;
  if (!structure) return null;
  return (
    <Html position={anchorForStructure(structure)} center zIndexRange={[40, 0]}>
      <div className="viewer-tooltip">
        <span className="viewer-tooltip__type">{structure.type}</span>
        <span>{structure.name}</span>
      </div>
    </Html>
  );
}

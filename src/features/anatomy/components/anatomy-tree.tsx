import { useState } from "react";
import { ChevronRight, Crosshair } from "lucide-react";
import { ANATOMICAL_REGIONS } from "@/features/anatomy/data/mock-regions";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import {
  ANATOMY_TREE,
  ancestorBranchIds,
  countLeafStructures,
  regionIdForPath,
  type AnatomyTreeNode,
} from "@/features/anatomy/utils/anatomy-tree";
import { cn } from "@/lib/utils";

function TreeNode({ node, depth, expanded, toggleExpanded }: {
  node: AnatomyTreeNode;
  depth: number;
  expanded: Set<string>;
  toggleExpanded: (id: string) => void;
}) {
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const focusRegion = useAnatomyViewerStore((state) => state.focusRegion);
  const activeRegionId = useAnatomyViewerStore((state) => state.activeRegionId);
  const isOpen = expanded.has(node.id);

  const structureId = node.structureId;
  if (structureId) {
    const structure = structureById.get(structureId);
    const selected = selectedIds.includes(structureId);
    return (
      <button
        type="button"
        className={cn(
          "group flex h-8 w-full cursor-pointer items-center gap-2 rounded-md pr-2 text-left text-xs transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
          selected && "bg-primary/10 text-primary hover:bg-primary/15",
        )}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        onClick={() => selectStructure(structureId, { focus: true })}
      >
        <span
          className="size-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: node.type ? STRUCTURE_TYPE_COLORS[node.type] : "#687586" }}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">{node.label}</span>
        {structure?.side === "left" || structure?.side === "right" ? (
          <span className="rounded border border-border px-1 font-heading text-[9px] uppercase text-muted-foreground">
            {structure.side === "left" ? "L" : "R"}
          </span>
        ) : null}
      </button>
    );
  }

  const leafCount = countLeafStructures(node);
  const regionId = regionIdForPath(node.path);

  return (
    <div>
      <button
        type="button"
        className={cn(
          "flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-md pr-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:outline-none",
          regionId === activeRegionId && "bg-primary/10 text-primary hover:bg-primary/14 hover:text-primary",
        )}
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
        aria-expanded={isOpen}
        onClick={() => {
          toggleExpanded(node.id);
          if (regionId) focusRegion(regionId);
        }}
      >
        <ChevronRight className={cn("size-3.5 shrink-0 transition-transform", isOpen && "rotate-90")} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{node.label}</span>
        {regionId ? (
          <span
            role="button"
            tabIndex={0}
            aria-label={`Zoom to ${node.label}`}
            className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground/60 transition-colors hover:bg-primary/15 hover:text-primary"
            onClick={(event) => {
              event.stopPropagation();
              focusRegion(regionId);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.stopPropagation();
                focusRegion(regionId);
              }
            }}
          >
            <Crosshair className="size-3" aria-hidden="true" />
          </span>
        ) : null}
        <span className="font-heading text-[10px] text-muted-foreground/70">{leafCount}</span>
      </button>
      {isOpen ? (
        <div className="space-y-0.5">
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} depth={depth + 1} expanded={expanded} toggleExpanded={toggleExpanded} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AnatomyTree() {
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(["branch:Head", "branch:Spine", "branch:Thorax", "branch:Upper Limb", "branch:Lower Limb"]),
  );
  const activeRegionId = useAnatomyViewerStore((state) => state.activeRegionId);
  const firstSelected = selectedIds[0];
  const selectedStructure = firstSelected ? structureById.get(firstSelected) : undefined;
  const selectedAncestors = selectedStructure ? ancestorBranchIds(selectedStructure) : [];
  const activeRegion = ANATOMICAL_REGIONS.find((region) => region.id === activeRegionId);
  const regionAncestors = (activeRegion?.treePath ?? []).map((_, index) =>
    `branch:${(activeRegion?.treePath ?? []).slice(0, index + 1).join("/")}`,
  );
  const effectiveExpanded = new Set([...expanded, ...selectedAncestors, ...regionAncestors]);

  const toggleExpanded = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-0.5 p-2">
      {ANATOMY_TREE.map((node) => (
        <TreeNode key={node.id} node={node} depth={0} expanded={effectiveExpanded} toggleExpanded={toggleExpanded} />
      ))}
    </div>
  );
}

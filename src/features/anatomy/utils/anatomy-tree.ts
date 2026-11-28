import { ANATOMICAL_REGIONS } from "@/features/anatomy/data/mock-regions";
import { ANATOMICAL_STRUCTURES } from "@/features/anatomy/data/mock-structures";
import type { AnatomicalStructure, StructureType } from "@/features/anatomy/types/anatomy";

export interface AnatomyTreeNode {
  id: string;
  label: string;
  path: string[];
  children: AnatomyTreeNode[];
  structureId?: string;
  type?: StructureType;
}

function nodeId(path: string[]) {
  return `branch:${path.join("/")}`;
}

function ensureBranch(nodes: AnatomyTreeNode[], path: string[], label: string): AnatomyTreeNode {
  const id = nodeId(path);
  const existing = nodes.find((node) => node.id === id);
  if (existing) return existing;
  const created: AnatomyTreeNode = { id, label, path, children: [] };
  nodes.push(created);
  return created;
}

function insertStructure(nodes: AnatomyTreeNode[], structure: AnatomicalStructure) {
  let level = nodes;
  const branchPath = structure.treePath.slice(0, -1);
  for (let index = 0; index < branchPath.length; index += 1) {
    const part = branchPath[index];
    const path = branchPath.slice(0, index + 1);
    const branch = ensureBranch(level, path, part);
    level = branch.children;
  }
  if (!level.some((child) => child.structureId === structure.id)) {
    level.push({
      id: `structure:${structure.id}`,
      label: structure.name.replace(/^(Left|Right) /, ""),
      path: structure.treePath,
      children: [],
      structureId: structure.id,
      type: structure.type,
    });
  }
}

function buildTree(): AnatomyTreeNode[] {
  const root: AnatomyTreeNode[] = [];
  for (const structure of ANATOMICAL_STRUCTURES) insertStructure(root, structure);
  const topLevelOrder = new Map(["Head", "Spine", "Thorax", "Upper Limb", "Lower Limb"].map((label, index) => [label, index]));
  root.sort((a, b) => (topLevelOrder.get(a.label) ?? 99) - (topLevelOrder.get(b.label) ?? 99));
  return root;
}

export const ANATOMY_TREE = buildTree();

export function ancestorBranchIds(structure: AnatomicalStructure): string[] {
  const branchPath = structure.treePath.slice(0, -1);
  return branchPath.map((_, index) => nodeId(branchPath.slice(0, index + 1)));
}

export function regionIdForPath(path: string[]): string | null {
  const region = ANATOMICAL_REGIONS.find(
    (candidate) =>
      candidate.treePath &&
      candidate.treePath.length <= path.length &&
      candidate.treePath.every((part, index) => path[index] === part),
  );
  return region?.id ?? null;
}

export function countLeafStructures(node: AnatomyTreeNode): number {
  if (node.structureId) return 1;
  return node.children.reduce((count, child) => count + countLeafStructures(child), 0);
}

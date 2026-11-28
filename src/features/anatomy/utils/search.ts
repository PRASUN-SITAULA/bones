import Fuse from "fuse.js";
import { ANATOMICAL_REGIONS } from "@/features/anatomy/data/mock-regions";
import { ANATOMICAL_STRUCTURES } from "@/features/anatomy/data/mock-structures";
import type { StructureType, Vec3 } from "@/features/anatomy/types/anatomy";

export interface AnatomySearchItem {
  id: string;
  label: string;
  sublabel: string;
  category: "structures" | "regions" | "landmarks";
  structureId?: string;
  type?: StructureType;
  regionId?: string;
  focusPosition?: Vec3;
  keywords: string;
}

const structureItems: AnatomySearchItem[] = ANATOMICAL_STRUCTURES.map((structure) => ({
  id: `structure-${structure.id}`,
  label: structure.name,
  sublabel: `${structure.type} · ${structure.region}${structure.abbreviation ? ` · ${structure.abbreviation}` : ""}`,
  category: "structures",
  structureId: structure.id,
  type: structure.type,
  keywords: [
    structure.name,
    structure.abbreviation ?? "",
    structure.latinName ?? "",
    structure.region,
    structure.type,
    structure.synonyms.join(" "),
    structure.functions.join(" "),
    structure.movements.join(" "),
  ].join(" "),
}));

const regionItems: AnatomySearchItem[] = ANATOMICAL_REGIONS.map((region) => ({
  id: `region-${region.id}`,
  label: region.label,
  sublabel: "Anatomical region",
  category: "regions",
  regionId: region.id,
  keywords: `${region.label} anatomical region anatomy`,
}));

const landmarkItems: AnatomySearchItem[] = ANATOMICAL_STRUCTURES.flatMap((structure) =>
  (structure.attachmentPoints ?? []).map((attachment) => ({
    id: `landmark-${structure.id}-${attachment.id}`,
    label: attachment.landmark,
    sublabel: `${attachment.structureName} landmark · ${structure.name}`,
    category: "landmarks" as const,
    structureId: structure.id,
    type: "landmark" as const,
    focusPosition: attachment.position,
    keywords: `${attachment.landmark} ${attachment.structureName} ${structure.name} landmark attachment ${attachment.kind}`,
  })),
);

export const SEARCH_ITEMS = [...structureItems, ...regionItems, ...landmarkItems];

const fuse = new Fuse(SEARCH_ITEMS, {
  keys: [
    { name: "label", weight: 0.46 },
    { name: "keywords", weight: 0.34 },
    { name: "sublabel", weight: 0.2 },
  ],
  threshold: 0.34,
  ignoreLocation: true,
  includeScore: true,
  minMatchCharLength: 2,
});

export function searchAnatomy(query: string, limit = 12): AnatomySearchItem[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  return fuse.search(trimmed, { limit }).map((result) => result.item);
}

export function groupedSearchItems(items: AnatomySearchItem[]) {
  return {
    structures: items.filter((item) => item.category === "structures"),
    regions: items.filter((item) => item.category === "regions"),
    landmarks: items.filter((item) => item.category === "landmarks"),
  };
}

export function searchItemByStructureId(id: string): AnatomySearchItem | undefined {
  return structureItems.find((item) => item.structureId === id);
}

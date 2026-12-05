export type Vec3 = [number, number, number];

export type StructureType =
  | "bone"
  | "ligament"
  | "tendon"
  | "muscle"
  | "joint"
  | "cartilage"
  | "landmark";

export type StructureSide = "left" | "right" | "bilateral";

export interface AttachmentPoint {
  id: string;
  kind: "origin" | "insertion";
  structureId: string;
  structureName: string;
  landmark: string;
  description: string;
  position: Vec3;
}

export interface AnatomicalStructure {
  id: string;
  name: string;
  abbreviation?: string;
  latinName?: string;
  type: StructureType;
  region: string;
  side?: StructureSide;
  description: string;
  location: string;
  associatedJoint?: string;
  anatomicalNotes: string[];
  functions: string[];
  secondaryFunctions: string[];
  stabilizationRole?: string;
  biomechanics?: string;
  synonyms: string[];
  attachmentPoints?: AttachmentPoint[];
  relatedStructures: string[];
  movements: string[];
  treePath: string[];
  anchor: Vec3;
  focusDistance: number;
}

export interface AnatomicalRegion {
  id: string;
  label: string;
  target: Vec3;
  distance: number;
  treePath?: string[];
}

export type CameraView = "front" | "back" | "left" | "right" | "top" | "bottom";

export interface CameraRequest {
  nonce: number;
  kind: "reset" | "view" | "focus";
  view?: CameraView;
  target?: Vec3;
  distance?: number;
}

export type LabelMode = "off" | "selected" | "all";
export type MuscleLayer = "superficial" | "deep";
export type SuperficialMuscleMode = "solid" | "faded" | "hidden";
export type ViewMode = "normal" | "xray" | "isolated";

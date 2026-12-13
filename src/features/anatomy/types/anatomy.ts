export type Vec3 = [number, number, number];

export type StructureType =
  | "bone"
  | "ligament"
  | "tendon"
  | "muscle"
  | "vessel"
  | "joint"
  | "cartilage"
  | "landmark";

export type StructureSide = "left" | "right" | "bilateral";

export type ArticulationSide = "left" | "right" | "bilateral";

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

export type ClippingAxis = "axial" | "sagittal" | "coronal";
export type CameraControlMode = "orbit" | "pan";

export interface CameraRequest {
  nonce: number;
  kind: "view" | "focus" | "reset" | "nudge-y";
  view?: CameraView;
  target?: Vec3;
  distance?: number;
  deltaY?: number;
}

export type LabelMode = "off" | "selected" | "all";
export type MuscleLayer = "superficial" | "deep";
export type SuperficialMuscleMode = "solid" | "faded" | "hidden";
export type ViewMode = "normal" | "xray" | "isolated";

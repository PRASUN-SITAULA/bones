import type { AnatomicalRegion } from "@/features/anatomy/types/anatomy";

export const ANATOMICAL_REGIONS: AnatomicalRegion[] = [
  { id: "full-body", label: "Full body", target: [0, 0.85, 0], distance: 7.4 },
  { id: "head", label: "Head", target: [0, 3.2, 0], distance: 1.7, treePath: ["Head"] },
  { id: "spine", label: "Spine", target: [0, 2.15, -0.08], distance: 2.4, treePath: ["Spine"] },
  { id: "thorax", label: "Thorax", target: [0, 2.35, 0.05], distance: 2.1, treePath: ["Thorax"] },
  { id: "shoulder", label: "Shoulder", target: [-0.62, 2.58, 0], distance: 1.55, treePath: ["Upper Limb", "Shoulder"] },
  { id: "arm", label: "Arm", target: [-0.78, 1.65, 0], distance: 1.8, treePath: ["Upper Limb"] },
  { id: "elbow", label: "Elbow", target: [-0.79, 1.52, 0], distance: 1.25, treePath: ["Upper Limb", "Elbow"] },
  { id: "hand", label: "Hand", target: [-0.9, 0.46, 0.06], distance: 1.2, treePath: ["Upper Limb", "Hand"] },
  { id: "pelvis", label: "Pelvis", target: [0, 0.86, 0], distance: 1.8, treePath: ["Lower Limb", "Hip"] },
  { id: "hip", label: "Hip", target: [-0.28, 0.82, 0], distance: 1.45, treePath: ["Lower Limb", "Hip"] },
  { id: "knee", label: "Knee", target: [-0.3, -0.45, 0.04], distance: 1.35, treePath: ["Lower Limb", "Knee"] },
  { id: "leg", label: "Leg", target: [-0.34, -1.02, 0], distance: 1.7, treePath: ["Lower Limb"] },
  { id: "ankle", label: "Ankle", target: [-0.33, -1.52, 0], distance: 1.15, treePath: ["Lower Limb", "Foot"] },
  { id: "foot", label: "Foot", target: [-0.34, -1.66, 0.2], distance: 1.15, treePath: ["Lower Limb", "Foot"] },
];

export const regionById = new Map(ANATOMICAL_REGIONS.map((region) => [region.id, region]));

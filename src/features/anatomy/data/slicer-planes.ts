import type { ClippingAxis } from "@/features/anatomy/types/anatomy";

export interface SlicerPreset {
  label: string;
  position: number;
}

export interface SlicerAxisSpec {
  label: string;
  subtitle: string;
  min: number;
  max: number;
  step: number;
  defaultPosition: number;
  presets: SlicerPreset[];
}

export const SLICER_AXES: Record<ClippingAxis, SlicerAxisSpec> = {
  axial: {
    label: "Axial",
    subtitle: "Transverse (CT/MRI)",
    min: -1.82,
    max: 3.68,
    step: 0.02,
    defaultPosition: 0.35,
    presets: [
      { label: "Head", position: 3.38 },
      { label: "Neck", position: 2.95 },
      { label: "Thorax", position: 2.55 },
      { label: "Pelvis", position: 1.05 },
      { label: "Mid-Thigh", position: 0.35 },
      { label: "Knee", position: -0.28 },
      { label: "Calf", position: -0.92 },
    ],
  },
  sagittal: {
    label: "Sagittal",
    subtitle: "Left–Right",
    min: -1.15,
    max: 1.15,
    step: 0.02,
    defaultPosition: 0,
    presets: [
      { label: "Midline", position: 0 },
      { label: "L Shoulder", position: 0.53 },
      { label: "L Knee", position: 0.24 },
      { label: "R Knee", position: -0.24 },
    ],
  },
  coronal: {
    label: "Coronal",
    subtitle: "Anterior–Posterior",
    min: -0.55,
    max: 0.45,
    step: 0.01,
    defaultPosition: -0.10,
    presets: [
      { label: "Anterior", position: 0.05 },
      { label: "Mid", position: -0.10 },
      { label: "Posterior", position: -0.22 },
    ],
  },
};

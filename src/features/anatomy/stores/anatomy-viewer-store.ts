import { create } from "zustand";
import { anchorForStructure } from "@/features/anatomy/data/bodyparts3d-asset";
import { JOINT_MOVEMENTS, LEARNING_TOURS, learningTourById, type LearningTourId } from "@/features/anatomy/data/mock-movements";
import { segmentForStructureId, transformWorldPointForSegment, type JointId } from "@/features/anatomy/scene/joint-kinematics";
import { regionById } from "@/features/anatomy/data/mock-regions";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { movementRuntime } from "@/features/anatomy/stores/movement-runtime";
import { SLICER_AXES } from "@/features/anatomy/data/slicer-planes";
import { nerveLesionById, type NerveLesionId } from "@/features/anatomy/data/neurovascular-data";
import type {
  ArticulationSide,
  CameraControlMode,
  ClippingAxis,
  CameraRequest,
  CameraView,
  LabelMode,
  MuscleLayer,
  StructureType,
  SuperficialMuscleMode,
  Vec3,
  ViewMode,
} from "@/features/anatomy/types/anatomy";

const BOOKMARKS_KEY = "anatomy-explorer-bookmarks-v1";
const RECENTS_KEY = "anatomy-explorer-recent-searches-v1";

function readStoredStringArray(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === "string").slice(0, 24);
  } catch {
    return [];
  }
}

function writeStoredStringArray(key: string, value: string[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function readStoredTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  try {
    const value = window.localStorage.getItem("bones-theme");
    return value === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

const initialJointAngles = (): Record<JointId, number> => ({
  knee: 0,
  shoulder: 0,
  "shoulder-flexion": 0,
  elbow: 0,
  wrist: 0,
  hip: 0,
  "hip-abduction": 0,
  ankle: 0,
  neck: 0,
});

const initialLayerVisibility: Record<StructureType, boolean> = {
  bone: true,
  ligament: true,
  tendon: true,
  muscle: false,
  vessel: false,
  joint: true,
  cartilage: true,
  landmark: true,
};


const allLayersVisible: Record<StructureType, boolean> = {
  bone: true,
  ligament: true,
  tendon: true,
  muscle: true,
  vessel: true,
  joint: true,
  cartilage: true,
  landmark: true,
};

interface SelectOptions {
  additive?: boolean;
  focus?: boolean;
}

interface AnatomyViewerState {
  selectedIds: string[];
  hoveredId: string | null;
  hiddenIds: string[];
  isolatedId: string | null;
  layerVisibility: Record<StructureType, boolean>;
  muscleLayerVisibility: Record<MuscleLayer, boolean>;
  superficialMuscleMode: SuperficialMuscleMode;
  showAttachments: boolean;
  showBiomechanics: boolean;
  showRomGuide: boolean;
  articulationSide: ArticulationSide;
  musclePeel: number;
  showMuscleFibers: boolean;
  clippingEnabled: boolean;
  clippingAxis: ClippingAxis;
  clippingPosition: number;
  clippingInverted: boolean;
  activeNerveLesion: NerveLesionId | null;
  nerveLesionPanelOpen: boolean;
  theme: "dark" | "light";
  labelMode: LabelMode;
  viewMode: ViewMode;
  cameraRequest: CameraRequest | null;
  cameraControlMode: CameraControlMode;
  activeRegionId: string;
  bookmarkedIds: string[];
  bookmarksOpen: boolean;
  recentSearches: string[];
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  mobileNavigationOpen: boolean;
  mobileDetailsOpen: boolean;
  learningMode: boolean;
  learningTourId: LearningTourId;
  learningStepIndex: number;
  activeJoint: JointId;
  jointAngles: Record<JointId, number>;
  movementAngle: number;
  movementPlaying: boolean;
  selectStructure: (id: string, options?: SelectOptions) => void;
  toggleStructureSelection: (id: string) => void;
  clearSelection: () => void;
  setHoveredId: (id: string | null) => void;
  hideSelectedStructures: () => void;
  restoreHiddenStructures: () => void;
  isolateSelectedStructure: () => void;
  clearIsolation: () => void;
  toggleLayerVisibility: (type: StructureType) => void;
  setLayerVisibility: (type: StructureType, visible: boolean) => void;
  setMuscleLayerVisibility: (layer: MuscleLayer, visible: boolean) => void;
  setSuperficialMuscleMode: (mode: SuperficialMuscleMode) => void;
  cycleSuperficialMuscleMode: () => void;
  setShowAttachments: (enabled: boolean) => void;
  toggleShowAttachments: () => void;
  toggleShowBiomechanics: () => void;
  setArticulationSide: (side: ArticulationSide) => void;
  setMusclePeel: (peel: number) => void;
  toggleShowRomGuide: () => void;
  toggleShowMuscleFibers: () => void;
  setClippingEnabled: (enabled: boolean) => void;
  setClippingAxis: (axis: ClippingAxis) => void;
  setClippingPosition: (position: number) => void;
  toggleClippingInverted: () => void;
  alignCameraToSlice: () => void;
  setActiveNerveLesion: (lesionId: NerveLesionId | null) => void;
  setNerveLesionPanelOpen: (open: boolean) => void;
  toggleTheme: () => void;
  focusSelectedStructure: () => void;

  showAllLayers: () => void;
  setLabelMode: (mode: LabelMode) => void;
  setViewMode: (mode: ViewMode) => void;
  requestCameraView: (view: CameraView) => void;
  resetCamera: () => void;
  setCameraControlMode: (mode: CameraControlMode) => void;
  toggleCameraControlMode: () => void;
  nudgeCameraY: (deltaY: number) => void;
  focusStructure: (id: string) => void;
  focusPosition: (position: Vec3, distance?: number) => void;
  focusRegion: (regionId: string) => void;
  toggleBookmark: (id: string) => void;
  setBookmarksOpen: (open: boolean) => void;
  addRecentSearch: (id: string) => void;
  clearRecentSearches: () => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  setMobileNavigationOpen: (open: boolean) => void;
  setMobileDetailsOpen: (open: boolean) => void;
  setLearningMode: (enabled: boolean) => void;
  setLearningTour: (tourId: LearningTourId) => void;
  setLearningStep: (index: number) => void;
  nextLearningStep: () => void;
  previousLearningStep: () => void;
  setActiveJoint: (joint: JointId) => void;
  setMovementAngle: (angle: number) => void;
  setMovementPlaying: (playing: boolean) => void;
  resetMovement: () => void;
}

function cameraFocusRequest(
  state: CameraRequest | null,
  target: Vec3,
  distance: number,
): CameraRequest {
  return {
    nonce: (state?.nonce ?? 0) + 1,
    kind: "focus",
    target,
    distance,
  };
}


function attachmentFocusFor(
  structure: { type: string; attachmentPoints?: { position: Vec3; structureId: string }[] },
  jointAngles: Record<JointId, number>,
  articulationSide: ArticulationSide,
): { target: Vec3; distance: number } | null {
  if (structure.type !== "ligament" && structure.type !== "tendon") return null;
  const points = structure.attachmentPoints;
  if (!points || points.length < 2) return null;
  const worldPoints = points.map((point) =>
    transformWorldPointForSegment(point.position, segmentForStructureId(point.structureId), jointAngles, articulationSide));
  const midpoint: Vec3 = [0, 0, 0];
  for (const point of worldPoints) {
    midpoint[0] += point[0] / worldPoints.length;
    midpoint[1] += point[1] / worldPoints.length;
    midpoint[2] += point[2] / worldPoints.length;
  }
  let maxSpan = 0;
  for (let a = 0; a < worldPoints.length; a += 1) {
    for (let b = a + 1; b < worldPoints.length; b += 1) {
      maxSpan = Math.max(maxSpan, Math.hypot(
        worldPoints[a][0] - worldPoints[b][0],
        worldPoints[a][1] - worldPoints[b][1],
        worldPoints[a][2] - worldPoints[b][2],
      ));
    }
  }
  return { target: midpoint, distance: Math.max(1.05, Math.min(2.6, maxSpan * 3.0)) };
}

function structureBelongsToRegion(structure: { treePath: string[] }, regionId: string): boolean {
  const region = regionById.get(regionId);
  if (!region?.treePath) return true;
  return region.treePath.every((part, index) => structure.treePath[index] === part);
}

function applyLearningStepState(
  state: AnatomyViewerState,
  tourId: LearningTourId,
  stepIndex: number,
) {
  const tour = learningTourById.get(tourId) ?? LEARNING_TOURS[0];
  const boundedIndex = Math.max(0, Math.min(tour.steps.length - 1, stepIndex));
  const step = tour.steps[boundedIndex];
  const structure = structureById.get(step.structureId);
  const jointAngles = initialJointAngles();
  const activeJoint = step.demoPose?.joint ?? tour.defaultJoint;
  if (step.demoPose) jointAngles[step.demoPose.joint] = step.demoPose.angle;
  movementRuntime.angles = { ...jointAngles };
  movementRuntime.angle = jointAngles[activeJoint];
  const layerVisibility = structure && !state.layerVisibility[structure.type]
    ? { ...state.layerVisibility, [structure.type]: true }
    : state.layerVisibility;
  return {
    learningTourId: tour.id,
    learningStepIndex: boundedIndex,
    selectedIds: structure ? [structure.id] : state.selectedIds,
    cameraRequest: structure
      ? cameraFocusRequest(state.cameraRequest, anchorForStructure(structure), structure.focusDistance)
      : state.cameraRequest,
    layerVisibility,
    activeJoint,
    jointAngles,
    movementAngle: jointAngles[activeJoint],
    movementPlaying: false,
  };
}

export const useAnatomyViewerStore = create<AnatomyViewerState>()((set, get) => ({
  selectedIds: [],
  hoveredId: null,
  hiddenIds: [],
  isolatedId: null,
  layerVisibility: initialLayerVisibility,
  muscleLayerVisibility: { superficial: true, deep: true },
  superficialMuscleMode: "solid",
  showAttachments: false,
  showBiomechanics: true,
  showRomGuide: true,
  articulationSide: "left",
  musclePeel: 0,
  showMuscleFibers: false,
  clippingEnabled: false,
  clippingAxis: "axial",
  clippingPosition: 0.35,
  clippingInverted: false,
  activeNerveLesion: null,
  nerveLesionPanelOpen: false,
  theme: readStoredTheme(),
  labelMode: "selected",
  viewMode: "normal",
  cameraRequest: null,
  cameraControlMode: "orbit",
  activeRegionId: "full-body",
  bookmarkedIds: readStoredStringArray(BOOKMARKS_KEY),
  bookmarksOpen: false,
  recentSearches: readStoredStringArray(RECENTS_KEY),
  leftPanelOpen: true,
  rightPanelOpen: true,
  mobileNavigationOpen: false,
  mobileDetailsOpen: false,
  learningMode: false,
  learningTourId: "knee",
  learningStepIndex: 0,
  activeJoint: "knee",
  jointAngles: initialJointAngles(),
  movementAngle: 0,
  movementPlaying: false,

  selectStructure: (id, options = {}) => {
    if (!structureById.has(id)) return;
    set((state) => {
      const alreadySelected = state.selectedIds.includes(id);
      const selectedIds = options.additive
        ? alreadySelected
          ? state.selectedIds.filter((selectedId) => selectedId !== id)
          : [...state.selectedIds, id]
        : [id];
      const structure = structureById.get(id);
      const attachmentFocus = structure
        ? attachmentFocusFor(structure, state.jointAngles, state.articulationSide)
        : null;
      const cameraRequest = options.focus && structure
        ? cameraFocusRequest(
          state.cameraRequest,
          attachmentFocus?.target ?? anchorForStructure(structure),
          attachmentFocus?.distance ?? structure.focusDistance,
        )
        : state.cameraRequest;
      const activeRegionId = structure && !structureBelongsToRegion(structure, state.activeRegionId)
        ? "full-body"
        : state.activeRegionId;
      return {
        selectedIds,
        cameraRequest,
        activeRegionId,
        layerVisibility: structure && !state.layerVisibility[structure.type]
          ? { ...state.layerVisibility, [structure.type]: true }
          : state.layerVisibility,
        mobileDetailsOpen: true,
        mobileNavigationOpen: false,
      };
    });
  },

  toggleStructureSelection: (id) => get().selectStructure(id, { additive: true }),

  clearSelection: () => set({ selectedIds: [], isolatedId: null, viewMode: "normal" }),

  setHoveredId: (id) => set({ hoveredId: id }),

  hideSelectedStructures: () =>
    set((state) => ({
      hiddenIds: Array.from(new Set([...state.hiddenIds, ...state.selectedIds])),
      selectedIds: [],
      isolatedId: null,
      viewMode: state.viewMode === "isolated" ? "normal" : state.viewMode,
    })),

  restoreHiddenStructures: () => set({ hiddenIds: [] }),

  isolateSelectedStructure: () =>
    set((state) => {
      const firstSelected = state.selectedIds[0];
      if (!firstSelected) return state;
      return { isolatedId: firstSelected, viewMode: "isolated" };
    }),

  clearIsolation: () => set({ isolatedId: null, viewMode: "normal" }),

  toggleLayerVisibility: (type) =>
    set((state) => ({
      layerVisibility: {
        ...state.layerVisibility,
        [type]: !state.layerVisibility[type],
      },
    })),

  setLayerVisibility: (type, visible) =>
    set((state) => ({
      layerVisibility: {
        ...state.layerVisibility,
        [type]: visible,
      },
    })),

  setMuscleLayerVisibility: (layer, visible) =>
    set((state) => ({
      muscleLayerVisibility: { ...state.muscleLayerVisibility, [layer]: visible },
      layerVisibility: visible && !state.layerVisibility.muscle ? { ...state.layerVisibility, muscle: true } : state.layerVisibility,
      superficialMuscleMode: layer === "superficial"
        ? visible
          ? state.superficialMuscleMode === "hidden" ? "solid" : state.superficialMuscleMode
          : "hidden"
        : state.superficialMuscleMode,
    })),

  setSuperficialMuscleMode: (mode) =>
    set((state) => ({
      superficialMuscleMode: mode,
      muscleLayerVisibility: { ...state.muscleLayerVisibility, superficial: mode !== "hidden" },
      layerVisibility: mode !== "solid" && !state.layerVisibility.muscle ? { ...state.layerVisibility, muscle: true } : state.layerVisibility,
    })),

  cycleSuperficialMuscleMode: () => {
    const current = get().superficialMuscleMode;
    get().setSuperficialMuscleMode(current === "solid" ? "faded" : current === "faded" ? "hidden" : "solid");
  },

  setShowAttachments: (enabled) => set({ showAttachments: enabled }),
  toggleShowAttachments: () => set((state) => ({ showAttachments: !state.showAttachments })),

  toggleShowBiomechanics: () => set((state) => ({ showBiomechanics: !state.showBiomechanics })),

  setArticulationSide: (side) => {
    movementRuntime.side = side;
    set({ articulationSide: side });
  },

  setMusclePeel: (peel) => {
    const clamped = Math.max(0, Math.min(1, peel));
    set((state) => ({
      musclePeel: clamped,
      layerVisibility: clamped > 0 && !state.layerVisibility.muscle ? { ...state.layerVisibility, muscle: true } : state.layerVisibility,
    }));
  },

  toggleShowRomGuide: () => set((state) => ({ showRomGuide: !state.showRomGuide })),

  toggleShowMuscleFibers: () => set((state) => ({ showMuscleFibers: !state.showMuscleFibers })),

  setClippingEnabled: (enabled) => set({ clippingEnabled: enabled }),

  setClippingAxis: (axis) => set({
    clippingAxis: axis,
    clippingPosition: SLICER_AXES[axis].defaultPosition,
  }),

  setClippingPosition: (position) => {
    const spec = SLICER_AXES[get().clippingAxis];
    set({ clippingPosition: Math.max(spec.min, Math.min(spec.max, position)) });
  },

  toggleClippingInverted: () => set((state) => ({ clippingInverted: !state.clippingInverted })),

  alignCameraToSlice: () => {
    const state = get();
    const view = state.clippingAxis === "axial"
      ? state.clippingInverted ? "bottom" : "top"
      : state.clippingAxis === "sagittal"
        ? state.clippingInverted ? "right" : "left"
        : state.clippingInverted ? "back" : "front";
    set((current) => ({
      cameraRequest: {
        nonce: (current.cameraRequest?.nonce ?? 0) + 1,
        kind: "view",
        view,
      },
    }));
  },

  setActiveNerveLesion: (lesionId) => {
    if (!lesionId) {
      set({ activeNerveLesion: null });
      return;
    }
    const lesion = nerveLesionById.get(lesionId);
    set((state) => {
      const side = state.articulationSide === "right" ? "right" : "left";
      const firstMuscleBaseId = lesion?.affectedMuscles[0];
      const muscleStructure = firstMuscleBaseId
        ? structureById.get(`${firstMuscleBaseId}-${side}`) ?? structureById.get(`${firstMuscleBaseId}-${side === "left" ? "right" : "left"}`)
        : undefined;
      return {
        activeNerveLesion: lesionId,
        layerVisibility: state.layerVisibility.muscle ? state.layerVisibility : { ...state.layerVisibility, muscle: true },
        cameraRequest: muscleStructure
          ? cameraFocusRequest(state.cameraRequest, anchorForStructure(muscleStructure), muscleStructure.focusDistance)
          : state.cameraRequest,
      };
    });
  },

  setNerveLesionPanelOpen: (open) => set({ nerveLesionPanelOpen: open }),

  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("bones-theme", next);
      } catch {
        // storage unavailable
      }
      document.documentElement.classList.toggle("dark", next === "dark");
    }
    set({ theme: next });
  },

  focusSelectedStructure: () => {
    const state = get();
    const firstSelected = state.selectedIds[0];
    if (!firstSelected) return;
    const structure = structureById.get(firstSelected);
    if (!structure) return;
    const attachmentFocus = attachmentFocusFor(structure, state.jointAngles, state.articulationSide);
    set((current) => ({
      cameraRequest: cameraFocusRequest(
        current.cameraRequest,
        attachmentFocus?.target ?? anchorForStructure(structure),
        attachmentFocus?.distance ?? structure.focusDistance,
      ),
    }));
  },

  showAllLayers: () =>
    set({
      layerVisibility: allLayersVisible,
      hiddenIds: [],
      isolatedId: null,
      viewMode: "normal",
      muscleLayerVisibility: { superficial: true, deep: true },
      superficialMuscleMode: "solid",
      musclePeel: 0,
    }),

  setLabelMode: (mode) => set({ labelMode: mode }),

  setViewMode: (mode) =>
    set((state) => ({
      viewMode: mode,
      isolatedId: mode === "isolated" ? state.isolatedId ?? state.selectedIds[0] ?? null : null,
    })),

  requestCameraView: (view) =>
    set((state) => ({
      cameraRequest: {
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
        kind: "view",
        view,
      },
    })),

  resetCamera: () =>
    set((state) => ({
      cameraRequest: {
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
        kind: "reset",
      },
      activeRegionId: "full-body",
    })),

  setCameraControlMode: (mode) => set({ cameraControlMode: mode }),

  toggleCameraControlMode: () =>
    set((state) => ({ cameraControlMode: state.cameraControlMode === "orbit" ? "pan" : "orbit" })),

  nudgeCameraY: (deltaY) =>
    set((state) => ({
      cameraRequest: {
        nonce: (state.cameraRequest?.nonce ?? 0) + 1,
        kind: "nudge-y",
        deltaY,
      },
    })),

  focusStructure: (id) => {
    const structure = structureById.get(id);
    if (!structure) return;
    set((state) => ({
      cameraRequest: cameraFocusRequest(state.cameraRequest, anchorForStructure(structure), structure.focusDistance),
    }));
  },

  focusPosition: (position, distance = 1.1) =>
    set((state) => ({
      cameraRequest: cameraFocusRequest(state.cameraRequest, position, distance),
    })),

  focusRegion: (regionId) => {
    const region = regionById.get(regionId);
    if (!region) return;
    set((state) => ({
      activeRegionId: regionId,
      cameraRequest: cameraFocusRequest(state.cameraRequest, region.target, region.distance),
    }));
  },

  toggleBookmark: (id) =>
    set((state) => {
      const bookmarkedIds = state.bookmarkedIds.includes(id)
        ? state.bookmarkedIds.filter((bookmarkId) => bookmarkId !== id)
        : [id, ...state.bookmarkedIds];
      writeStoredStringArray(BOOKMARKS_KEY, bookmarkedIds);
      return { bookmarkedIds };
    }),

  setBookmarksOpen: (open) => set({ bookmarksOpen: open }),

  addRecentSearch: (id) =>
    set((state) => {
      const recentSearches = [id, ...state.recentSearches.filter((recentId) => recentId !== id)].slice(0, 7);
      writeStoredStringArray(RECENTS_KEY, recentSearches);
      return { recentSearches };
    }),

  clearRecentSearches: () => {
    writeStoredStringArray(RECENTS_KEY, []);
    set({ recentSearches: [] });
  },

  toggleLeftPanel: () => set((state) => ({ leftPanelOpen: !state.leftPanelOpen })),
  toggleRightPanel: () => set((state) => ({ rightPanelOpen: !state.rightPanelOpen })),
  setMobileNavigationOpen: (open) => set({ mobileNavigationOpen: open }),
  setMobileDetailsOpen: (open) => set({ mobileDetailsOpen: open }),

  setLearningMode: (enabled) => {
    if (!enabled) {
      const neutralAngles = initialJointAngles();
      movementRuntime.angles = { ...neutralAngles };
      movementRuntime.angle = 0;
      set({
        learningMode: false,
        learningStepIndex: 0,
        leftPanelOpen: true,
        rightPanelOpen: true,
        movementPlaying: false,
        jointAngles: neutralAngles,
        movementAngle: 0,
      });
      return;
    }
    set((state) => ({
      ...applyLearningStepState(state, state.learningTourId, 0),
      learningMode: true,
      leftPanelOpen: false,
      rightPanelOpen: false,
      mobileNavigationOpen: false,
    }));
  },

  setLearningTour: (tourId) => {
    set((state) => ({
      ...applyLearningStepState(state, tourId, 0),
      learningTourId: tourId,
    }));
  },

  setLearningStep: (index) => {
    set((state) => applyLearningStepState(state, state.learningTourId, index));
  },

  nextLearningStep: () => get().setLearningStep(get().learningStepIndex + 1),
  previousLearningStep: () => get().setLearningStep(get().learningStepIndex - 1),

  setActiveJoint: (joint) => {
    set((state) => {
      const jointAngles = state.movementPlaying
        ? { ...state.jointAngles, [state.activeJoint]: movementRuntime.angles[state.activeJoint] }
        : state.jointAngles;
      const movementAngle = jointAngles[joint];
      movementRuntime.angle = movementAngle;
      return { activeJoint: joint, jointAngles, movementAngle, movementPlaying: false };
    });
  },

  setMovementAngle: (angle) => {
    const state = get();
    const movement = JOINT_MOVEMENTS[state.activeJoint];
    const clampedAngle = Math.max(movement.minAngle, Math.min(movement.maxAngle, angle));
    movementRuntime.angle = clampedAngle;
    movementRuntime.angles[state.activeJoint] = clampedAngle;
    set({
      jointAngles: { ...state.jointAngles, [state.activeJoint]: clampedAngle },
      movementAngle: clampedAngle,
      movementPlaying: false,
    });
  },

  setMovementPlaying: (playing) =>
    set((state) => {
      if (playing) {
        movementRuntime.angles = { ...state.jointAngles };
        movementRuntime.angle = state.jointAngles[state.activeJoint];
        return { movementPlaying: true };
      }
      const angle = movementRuntime.angles[state.activeJoint];
      return {
        movementPlaying: false,
        jointAngles: { ...state.jointAngles, [state.activeJoint]: angle },
        movementAngle: angle,
      };
    }),

  resetMovement: () => {
    const jointAngles = initialJointAngles();
    movementRuntime.angle = 0;
    movementRuntime.angles = { ...jointAngles };
    set({ jointAngles, movementAngle: 0, movementPlaying: false });
  },
}));

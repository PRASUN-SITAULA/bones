import type { JointId } from "@/features/anatomy/scene/joint-kinematics";
import type { ArticulationSide } from "@/features/anatomy/types/anatomy";

const initialAngles = (): Record<JointId, number> => ({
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

export const movementRuntime = {
  angle: 0,
  angles: initialAngles(),
  side: "left" as ArticulationSide,
};

export function resolveJointAngles(state: {
  activeJoint: JointId;
  jointAngles: Record<JointId, number>;
  movementPlaying: boolean;
}): Record<JointId, number> {
  return state.movementPlaying ? movementRuntime.angles : state.jointAngles;
}

export function resolveMovementAngle(state: {
  activeJoint?: JointId;
  jointAngles?: Record<JointId, number>;
  movementAngle: number;
  movementPlaying: boolean;
}) {
  if (state.activeJoint && state.jointAngles) {
    return state.movementPlaying ? movementRuntime.angles[state.activeJoint] : state.jointAngles[state.activeJoint];
  }
  return state.movementPlaying ? movementRuntime.angle : state.movementAngle;
}

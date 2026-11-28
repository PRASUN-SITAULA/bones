export const movementRuntime = {
  angle: 0,
};

export function resolveMovementAngle(state: { movementAngle: number; movementPlaying: boolean }) {
  return state.movementPlaying ? movementRuntime.angle : state.movementAngle;
}

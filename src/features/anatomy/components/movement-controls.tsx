import { Activity, Compass, Pause, Play, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { JOINT_MOVEMENTS } from "@/features/anatomy/data/mock-movements";
import { structureById } from "@/features/anatomy/data/mock-structures";
import { getConnectiveTissueStrain, getMuscleActivation } from "@/features/anatomy/scene/biomechanics-overlay";
import type { JointId } from "@/features/anatomy/scene/joint-kinematics";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const JOINT_SELECTOR_IDS: JointId[] = ["knee", "shoulder", "elbow", "wrist", "hip", "ankle", "neck"];
const JOINT_SHORT_LABELS: Record<JointId, string> = {
  knee: "Knee",
  shoulder: "Shoulder",
  "shoulder-flexion": "Shoulder",
  elbow: "Elbow",
  wrist: "Wrist",
  hip: "Hip",
  "hip-abduction": "Hip",
  ankle: "Ankle",
  neck: "Neck",
};

export function MovementControls() {
  const [collapsed, setCollapsed] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const activeJoint = useAnatomyViewerStore((state) => state.activeJoint);
  const jointAngles = useAnatomyViewerStore((state) => state.jointAngles);
  const angle = useAnatomyViewerStore((state) => state.movementAngle);
  const playing = useAnatomyViewerStore((state) => state.movementPlaying);
  const setActiveJoint = useAnatomyViewerStore((state) => state.setActiveJoint);
  const setMovementAngle = useAnatomyViewerStore((state) => state.setMovementAngle);
  const setMovementPlaying = useAnatomyViewerStore((state) => state.setMovementPlaying);
  const resetMovement = useAnatomyViewerStore((state) => state.resetMovement);
  const showBiomechanics = useAnatomyViewerStore((state) => state.showBiomechanics);
  const showRomGuide = useAnatomyViewerStore((state) => state.showRomGuide);
  const toggleShowRomGuide = useAnatomyViewerStore((state) => state.toggleShowRomGuide);
  const toggleShowBiomechanics = useAnatomyViewerStore((state) => state.toggleShowBiomechanics);
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const articulationSide = useAnatomyViewerStore((state) => state.articulationSide);
  const setArticulationSide = useAnatomyViewerStore((state) => state.setArticulationSide);
  const movement = JOINT_MOVEMENTS[activeJoint];

  const selectedStructure = selectedIds.length > 0 ? structureById.get(selectedIds[0]) : undefined;
  let biomechanicsStatus: string | null = null;
  if (showBiomechanics && selectedStructure && (selectedStructure.id.endsWith("-left") || selectedStructure.id.endsWith("-right"))) {
    if (selectedStructure.type === "muscle") {
      const activation = getMuscleActivation(selectedStructure.id, jointAngles);
      if (activation) {
        biomechanicsStatus = `${selectedStructure.name} · ${activation.role === "agonist" ? "Agonist" : "Antagonist"} (${Math.round(activation.intensity * 100)}%)`;
      }
    } else if (selectedStructure.type === "ligament" || selectedStructure.type === "tendon") {
      const strainState = getConnectiveTissueStrain(selectedStructure.id, jointAngles);
      if (strainState) {
        biomechanicsStatus = `${selectedStructure.name} · ${strainState.state === "taut" ? "Taut" : "Slack"} (${strainState.strain > 0 ? "+" : ""}${Math.round(strainState.strain * 100)}%)`;
      }
    }
  }

  if (collapsed) {
    return (
      <button
        type="button"
        className="scientific-panel absolute bottom-20 left-4 z-30 hidden cursor-pointer rounded-lg border px-3 py-2 font-heading text-[10px] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground sm:block"
        onClick={() => setCollapsed(false)}
      >
        Movement
      </button>
    );
  }

  return (
    <section className="scientific-panel absolute bottom-20 left-4 z-30 hidden w-[min(22rem,calc(100vw-1.5rem))] max-h-[calc(100vh-8rem)] overflow-y-auto rounded-xl border p-3 scrollbar-thin sm:block" aria-label="Movement controls">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="micro-heading">{movement.label}</div>
          <div className="mt-1 font-heading text-[10px] text-muted-foreground">
            {movement.minAngle}° — {movement.maxAngle}°
          </div>
        </div>
        <button
          type="button"
          aria-label="Collapse movement controls"
          className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          onClick={() => setCollapsed(true)}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mb-2 flex gap-1" aria-label="Articulation side">
        {(["left", "right", "bilateral"] as const).map((side) => (
          <button
            key={side}
            type="button"
            className={cn(
              "flex-1 cursor-pointer rounded-md border border-border bg-secondary/60 px-2 py-1 font-heading text-[10px] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              articulationSide === side && "border-primary/40 bg-primary/10 text-primary",
            )}
            onClick={() => setArticulationSide(side)}
          >
            {side === "bilateral" ? "Both" : side}
          </button>
        ))}
      </div>
      <div className="mb-2 grid grid-cols-4 gap-1" aria-label="Joint selector">
        {JOINT_SELECTOR_IDS.map((joint) => {
          const isShoulderTab = joint === "shoulder";
          const isHipTab = joint === "hip";
          const isActive = isShoulderTab
            ? activeJoint === "shoulder" || activeJoint === "shoulder-flexion"
            : isHipTab
              ? activeJoint === "hip" || activeJoint === "hip-abduction"
              : joint === activeJoint;
          const nonNeutral = isShoulderTab
            ? Math.round(jointAngles.shoulder) !== 0 || Math.round(jointAngles["shoulder-flexion"]) !== 0
            : isHipTab
              ? Math.round(jointAngles.hip) !== 0 || Math.round(jointAngles["hip-abduction"]) !== 0
              : Math.round(jointAngles[joint]) !== JOINT_MOVEMENTS[joint].neutralAngle;
          return (
            <button
              key={joint}
              type="button"
              className={cn(
                "relative cursor-pointer rounded-md border border-border bg-secondary/60 px-1 py-1.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                isActive && "border-primary/40 bg-primary/10 text-primary",
              )}
              onClick={() => {
                if (isShoulderTab && activeJoint !== "shoulder" && activeJoint !== "shoulder-flexion") {
                  setActiveJoint(jointAngles["shoulder-flexion"] !== 0 || jointAngles.shoulder === 0 ? "shoulder-flexion" : "shoulder");
                } else if (isHipTab && activeJoint !== "hip" && activeJoint !== "hip-abduction") {
                  setActiveJoint(jointAngles["hip-abduction"] !== 0 || jointAngles.hip === 0 ? "hip-abduction" : "hip");
                } else {
                  setActiveJoint(joint);
                }
              }}
            >
              {nonNeutral ? <span className="absolute right-1 top-1 size-1 rounded-full bg-primary" aria-hidden="true" /> : null}
              {JOINT_SHORT_LABELS[joint]}
            </button>
          );
        })}
      </div>

      {activeJoint === "shoulder" || activeJoint === "shoulder-flexion" ? (
        <div className="mb-2 grid grid-cols-2 gap-1" aria-label="Shoulder plane selector">
          {(["shoulder-flexion", "shoulder"] as const).map((plane) => {
            const planeNonNeutral = Math.round(jointAngles[plane]) !== 0;
            return (
              <button
                key={plane}
                type="button"
                className={cn(
                  "relative cursor-pointer rounded-md border border-border bg-secondary/60 px-1 py-1 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  plane === activeJoint && "border-primary/40 bg-primary/10 text-primary",
                )}
                onClick={() => setActiveJoint(plane)}
              >
                {planeNonNeutral ? <span className="absolute right-1 top-1 size-1 rounded-full bg-primary" aria-hidden="true" /> : null}
                {plane === "shoulder-flexion" ? "Flexion" : "Abduction"}
              </button>
            );
          })}
        </div>
      ) : null}

      {activeJoint === "hip" || activeJoint === "hip-abduction" ? (
        <div className="mb-2 grid grid-cols-2 gap-1" aria-label="Hip plane selector">
          {(["hip", "hip-abduction"] as const).map((plane) => {
            const planeNonNeutral = Math.round(jointAngles[plane]) !== 0;
            return (
              <button
                key={plane}
                type="button"
                className={cn(
                  "relative cursor-pointer rounded-md border border-border bg-secondary/60 px-1 py-1 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  plane === activeJoint && "border-primary/40 bg-primary/10 text-primary",
                )}
                onClick={() => setActiveJoint(plane)}
              >
                {planeNonNeutral ? <span className="absolute right-1 top-1 size-1 rounded-full bg-primary" aria-hidden="true" /> : null}
                {plane === "hip" ? "Flexion" : "Abduction"}
              </button>
            );
          })}
        </div>
      ) : null}

      <Slider
        value={angle}
        min={movement.minAngle}
        max={movement.maxAngle}
        step={1}
        onValueChange={(value) => {
          const nextValue = Array.isArray(value) ? value[0] : value;
          if (typeof nextValue === "number") setMovementAngle(nextValue);
        }}
        aria-label={`${movement.label} angle`}
        className="py-2"
      />

      <div className="mt-1 flex items-center justify-between">
        <div className="font-heading text-xs text-primary">Current angle: {Math.round(angle)}°</div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={playing ? "Pause animation" : "Play animation"}
            className="cursor-pointer rounded-md"
            onClick={() => setMovementPlaying(!playing)}
          >
            {playing ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Reset all joint movement"
            className="cursor-pointer rounded-md"
            onClick={resetMovement}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={showBiomechanics ? "Hide biomechanics overlay" : "Show biomechanics overlay"}
            className={cn("cursor-pointer rounded-md", showBiomechanics && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary")}
            onClick={toggleShowBiomechanics}
          >
            <Activity className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={showRomGuide ? "Hide range-of-motion guide" : "Show range-of-motion guide"}
            className={cn("cursor-pointer rounded-md", showRomGuide && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary")}
            onClick={toggleShowRomGuide}
          >
            <Compass className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {movement.presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={cn(
              "cursor-pointer rounded-md border border-border bg-secondary/60 px-2 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              Math.round(angle) === preset.angle && "border-primary/40 bg-primary/10 text-primary",
            )}
            onClick={() => setMovementAngle(preset.angle)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      {showBiomechanics ? (
        <div className="mt-2">
          {biomechanicsStatus ? (
            <div className="mb-1.5 inline-flex max-w-full items-center gap-1 truncate rounded-full border border-border bg-secondary/70 px-2 py-0.5 text-[10px] text-foreground">
              <Activity className="size-3 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">{biomechanicsStatus}</span>
            </div>
          ) : null}
          <div className="flex items-center gap-2.5 text-[9px] text-muted-foreground" aria-label="Biomechanics overlay legend">
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ backgroundColor: "#FF6B4A" }} />Agonist</span>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ backgroundColor: "#4DA6FF" }} />Antagonist</span>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ backgroundColor: "#EF4444" }} />Taut</span>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ backgroundColor: "#38BDF8" }} />Slack</span>
          </div>
        </div>
      ) : null}
      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        Educational kinematic model with coupled knee rollback, screw-home rotation, patellar tracking, and scapulohumeral rhythm; not clinically validated biomechanics.
      </p>
    </section>
  );
}

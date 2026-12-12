import { ArrowLeft, ArrowRight, BookOpen, Pause, Play, X } from "lucide-react";
import { JOINT_MOVEMENTS, LEARNING_TOURS, learningTourById } from "@/features/anatomy/data/mock-movements";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LearningModeOverlay() {
  const learningMode = useAnatomyViewerStore((state) => state.learningMode);
  const learningTourId = useAnatomyViewerStore((state) => state.learningTourId);
  const stepIndex = useAnatomyViewerStore((state) => state.learningStepIndex);
  const movementPlaying = useAnatomyViewerStore((state) => state.movementPlaying);
  const activeJoint = useAnatomyViewerStore((state) => state.activeJoint);
  const setLearningMode = useAnatomyViewerStore((state) => state.setLearningMode);
  const setLearningTour = useAnatomyViewerStore((state) => state.setLearningTour);
  const setLearningStep = useAnatomyViewerStore((state) => state.setLearningStep);
  const nextLearningStep = useAnatomyViewerStore((state) => state.nextLearningStep);
  const previousLearningStep = useAnatomyViewerStore((state) => state.previousLearningStep);
  const setMovementPlaying = useAnatomyViewerStore((state) => state.setMovementPlaying);

  if (!learningMode) return null;
  const tour = learningTourById.get(learningTourId) ?? LEARNING_TOURS[0];
  const step = tour.steps[stepIndex];
  if (!step) return null;
  const progress = ((stepIndex + 1) / tour.steps.length) * 100;

  return (
    <aside className="scientific-panel absolute top-4 left-1/2 z-40 w-[min(30rem,calc(100%-2rem))] -translate-x-1/2 rounded-xl border p-4" aria-label="Guided anatomy tour">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <BookOpen className="size-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap gap-1" aria-label="Tour selector">
            {LEARNING_TOURS.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className={cn(
                  "cursor-pointer rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  candidate.id === tour.id && "border-primary/40 bg-primary/10 text-primary",
                )}
                onClick={() => setLearningTour(candidate.id)}
              >
                {candidate.shortLabel}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="micro-heading">{tour.title}</div>
              <h2 className="mt-1 text-sm font-semibold text-foreground">{step.title}</h2>
            </div>
            <span className="font-heading text-[10px] text-muted-foreground">
              {stepIndex + 1}/{tour.steps.length}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{step.note}</p>
          {step.demoPose ? (
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-full border border-primary/30 bg-primary/8 px-2 py-0.5 text-[10px] text-primary">
                Demo pose: {JOINT_MOVEMENTS[step.demoPose.joint].label} · {step.demoPose.angle}°
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="cursor-pointer rounded-md px-2 text-xs"
                aria-label={movementPlaying ? "Pause motion" : "Play motion"}
                onClick={() => setMovementPlaying(!movementPlaying)}
              >
                {movementPlaying ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
                {movementPlaying ? "Pause" : "Play"} motion
              </Button>
              {movementPlaying ? null : (
                <span className="text-[10px] text-muted-foreground/70">{JOINT_MOVEMENTS[activeJoint].label}</span>
              )}
            </div>
          ) : null}
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1" aria-label="Tour steps">
            {tour.steps.map((candidate, index) => (
              <button
                key={candidate.structureId}
                type="button"
                aria-label={`Step ${index + 1}: ${candidate.title}`}
                className={cn(
                  "size-2.5 cursor-pointer rounded-full border border-border bg-secondary/70 transition-colors hover:bg-muted",
                  index === stepIndex && "border-primary/50 bg-primary scale-110",
                  index < stepIndex && "bg-primary/40",
                )}
                onClick={() => setLearningStep(index)}
              />
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" className="cursor-pointer rounded-md" onClick={() => setLearningMode(false)}>
              <X className="size-3.5" aria-hidden="true" />
              Exit tour
            </Button>
            <div className="flex gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="cursor-pointer rounded-md"
                disabled={stepIndex === 0}
                onClick={previousLearningStep}
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Previous
              </Button>
              <Button
                type="button"
                size="sm"
                className="cursor-pointer rounded-md"
                disabled={stepIndex === tour.steps.length - 1}
                onClick={nextLearningStep}
              >
                Next
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

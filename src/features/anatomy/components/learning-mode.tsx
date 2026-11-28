import { ArrowLeft, ArrowRight, BookOpen, X } from "lucide-react";
import { KNEE_TOUR } from "@/features/anatomy/data/mock-movements";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { Button } from "@/components/ui/button";

export function LearningModeOverlay() {
  const learningMode = useAnatomyViewerStore((state) => state.learningMode);
  const stepIndex = useAnatomyViewerStore((state) => state.learningStepIndex);
  const setLearningMode = useAnatomyViewerStore((state) => state.setLearningMode);
  const nextLearningStep = useAnatomyViewerStore((state) => state.nextLearningStep);
  const previousLearningStep = useAnatomyViewerStore((state) => state.previousLearningStep);

  if (!learningMode) return null;
  const step = KNEE_TOUR[stepIndex];
  if (!step) return null;
  const progress = ((stepIndex + 1) / KNEE_TOUR.length) * 100;

  return (
    <aside className="scientific-panel absolute top-4 left-1/2 z-40 w-[min(30rem,calc(100%-2rem))] -translate-x-1/2 rounded-xl border p-4" aria-label="Guided knee anatomy tour">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <BookOpen className="size-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="micro-heading">Explore the knee joint</div>
              <h2 className="mt-1 text-sm font-semibold text-foreground">{step.title}</h2>
            </div>
            <span className="font-heading text-[10px] text-muted-foreground">
              {stepIndex + 1}/{KNEE_TOUR.length}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{step.note}</p>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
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
                disabled={stepIndex === KNEE_TOUR.length - 1}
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

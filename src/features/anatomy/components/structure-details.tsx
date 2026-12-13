import { Bookmark, Bone, CircleDot, Move3d, X, Zap } from "lucide-react";
import { muscleLayerForStructure } from "@/features/anatomy/data/muscle-layers";
import { getClinicalNotes, getJointPrimeMovers, getMovementBehaviorNote } from "@/features/anatomy/data/structure-enrichment";
import { getConnectiveTissueStrain, getMuscleActivation } from "@/features/anatomy/scene/biomechanics-overlay";
import { parseSidedId } from "@/features/anatomy/scene/visual-specs";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import { getMuscleFiberSpec } from "@/features/anatomy/data/muscle-fibers";
import { getNeurovascularInfo, nerveLesionById, resolveVesselStructureId } from "@/features/anatomy/data/neurovascular-data";
import { AttachmentView } from "@/features/anatomy/components/attachment-view";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { AnatomicalStructure } from "@/features/anatomy/types/anatomy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

function EmptyDetails() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <div className="relative mb-6 flex size-28 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-border" />
        <div className="absolute inset-4 rounded-full border border-border/70" />
        <div className="absolute inset-8 rounded-full border border-primary/20 bg-primary/5" />
        <Bone className="size-10 text-bone" aria-hidden="true" />
      </div>
      <h2 className="text-sm font-semibold text-foreground">Select an anatomical structure</h2>
      <p className="mt-2 max-w-64 text-xs leading-relaxed text-muted-foreground">
        Select an anatomical structure to explore its anatomy, attachments, and function.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2 text-[10px] text-muted-foreground">
        <span className="rounded-full border border-border px-2 py-1">Click the model</span>
        <span className="rounded-full border border-border px-2 py-1">Search anatomy</span>
        <span className="rounded-full border border-border px-2 py-1">Use the tree</span>
      </div>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-secondary/25 p-3">
      <div className="micro-heading mb-2">{title}</div>
      {children}
    </section>
  );
}

function StructureTypeBadge({ structure }: { structure: AnatomicalStructure }) {
  const color = STRUCTURE_TYPE_COLORS[structure.type];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-heading text-[10px] uppercase tracking-[0.1em]"
      style={{ color, borderColor: `${color}55`, backgroundColor: `${color}14` }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {structure.type}
    </span>
  );
}

function OverviewTab({ structure }: { structure: AnatomicalStructure }) {
  const clinicalNotes = getClinicalNotes(parseSidedId(structure.id).baseId);
  const neurovascular = getNeurovascularInfo(structure.id);
  const activeNerveLesion = useAnatomyViewerStore((state) => state.activeNerveLesion);
  const setActiveNerveLesion = useAnatomyViewerStore((state) => state.setActiveNerveLesion);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  return (
    <div className="space-y-3">
      <DetailSection title="Description">
        <p className="text-xs leading-relaxed text-foreground/90">{structure.description}</p>
      </DetailSection>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <DetailSection title="Location">
          <p className="text-xs leading-relaxed text-muted-foreground">{structure.location}</p>
        </DetailSection>
        <DetailSection title="Associated joint">
          <p className="text-xs leading-relaxed text-muted-foreground">{structure.associatedJoint ?? "Not specified"}</p>
        </DetailSection>
      </div>
      {neurovascular ? (
        <DetailSection title="Innervation & blood supply (O-I-A-N-B)">
          <div className="space-y-2.5">
            <div>
              <div className="mb-0.5 flex items-center gap-2">
                <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Innervation</span>
                <span className="rounded-full border border-border bg-background/40 px-1.5 py-px font-heading text-[9px] text-muted-foreground">{neurovascular.roots}</span>
              </div>
              <p className="text-xs leading-relaxed text-foreground/90">{neurovascular.nerve}</p>
            </div>
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Arterial supply</div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{neurovascular.arteries.join(", ")}</p>
              {neurovascular.vesselIds.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1">
                  {neurovascular.vesselIds.map((baseVesselId) => {
                    const vesselId = resolveVesselStructureId(baseVesselId, structure.side);
                    const vessel = structureById.get(vesselId);
                    return (
                      <button
                        key={baseVesselId}
                        type="button"
                        className="cursor-pointer rounded-full border border-border bg-background/40 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                        onClick={() => selectStructure(vesselId, { focus: true })}
                      >
                        {vessel?.name ?? vesselId}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
            {neurovascular.lesionId ? (
              <button
                type="button"
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] text-primary transition-colors hover:bg-primary/20"
                onClick={() => setActiveNerveLesion(activeNerveLesion === neurovascular.lesionId ? null : neurovascular.lesionId ?? null)}
              >
                <Zap className="size-3" aria-hidden="true" />
                {activeNerveLesion === neurovascular.lesionId
                  ? "Clear lesion simulation"
                  : `Simulate ${nerveLesionById.get(neurovascular.lesionId)?.name ?? "nerve lesion"}`}
              </button>
            ) : null}
          </div>
        </DetailSection>
      ) : null}
      <DetailSection title="Anatomical notes">
        <ul className="space-y-2">
          {structure.anatomicalNotes.map((note) => (
            <li key={note} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <CircleDot className="mt-0.5 size-3 shrink-0 text-primary" aria-hidden="true" />
              {note}
            </li>
          ))}
        </ul>
      </DetailSection>
      {clinicalNotes.length > 0 ? (
        <DetailSection title="Clinical & injury context">
          <div className="space-y-2.5">
            {clinicalNotes.map((note) => (
              <div key={note.title}>
                <div className="text-xs font-medium text-foreground">{note.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{note.summary}</p>
              </div>
            ))}
            <p className="text-[10px] italic text-muted-foreground/80">Educational summary, not medical advice.</p>
          </div>
        </DetailSection>
      ) : null}
    </div>
  );
}

function FunctionTab({ structure }: { structure: AnatomicalStructure }) {
  const jointAngles = useAnatomyViewerStore((state) => state.jointAngles);
  const showMuscleFibers = useAnatomyViewerStore((state) => state.showMuscleFibers);
  const toggleShowMuscleFibers = useAnatomyViewerStore((state) => state.toggleShowMuscleFibers);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const setActiveJoint = useAnatomyViewerStore((state) => state.setActiveJoint);
  const baseId = parseSidedId(structure.id).baseId;
  const primeMovers = getJointPrimeMovers(structure);
  const behaviorNote = getMovementBehaviorNote(baseId);
  const isLeftMuscle = structure.type === "muscle" && (structure.id.endsWith("-left") || structure.id === "sternocleidomastoid-right");
  const isLeftConnective = (structure.type === "ligament" || structure.type === "tendon") && structure.id.endsWith("-left");
  const fiberSpec = structure.type === "muscle" ? getMuscleFiberSpec(structure.id) : null;
  const activation = isLeftMuscle ? getMuscleActivation(structure.id, jointAngles) : null;
  const strain = isLeftConnective ? getConnectiveTissueStrain(structure.id, jointAngles) : null;
  const showLiveState = Boolean(activation || strain || behaviorNote || primeMovers);

  return (
    <div className="space-y-3">
      {showLiveState ? (
        <DetailSection title="Live kinematic state">
          <div className="space-y-2">
            {activation ? (
              <div className="flex items-center gap-2 text-xs">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: activation.role === "agonist" ? "#FF6B4A" : "#4DA6FF" }}
                  aria-hidden="true"
                />
                <span className="text-foreground">
                  {activation.role === "agonist" ? "Agonist" : "Antagonist"} — {Math.round(activation.intensity * 100)}% activation at current joint angles
                </span>
              </div>
            ) : null}
            {strain ? (
              <div className="flex items-center gap-2 text-xs">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: strain.state === "taut" ? "#EF4444" : "#38BDF8" }}
                  aria-hidden="true"
                />
                <span className="text-foreground">
                  {strain.state === "taut" ? "Taut" : "Slack"} — {strain.strain > 0 ? "+" : ""}{Math.round(strain.strain * 100)}% length change at current joint angles
                </span>
              </div>
            ) : null}
            {!activation && !strain && (isLeftMuscle || isLeftConnective) ? (
              <p className="text-xs text-muted-foreground">Near neutral length and activation at the current joint angles.</p>
            ) : null}
            {behaviorNote ? <p className="text-xs leading-relaxed text-muted-foreground">{behaviorNote}</p> : null}
            {primeMovers ? (
              <button
                type="button"
                className="cursor-pointer rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] text-primary transition-colors hover:bg-primary/20"
                onClick={() => setActiveJoint(primeMovers.jointId)}
              >
                Open in Movement
              </button>
            ) : null}
          </div>
        </DetailSection>
      ) : null}
      {fiberSpec ? (
        <DetailSection title="Fiber architecture">
          <div className="space-y-1.5">
            <div className="text-xs text-foreground">
              <span className="capitalize">{fiberSpec.architecture}</span>
              {fiberSpec.pennationDeg > 0 ? ` · ~${fiberSpec.pennationDeg}° pennation` : " · longitudinal fibers"}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{fiberSpec.summary}</p>
            <button
              type="button"
              className="cursor-pointer rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] text-primary transition-colors hover:bg-primary/20"
              onClick={toggleShowMuscleFibers}
            >
              {showMuscleFibers ? "Hide 3D fibers" : "Show 3D fibers"}
            </button>
          </div>
        </DetailSection>
      ) : null}
      {primeMovers ? (
        <DetailSection title="Joint prime movers & stabilizers">
          <div className="space-y-2.5">
            {primeMovers.groups.map((group) => (
              <div key={group.movement}>
                <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{group.movement}</div>
                <div className="flex flex-wrap gap-1.5">
                  {group.primeMovers.map((id) => {
                    const mover = structureById.get(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className="cursor-pointer rounded-full border border-border bg-background/40 px-2 py-0.5 text-[11px] text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                        onClick={() => selectStructure(id, { focus: true })}
                      >
                        {mover?.name ?? id}
                      </button>
                    );
                  })}
                </div>
                {group.stabilizers && group.stabilizers.length > 0 ? (
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground">stabilized by</span>
                    {group.stabilizers.map((id) => {
                      const stabilizer = structureById.get(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          className="cursor-pointer rounded-full border border-border/60 bg-background/20 px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                          onClick={() => selectStructure(id, { focus: true })}
                        >
                          {stabilizer?.name ?? id}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </DetailSection>
      ) : null}
      <DetailSection title="Primary function">
        <div className="space-y-2">
          {structure.functions.map((item) => (
            <p key={item} className="text-sm leading-relaxed text-foreground">{item}</p>
          ))}
        </div>
      </DetailSection>
      <DetailSection title="Secondary functions">
        <ul className="space-y-2">
          {structure.secondaryFunctions.map((item) => (
            <li key={item} className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </DetailSection>
      {structure.stabilizationRole ? (
        <DetailSection title="Stabilization role">
          <p className="text-xs leading-relaxed text-muted-foreground">{structure.stabilizationRole}</p>
        </DetailSection>
      ) : null}
      {structure.biomechanics ? (
        <DetailSection title="Biomechanics">
          <p className="text-xs leading-relaxed text-muted-foreground">{structure.biomechanics}</p>
        </DetailSection>
      ) : null}
      <DetailSection title="Movements involved">
        <div className="flex flex-wrap gap-1.5">
          {structure.movements.map((movement) => (
            <span key={movement} className="inline-flex items-center gap-1 rounded-full border border-border bg-background/30 px-2 py-1 text-[11px] text-muted-foreground">
              <Move3d className="size-3 text-primary" aria-hidden="true" />
              {movement}
            </span>
          ))}
        </div>
      </DetailSection>
    </div>
  );
}

function RelatedTab({ structure }: { structure: AnatomicalStructure }) {
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const related = structure.relatedStructures
    .map((id) => structureById.get(id))
    .filter((candidate): candidate is AnatomicalStructure => Boolean(candidate));

  if (related.length === 0) {
    return <p className="text-xs text-muted-foreground">No related structures are available for this record.</p>;
  }

  return (
    <div className="grid gap-2">
      {related.map((candidate) => (
        <button
          key={candidate.id}
          type="button"
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-secondary/25 p-3 text-left transition-colors hover:bg-muted"
          onClick={() => selectStructure(candidate.id, { focus: true })}
        >
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: STRUCTURE_TYPE_COLORS[candidate.type] }}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium text-foreground">{candidate.name}</span>
            <span className="block truncate text-[11px] capitalize text-muted-foreground">
              {candidate.type} · {candidate.region}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function StructureDetails() {
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const clearSelection = useAnatomyViewerStore((state) => state.clearSelection);
  const bookmarkedIds = useAnatomyViewerStore((state) => state.bookmarkedIds);
  const toggleBookmark = useAnatomyViewerStore((state) => state.toggleBookmark);
  const structure = selectedIds.length > 0 ? structureById.get(selectedIds[0]) : undefined;

  if (!structure) return <EmptyDetails />;

  const bookmarked = bookmarkedIds.includes(structure.id);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-b border-border p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="micro-heading">Structure details</div>
            <h1 className="mt-2 font-heading text-base leading-tight font-semibold tracking-[0.06em] text-foreground uppercase">
              {structure.name}
            </h1>
            {structure.abbreviation ? (
              <div className="mt-1 font-heading text-xs font-medium text-primary">{structure.abbreviation}</div>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <StructureTypeBadge structure={structure} />
              {muscleLayerForStructure(structure) ? <span className="rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground">{muscleLayerForStructure(structure)}</span> : null}
              <span className="rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground">{structure.region}</span>
              <span className="rounded-full border border-border px-2 py-1 text-[10px] capitalize text-muted-foreground">
                {structure.side ?? "bilateral"}
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark structure"}
            className={cn(
              "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              bookmarked && "border-primary/40 bg-primary/12 text-primary",
            )}
            onClick={() => toggleBookmark(structure.id)}
          >
            <Bookmark className={cn("size-4", bookmarked && "fill-current")} aria-hidden="true" />
          </button>
        </div>
        {selectedIds.length > 1 ? (
          <div className="mt-3 rounded-lg border border-primary/25 bg-primary/8 p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-heading text-[10px] uppercase tracking-[0.1em] text-primary">
                {selectedIds.length} structures selected
              </span>
              <button type="button" className="cursor-pointer text-muted-foreground hover:text-foreground" aria-label="Clear selection" onClick={clearSelection}>
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {selectedIds.slice(1).map((id) => {
                const item = structureById.get(id);
                return item ? (
                  <span key={id} className="rounded-full bg-background/40 px-2 py-0.5 text-[10px] text-muted-foreground">
                    {item.name.replace(/^(Left|Right) /, "")}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        ) : null}
      </header>

      <Tabs defaultValue="overview" className="min-h-0 flex-1 flex-col">
        <div className="border-b border-border px-3 py-2">
          <TabsList className="w-full rounded-md">
            <TabsTrigger value="overview" className="rounded-sm">Overview</TabsTrigger>
            <TabsTrigger value="attachments" className="rounded-sm">Attachments</TabsTrigger>
            <TabsTrigger value="function" className="rounded-sm">Function</TabsTrigger>
            <TabsTrigger value="related" className="rounded-sm">Related</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="overview" className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
          <OverviewTab structure={structure} />
        </TabsContent>
        <TabsContent value="attachments" className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
          <AttachmentView structure={structure} />
        </TabsContent>
        <TabsContent value="function" className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
          <FunctionTab structure={structure} />
        </TabsContent>
        <TabsContent value="related" className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
          <RelatedTab structure={structure} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

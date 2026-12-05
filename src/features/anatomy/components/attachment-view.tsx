import { Crosshair } from "lucide-react";
import { structureById, STRUCTURE_TYPE_COLORS } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { Switch } from "@/components/ui/switch";
import type { AnatomicalStructure, AttachmentPoint } from "@/features/anatomy/types/anatomy";

function AttachmentCard({
  attachment,
  onView,
}: {
  attachment: AttachmentPoint;
  onView: (attachment: AttachmentPoint) => void;
}) {
  const color = attachment.kind === "origin" ? "var(--ligament)" : "var(--tendon)";
  return (
    <article className="rounded-lg border border-border bg-secondary/30 p-3">
      <div className="micro-heading flex items-center gap-2">
        <span className="size-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
        {attachment.kind}
      </div>
      <h4 className="mt-2 text-sm font-semibold text-foreground">{attachment.structureName}</h4>
      <p className="mt-1 text-xs font-medium text-primary">{attachment.landmark}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{attachment.description}</p>
      <button
        type="button"
        className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background/30 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        onClick={() => onView(attachment)}
      >
        <Crosshair className="size-3.5" aria-hidden="true" />
        View attachment
      </button>
    </article>
  );
}

export function AttachmentView({ structure }: { structure: AnatomicalStructure }) {
  const focusPosition = useAnatomyViewerStore((state) => state.focusPosition);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);
  const showAttachments = useAnatomyViewerStore((state) => state.showAttachments);
  const setShowAttachments = useAnatomyViewerStore((state) => state.setShowAttachments);
  const attachments = structure.attachmentPoints ?? [];
  const origin = attachments.find((attachment) => attachment.kind === "origin");
  const insertion = attachments.find((attachment) => attachment.kind === "insertion");

  const viewAttachment = (attachment: AttachmentPoint) => {
    const state = useAnatomyViewerStore.getState();
    if (!state.selectedIds.includes(attachment.structureId)) {
      selectStructure(attachment.structureId, { additive: true });
    }
    setShowAttachments(true);
    focusPosition(attachment.position, 0.72);
  };

  if (attachments.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-secondary/20 p-5 text-center">
        <p className="text-xs font-medium text-foreground">No attachment map in this prototype record</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          This structure can still be explored in the viewer. Attachment coordinates can be added without changing the UI.
        </p>
      </div>
    );
  }

  const linkedIds = Array.from(new Set([
    ...structure.relatedStructures,
    ...attachments.map((attachment) => attachment.structureId),
  ]));
  const linkedStructures = linkedIds
    .map((id) => structureById.get(id))
    .filter((candidate): candidate is AnatomicalStructure => Boolean(candidate));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/25 p-3">
        <div>
          <div className="text-xs font-medium text-foreground">3D attachment overlay</div>
          <div className="mt-0.5 text-[10px] text-muted-foreground">Highlights bone footprints, tendon path, and linked structures in 3D</div>
        </div>
        <Switch checked={showAttachments} onCheckedChange={setShowAttachments} size="sm" aria-label="Toggle 3D attachment overlay" />
      </div>
      <div className="rounded-xl border border-border bg-background/30 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="micro-heading">Attachment diagram</span>
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-ligament" />Origin</span>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-tendon" />Insertion</span>
          </div>
        </div>
        <svg viewBox="0 0 280 210" className="h-auto w-full" role="img" aria-label={`Attachment diagram for ${structure.name}`}>
          <defs>
            <linearGradient id="boneFade" x1="0" x2="1">
              <stop offset="0%" stopColor="#E7D5B2" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#E7D5B2" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <rect x="72" y="20" width="52" height="92" rx="24" fill="url(#boneFade)" stroke="#E7D5B2" strokeOpacity="0.42" />
          <rect x="156" y="98" width="52" height="92" rx="24" fill="url(#boneFade)" stroke="#E7D5B2" strokeOpacity="0.42" />
          <path d="M105 78 C126 92 145 102 176 134" fill="none" stroke="#65B8FF" strokeWidth="7" strokeLinecap="round" strokeOpacity="0.72" />
          <path d="M105 78 C126 92 145 102 176 134" fill="none" stroke="#65B8FF" strokeWidth="1.4" strokeDasharray="4 5" strokeOpacity="0.95" />
          {origin ? (
            <g>
              <circle cx="105" cy="78" r="10" fill="#67D5B0" fillOpacity="0.2" />
              <circle cx="105" cy="78" r="5" fill="#67D5B0" />
              <text x="54" y="62" fill="#E8EDF3" fontSize="10" fontFamily="monospace">ORIGIN</text>
            </g>
          ) : null}
          {insertion ? (
            <g>
              <circle cx="176" cy="134" r="10" fill="#E6B76A" fillOpacity="0.2" />
              <circle cx="176" cy="134" r="5" fill="#E6B76A" />
              <text x="151" y="164" fill="#E8EDF3" fontSize="10" fontFamily="monospace">INSERTION</text>
            </g>
          ) : null}
          <text x="80" y="128" fill="#98A4B3" fontSize="10">{origin?.structureName.replace(/^(Left|Right) /, "") ?? "Proximal bone"}</text>
          <text x="151" y="94" fill="#98A4B3" fontSize="10">{insertion?.structureName.replace(/^(Left|Right) /, "") ?? "Distal bone"}</text>
        </svg>
      </div>
      <div className="grid gap-3">
        {attachments.map((attachment) => (
          <AttachmentCard key={attachment.id} attachment={attachment} onView={viewAttachment} />
        ))}
      </div>
      <section className="rounded-lg border border-border bg-secondary/25 p-3">
        <div className="micro-heading">Tendon path & linked structures</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {linkedStructures.map((linked) => (
            <button key={linked.id} type="button" className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background/40 px-2 py-1 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => selectStructure(linked.id, { focus: true })}>
              <span className="size-1.5 rounded-full" style={{ backgroundColor: STRUCTURE_TYPE_COLORS[linked.type] }} />
              {linked.name}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

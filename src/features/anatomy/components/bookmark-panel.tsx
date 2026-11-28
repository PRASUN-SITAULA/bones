import { Bookmark, Trash2, X } from "lucide-react";
import { STRUCTURE_TYPE_COLORS, structureById } from "@/features/anatomy/data/mock-structures";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";

export function BookmarkPanel() {
  const open = useAnatomyViewerStore((state) => state.bookmarksOpen);
  const setOpen = useAnatomyViewerStore((state) => state.setBookmarksOpen);
  const bookmarkedIds = useAnatomyViewerStore((state) => state.bookmarkedIds);
  const toggleBookmark = useAnatomyViewerStore((state) => state.toggleBookmark);
  const selectStructure = useAnatomyViewerStore((state) => state.selectStructure);

  if (!open) return null;

  const bookmarks = bookmarkedIds
    .map((id) => structureById.get(id))
    .filter((structure): structure is NonNullable<typeof structure> => Boolean(structure));

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Bookmarks">
      <button type="button" className="absolute inset-0 cursor-default bg-black/42" aria-label="Close bookmarks" onClick={() => setOpen(false)} />
      <aside className="scientific-panel absolute top-3 right-3 bottom-3 flex w-[min(22rem,calc(100%-1.5rem))] flex-col rounded-xl border">
        <div className="flex items-center justify-between border-b border-border p-4">
          <div>
            <div className="micro-heading">Bookmarks</div>
            <p className="mt-1 text-[11px] text-muted-foreground">Saved structures in this browser.</p>
          </div>
          <button
            type="button"
            aria-label="Close bookmarks"
            className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => setOpen(false)}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
          {bookmarks.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <Bookmark className="mb-3 size-7 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No bookmarks yet</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Select a structure and use the bookmark button in the details panel.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {bookmarks.map((structure) => (
                <article key={structure.id} className="flex items-center gap-3 rounded-lg border border-border bg-secondary/25 p-3">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                    onClick={() => {
                      selectStructure(structure.id, { focus: true });
                      setOpen(false);
                    }}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: STRUCTURE_TYPE_COLORS[structure.type] }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-foreground">{structure.name}</span>
                      <span className="block truncate text-[11px] capitalize text-muted-foreground">
                        {structure.type} · {structure.region}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${structure.name} bookmark`}
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    onClick={() => toggleBookmark(structure.id)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

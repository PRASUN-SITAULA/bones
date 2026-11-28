import { PanelBottom, X } from "lucide-react";
import { AnatomyExplorer } from "@/features/anatomy/components/anatomy-explorer";
import { AnatomySearch } from "@/features/anatomy/components/anatomy-search";
import { AnatomyViewer } from "@/features/anatomy/components/anatomy-viewer";
import { AppHeader } from "@/features/anatomy/components/app-header";
import { BookmarkPanel } from "@/features/anatomy/components/bookmark-panel";
import { StructureDetails } from "@/features/anatomy/components/structure-details";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { cn } from "@/lib/utils";

export function AnatomyExplorerPage() {
  const leftPanelOpen = useAnatomyViewerStore((state) => state.leftPanelOpen);
  const rightPanelOpen = useAnatomyViewerStore((state) => state.rightPanelOpen);
  const learningMode = useAnatomyViewerStore((state) => state.learningMode);
  const mobileNavigationOpen = useAnatomyViewerStore((state) => state.mobileNavigationOpen);
  const setMobileNavigationOpen = useAnatomyViewerStore((state) => state.setMobileNavigationOpen);
  const mobileDetailsOpen = useAnatomyViewerStore((state) => state.mobileDetailsOpen);
  const setMobileDetailsOpen = useAnatomyViewerStore((state) => state.setMobileDetailsOpen);
  const selectedCount = useAnatomyViewerStore((state) => state.selectedIds.length);

  const showDesktopLeft = leftPanelOpen && !learningMode;
  const showDesktopRight = rightPanelOpen && !learningMode;

  return (
    <div className="flex h-screen min-h-0 flex-col overflow-hidden bg-background text-foreground">
      <AppHeader />
      <div className="border-b border-border bg-background px-3 py-2 md:hidden">
        <AnatomySearch />
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className={cn(
            "hidden w-[290px] shrink-0 border-r border-border transition-[width] lg:block",
            !showDesktopLeft && "w-0 overflow-hidden border-r-0",
          )}
          aria-hidden={!showDesktopLeft}
        >
          {showDesktopLeft ? <AnatomyExplorer /> : null}
        </aside>

        <main className="min-w-0 flex-1">
          <AnatomyViewer />
        </main>

        <aside
          className={cn(
            "hidden w-[360px] shrink-0 border-l border-border bg-panel-secondary transition-[width] xl:block",
            !showDesktopRight && "w-0 overflow-hidden border-l-0",
          )}
          aria-hidden={!showDesktopRight}
        >
          {showDesktopRight ? <StructureDetails /> : null}
        </aside>
      </div>

      {mobileNavigationOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Anatomy navigation">
          <button
            type="button"
            className="absolute inset-0 cursor-default bg-black/46"
            aria-label="Close anatomy navigation"
            onClick={() => setMobileNavigationOpen(false)}
          />
          <aside className="absolute top-0 bottom-0 left-0 w-[min(20rem,88vw)] border-r border-border bg-panel-secondary shadow-2xl">
            <div className="flex justify-end border-b border-border p-2">
              <button
                type="button"
                aria-label="Close navigation"
                className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setMobileNavigationOpen(false)}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <AnatomyExplorer />
          </aside>
        </div>
      ) : null}

      {selectedCount > 0 && mobileDetailsOpen ? (
        <div className="fixed inset-x-0 bottom-0 z-40 h-[58vh] rounded-t-2xl border-t border-border bg-panel-secondary shadow-2xl xl:hidden" role="dialog" aria-label="Structure details">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <PanelBottom className="size-4" aria-hidden="true" />
              <span className="font-heading text-[10px] uppercase tracking-[0.12em]">Structure details</span>
            </div>
            <button
              type="button"
              aria-label="Close details"
              className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setMobileDetailsOpen(false)}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="h-[calc(100%-3rem)]">
            <StructureDetails />
          </div>
        </div>
      ) : null}

      <BookmarkPanel />
    </div>
  );
}

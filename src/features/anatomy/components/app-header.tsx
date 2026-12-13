import { useEffect, useState } from "react";
import { Bookmark, Bone, HelpCircle, Menu, Moon, PanelLeft, PanelRight, Sun, User, X } from "lucide-react";
import { AnatomySearch } from "@/features/anatomy/components/anatomy-search";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

function HeaderIconButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            onClick={onClick}
            className={cn(
              "cursor-pointer rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
              active && "bg-muted text-primary",
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function AppHeader() {
  const [helpOpen, setHelpOpen] = useState(false);
  const bookmarkedCount = useAnatomyViewerStore((state) => state.bookmarkedIds.length);
  const bookmarksOpen = useAnatomyViewerStore((state) => state.bookmarksOpen);
  const setBookmarksOpen = useAnatomyViewerStore((state) => state.setBookmarksOpen);
  const learningMode = useAnatomyViewerStore((state) => state.learningMode);
  const setLearningMode = useAnatomyViewerStore((state) => state.setLearningMode);
  const toggleLeftPanel = useAnatomyViewerStore((state) => state.toggleLeftPanel);
  const toggleRightPanel = useAnatomyViewerStore((state) => state.toggleRightPanel);
  const leftPanelOpen = useAnatomyViewerStore((state) => state.leftPanelOpen);
  const rightPanelOpen = useAnatomyViewerStore((state) => state.rightPanelOpen);
  const setMobileNavigationOpen = useAnatomyViewerStore((state) => state.setMobileNavigationOpen);
  const mobileNavigationOpen = useAnatomyViewerStore((state) => state.mobileNavigationOpen);
  const theme = useAnatomyViewerStore((state) => state.theme);
  const toggleTheme = useAnatomyViewerStore((state) => state.toggleTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background px-3 sm:px-4">
      <div className="flex min-w-fit items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="cursor-pointer rounded-md text-muted-foreground lg:hidden"
          aria-label="Open anatomy navigation"
          onClick={() => setMobileNavigationOpen(!mobileNavigationOpen)}
        >
          <Menu className="size-4" aria-hidden="true" />
        </Button>
        <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-panel">
          <Bone className="size-5 text-bone" aria-hidden="true" />
        </div>
        <div className="hidden sm:block">
          <div className="font-heading text-sm font-semibold tracking-[0.18em] text-foreground">ANATOMY</div>
          <div className="-mt-0.5 text-[11px] tracking-wide text-muted-foreground">Explorer</div>
        </div>
      </div>

      <div className="hidden min-w-0 flex-1 justify-center px-2 md:flex">
        <AnatomySearch />
      </div>

      <div className="ml-auto flex items-center gap-1.5 md:ml-0">
        <div className="mr-1 hidden items-center gap-2 border border-border bg-secondary/60 px-2.5 py-1.5 md:flex">
          <span className="text-[11px] text-muted-foreground">Learning mode</span>
          <Switch checked={learningMode} onCheckedChange={(checked) => setLearningMode(checked)} size="sm" aria-label="Toggle learning mode" />
        </div>
        <div className="hidden lg:flex">
          <HeaderIconButton label="Toggle anatomy panel" onClick={toggleLeftPanel} active={leftPanelOpen}>
            <PanelLeft className="size-4" aria-hidden="true" />
          </HeaderIconButton>
        </div>
        <HeaderIconButton
          label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
        </HeaderIconButton>
        <div className="relative">
          <HeaderIconButton label="Bookmarks" onClick={() => setBookmarksOpen(!bookmarksOpen)} active={bookmarksOpen}>
            <Bookmark className="size-4" aria-hidden="true" />
          </HeaderIconButton>
          {bookmarkedCount > 0 ? (
            <span className="pointer-events-none absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 font-heading text-[9px] font-semibold text-primary-foreground">
              {bookmarkedCount}
            </span>
          ) : null}
        </div>
        <div className="relative">
          <HeaderIconButton label="Help and shortcuts" onClick={() => setHelpOpen(!helpOpen)} active={helpOpen}>
            {helpOpen ? <X className="size-4" aria-hidden="true" /> : <HelpCircle className="size-4" aria-hidden="true" />}
          </HeaderIconButton>
          {helpOpen ? (
            <div className="scientific-panel absolute top-10 right-0 z-50 w-72 rounded-lg border p-4">
              <div className="micro-heading mb-2">Viewer help</div>
              <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                <li><span className="text-foreground">Drag</span> to orbit the anatomy model.</li>
                <li><span className="text-foreground">Scroll</span> to zoom and right-drag to pan.</li>
                <li><span className="text-foreground">Click</span> a structure to inspect it.</li>
                <li><span className="text-foreground">Shift + click</span> to select multiple structures.</li>
                <li><span className="text-foreground">{typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac") ? "⌘" : "Ctrl"} K</span> opens global search.</li>
              </ul>
            </div>
          ) : null}
        </div>
        <div className="hidden lg:flex">
          <HeaderIconButton label="Toggle details panel" onClick={toggleRightPanel} active={rightPanelOpen}>
            <PanelRight className="size-4" aria-hidden="true" />
          </HeaderIconButton>
        </div>
        <div className="ml-1 flex size-8 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground" aria-label="Guest user">
          <User className="size-4" aria-hidden="true" />
        </div>
      </div>
    </header>
  );
}

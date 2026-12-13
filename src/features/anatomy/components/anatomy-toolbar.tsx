import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bone,
  HeartPulse,
  BicepsFlexed,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  Hand,
  Layers,
  Link,
  Maximize,
  Minimize,
  RotateCcw,
  ScanEye,
  Scissors,
  Spline,
  Tag,
  Tags,
  Target,
  Waves,
  Zap,
} from "lucide-react";
import { useAnatomyViewerStore } from "@/features/anatomy/stores/anatomy-viewer-store";
import type { CameraView, LabelMode, StructureType, ViewMode } from "@/features/anatomy/types/anatomy";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

function ToolbarButton({
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            className={cn(
              "cursor-pointer rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
              active && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary",
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

function nextLabelMode(mode: LabelMode): LabelMode {
  if (mode === "off") return "selected";
  if (mode === "selected") return "all";
  return "off";
}

export function AnatomyToolbar() {
  const [fullscreen, setFullscreen] = useState(false);
  const layerVisibility = useAnatomyViewerStore((state) => state.layerVisibility);
  const setLayerVisibility = useAnatomyViewerStore((state) => state.setLayerVisibility);
  const labelMode = useAnatomyViewerStore((state) => state.labelMode);
  const setLabelMode = useAnatomyViewerStore((state) => state.setLabelMode);
  const viewMode = useAnatomyViewerStore((state) => state.viewMode);
  const setViewMode = useAnatomyViewerStore((state) => state.setViewMode);
  const requestCameraView = useAnatomyViewerStore((state) => state.requestCameraView);
  const resetCamera = useAnatomyViewerStore((state) => state.resetCamera);
  const cameraControlMode = useAnatomyViewerStore((state) => state.cameraControlMode);
  const toggleCameraControlMode = useAnatomyViewerStore((state) => state.toggleCameraControlMode);
  const nudgeCameraY = useAnatomyViewerStore((state) => state.nudgeCameraY);
  const selectedIds = useAnatomyViewerStore((state) => state.selectedIds);
  const hiddenIds = useAnatomyViewerStore((state) => state.hiddenIds);
  const hideSelectedStructures = useAnatomyViewerStore((state) => state.hideSelectedStructures);
  const restoreHiddenStructures = useAnatomyViewerStore((state) => state.restoreHiddenStructures);
  const superficialMuscleMode = useAnatomyViewerStore((state) => state.superficialMuscleMode);
  const cycleSuperficialMuscleMode = useAnatomyViewerStore((state) => state.cycleSuperficialMuscleMode);
  const showAttachments = useAnatomyViewerStore((state) => state.showAttachments);
  const toggleShowAttachments = useAnatomyViewerStore((state) => state.toggleShowAttachments);
  const showMuscleFibers = useAnatomyViewerStore((state) => state.showMuscleFibers);
  const toggleShowMuscleFibers = useAnatomyViewerStore((state) => state.toggleShowMuscleFibers);
  const focusSelectedStructure = useAnatomyViewerStore((state) => state.focusSelectedStructure);
  const clippingEnabled = useAnatomyViewerStore((state) => state.clippingEnabled);
  const setClippingEnabled = useAnatomyViewerStore((state) => state.setClippingEnabled);
  const nerveLesionPanelOpen = useAnatomyViewerStore((state) => state.nerveLesionPanelOpen);
  const activeNerveLesion = useAnatomyViewerStore((state) => state.activeNerveLesion);
  const setNerveLesionPanelOpen = useAnatomyViewerStore((state) => state.setNerveLesionPanelOpen);

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const cameraButtons: { view: CameraView; label: string; icon: React.ReactNode }[] = [
    { view: "front", label: "Front view", icon: <span className="font-heading text-[10px]">F</span> },
    { view: "back", label: "Back view", icon: <span className="font-heading text-[10px]">B</span> },
    { view: "left", label: "Left view", icon: <ArrowLeft className="size-3.5" aria-hidden="true" /> },
    { view: "right", label: "Right view", icon: <ArrowRight className="size-3.5" aria-hidden="true" /> },
    { view: "top", label: "Top view", icon: <ArrowUp className="size-3.5" aria-hidden="true" /> },
    { view: "bottom", label: "Bottom view", icon: <ArrowDown className="size-3.5" aria-hidden="true" /> },
  ];

  const layerButtons: { type: StructureType; label: string; icon: React.ReactNode }[] = [
    { type: "bone", label: "Show or hide bones", icon: <Bone className="size-3.5" aria-hidden="true" /> },
    { type: "ligament", label: "Show or hide ligaments", icon: <Link className="size-3.5" aria-hidden="true" /> },
    { type: "tendon", label: "Show or hide tendons", icon: <Spline className="size-3.5" aria-hidden="true" /> },
    { type: "muscle", label: "Show or hide muscles", icon: <BicepsFlexed className="size-3.5" aria-hidden="true" /> },
    { type: "vessel", label: "Show or hide vessels", icon: <HeartPulse className="size-3.5" aria-hidden="true" /> },
  ];

  const captureScreenshot = () => {
    const canvas = document.querySelector<HTMLCanvasElement>("#anatomy-viewer-shell canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `anatomy-explorer-${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const toggleFullscreen = async () => {
    const shell = document.getElementById("anatomy-viewer-shell");
    if (!shell) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      setFullscreen(false);
    } else {
      await shell.requestFullscreen();
      setFullscreen(true);
    }
  };

  const chooseViewMode = (mode: ViewMode) => {
    if (mode === "isolated" && selectedIds.length === 0) return;
    setViewMode(mode);
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-3">
      <div className="scientific-panel pointer-events-auto flex max-w-[calc(100vw-1.5rem)] items-center gap-1 overflow-x-auto rounded-xl border px-2 py-1.5 scrollbar-thin">
        <div className="flex items-center gap-0.5">
          {cameraButtons.map((button) => (
            <ToolbarButton key={button.view} label={button.label} onClick={() => requestCameraView(button.view)}>
              {button.icon}
            </ToolbarButton>
          ))}
          <ToolbarButton
            label={cameraControlMode === "pan" ? "Pan mode active (click for orbit)" : "Pan mode (drag to move X/Y)"}
            active={cameraControlMode === "pan"}
            onClick={toggleCameraControlMode}
          >
            <Hand className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label="Move camera up (W / ↑)" onClick={() => nudgeCameraY(0.45)}>
            <ChevronUp className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label="Move camera down (S / ↓)" onClick={() => nudgeCameraY(-0.45)}>
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label="Reset camera" onClick={resetCamera}>
            <RotateCcw className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label={selectedIds.length > 0 ? "Frame selected structure" : "Select a structure to frame"}
            disabled={selectedIds.length === 0}
            onClick={focusSelectedStructure}
          >
            <Target className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <div className="flex items-center gap-0.5">
          {layerButtons.map((button) => (
            <ToolbarButton
              key={button.type}
              label={button.label}
              active={layerVisibility[button.type]}
              onClick={() => setLayerVisibility(button.type, !layerVisibility[button.type])}
            >
              {button.icon}
            </ToolbarButton>
          ))}
          <ToolbarButton
            label={superficialMuscleMode === "solid" ? "Fade outer muscles" : superficialMuscleMode === "faded" ? "Hide outer muscles" : "Show outer muscles solid"}
            active={superficialMuscleMode !== "solid"}
            onClick={cycleSuperficialMuscleMode}
          >
            <Layers className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton
            label={labelMode === "off" ? "Enable selected labels" : labelMode === "selected" ? "Show all labels" : "Hide labels"}
            active={labelMode !== "off"}
            onClick={() => setLabelMode(nextLabelMode(labelMode))}
          >
            {labelMode === "all" ? <Tags className="size-3.5" aria-hidden="true" /> : <Tag className="size-3.5" aria-hidden="true" />}
          </ToolbarButton>
          <ToolbarButton label={showAttachments ? "Hide 3D attachments" : "Show 3D attachments"} active={showAttachments} onClick={toggleShowAttachments}>
            <Crosshair className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label={showMuscleFibers ? "Hide muscle fiber direction" : "Show muscle fiber direction"} active={showMuscleFibers} onClick={toggleShowMuscleFibers}>
            <Waves className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label={clippingEnabled ? "Hide cross-section slicer" : "Show cross-section slicer"} active={clippingEnabled} onClick={() => setClippingEnabled(!clippingEnabled)}>
            <Scissors className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label={nerveLesionPanelOpen ? "Hide nerve lesion simulator" : "Show nerve lesion simulator"}
            active={nerveLesionPanelOpen || activeNerveLesion !== null}
            onClick={() => setNerveLesionPanelOpen(!nerveLesionPanelOpen)}
          >
            <Zap className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label="Normal view" active={viewMode === "normal"} onClick={() => chooseViewMode("normal")}>
            <Eye className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label="X-ray view" active={viewMode === "xray"} onClick={() => chooseViewMode("xray")}>
            <ScanEye className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label={selectedIds.length > 0 ? "Isolate selected structure" : "Select a structure to isolate"}
            active={viewMode === "isolated"}
            disabled={selectedIds.length === 0}
            onClick={() => chooseViewMode("isolated")}
          >
            <Focus className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label={selectedIds.length > 0 ? "Hide selected structures" : "Select structures to hide"}
            disabled={selectedIds.length === 0}
            onClick={hideSelectedStructures}
          >
            <EyeOff className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label="Restore hidden structures" disabled={hiddenIds.length === 0} onClick={restoreHiddenStructures}>
            <Eye className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <Separator orientation="vertical" className="mx-1 h-6" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton label="Download viewer screenshot" onClick={captureScreenshot}>
            <Camera className="size-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"} onClick={() => void toggleFullscreen()}>
            {fullscreen ? <Minimize className="size-3.5" aria-hidden="true" /> : <Maximize className="size-3.5" aria-hidden="true" />}
          </ToolbarButton>
        </div>
      </div>
    </div>
  );
}

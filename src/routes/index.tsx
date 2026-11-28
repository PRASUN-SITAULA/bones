import { createFileRoute } from "@tanstack/react-router";
import { AnatomyExplorerPage } from "@/features/anatomy/components/anatomy-explorer-page";

export const Route = createFileRoute("/")({
  component: AnatomyExplorerPage,
});

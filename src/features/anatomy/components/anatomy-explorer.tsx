import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnatomySystems } from "@/features/anatomy/components/anatomy-systems";
import { AnatomyTree } from "@/features/anatomy/components/anatomy-tree";

export function AnatomyExplorer() {
  return (
    <div className="flex h-full min-h-0 flex-col bg-panel-secondary">
      <div className="border-b border-border px-4 py-3">
        <div className="micro-heading">Anatomy Explorer</div>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Navigate regions, structures, and anatomical systems.
        </p>
      </div>
      <Tabs defaultValue="structures" className="min-h-0 flex-1 flex-col">
        <div className="border-b border-border px-3 py-2">
          <TabsList className="w-full rounded-md" variant="default">
            <TabsTrigger value="structures" className="rounded-sm">Structures</TabsTrigger>
            <TabsTrigger value="systems" className="rounded-sm">Systems</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="structures" className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          <AnatomyTree />
        </TabsContent>
        <TabsContent value="systems" className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          <AnatomySystems />
        </TabsContent>
      </Tabs>
    </div>
  );
}

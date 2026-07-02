"use client";

import { useMemo, useState } from "react";
import { Plus, FileText, ChevronRight, Settings } from "lucide-react";
import { useSpaces, usePageTree, useSpace } from "@/lib/queries";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { SkeletonSpaceHome } from "@/components/common/skeletons";
import { TemplatePickerDialog } from "./TemplatePickerDialog";
import { SpaceMembersAvatars } from "@/components/common/SpaceMembersAvatars";
import { SpaceSettingsDialog } from "./panels/SpaceSettingsDialog";
import { PageContainer } from "@/components/layout/PageContainer";

export function SpaceHome({ space }: { space: string }) {
  const { data: spaces } = useSpaces();
  const { data: spaceDetail } = useSpace(space);
  const { data: items, isLoading } = usePageTree(space);
  const { goToPage } = useRouter();
  const [templateOpen, setTemplateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const current = spaceDetail ?? spaces?.find((s) => s.name === space);
  const canEdit = current?.can_edit !== false;
  const canAdmin = !!current?.can_admin;
  const rootPages = useMemo(
    () => (items ?? []).filter((p) => !p.parent_page),
    [items],
  );

  const childCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of items ?? []) {
      if (p.parent_page)
        counts.set(p.parent_page, (counts.get(p.parent_page) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const createRootPage = () => setTemplateOpen(true);

  if (isLoading) {
    return <SkeletonSpaceHome />;
  }

  return (
    <PageContainer>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {current?.space_name ?? space}
            </h1>
            {current?.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {current.description}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <SpaceMembersAvatars members={spaceDetail?.members} />
          {canAdmin && current && (
            <Button variant="outline" onClick={() => setSettingsOpen(true)}>
              <Settings className="mr-1 h-4 w-4" /> Settings
            </Button>
          )}
          {canEdit && (
            <Button onClick={createRootPage}>
              <Plus className="mr-1 h-4 w-4" /> New page
            </Button>
          )}
        </div>
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Pages
      </h2>

      {rootPages.length === 0 ? (
        canEdit ? (
          <button
            onClick={createRootPage}
            className="w-full rounded-lg border border-dashed px-4 py-10 text-center text-muted-foreground hover:bg-accent"
          >
            No pages yet. Create the first page in this space.
          </button>
        ) : (
          <p className="rounded-lg border border-dashed px-4 py-10 text-center text-muted-foreground">
            No pages in this space yet.
          </p>
        )
      ) : (
        <ul className="divide-y rounded-lg border">
          {rootPages.map((p) => (
            <li key={p.name}>
              <button
                onClick={() => goToPage(space, p.name)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent/50"
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {p.title || "Untitled"}
                </span>
                {childCount.get(p.name) ? (
                  <span className="text-xs text-muted-foreground">
                    {childCount.get(p.name)} sub-pages
                  </span>
                ) : null}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <TemplatePickerDialog
        space={space}
        open={templateOpen}
        onOpenChange={setTemplateOpen}
      />
      {spaceDetail && canAdmin && (
        <SpaceSettingsDialog
          space={spaceDetail}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
        />
      )}
    </PageContainer>
  );
}

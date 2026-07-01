"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  FileText,
  Lock,
  Layers,
  Search,
  ChevronRight,
} from "lucide-react";
import { useSpaces } from "@/lib/queries";
import { useRouter } from "@/lib/router";
import type { Space } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SkeletonSpacesOverview } from "@/components/common/skeletons";
import { CreateSpaceDialog } from "@/components/layout/CreateSpaceDialog";
import { SpaceIconDisplay } from "@/components/common/livro-icons";

function SpaceCard({ space, onOpen }: { space: Space; onOpen: () => void }) {
  const pages = space.page_count ?? 0;

  return (
    <button
      onClick={onOpen}
      className="group grid w-full grid-cols-[3rem_1fr_auto] grid-rows-[auto_auto_auto] gap-x-4 gap-y-0.5 rounded-xl border border-border/60 p-4 text-left transition-colors hover:bg-accent/50"
    >
      <SpaceIconDisplay
        icon={space.icon}
        name={space.space_name}
        className="col-start-1 row-start-1 row-span-3 h-12 w-12 self-start rounded-xl"
        iconClassName="h-5 w-5"
      />

      <div className="col-start-2 row-start-1 flex min-w-0 items-center gap-1.5 self-start">
        <h3 className="truncate font-semibold leading-tight">
          {space.space_name}
        </h3>
        {space.is_restricted ? (
          <Lock
            className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
            aria-label="Restricted"
          />
        ) : null}
      </div>

      <ChevronRight className="col-start-3 row-start-1 row-span-3 h-4 w-4 self-center text-muted-foreground opacity-40 transition-opacity group-hover:opacity-100" />

      <p className="col-start-2 row-start-2 min-h-5 line-clamp-1 text-sm leading-5 text-muted-foreground">
        {space.description || "\u00A0"}
      </p>

      <p className="col-start-2 row-start-3 flex items-center gap-1.5 self-start text-xs text-muted-foreground">
        <FileText className="h-3.5 w-3.5 shrink-0" />
        {pages} {pages === 1 ? "page" : "pages"}
      </p>
    </button>
  );
}

export function SpacesOverview() {
  const { data: spaces, isLoading } = useSpaces();
  const { goToSpace } = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");

  const stats = useMemo(() => {
    const list = spaces ?? [];
    return {
      spaces: list.length,
      pages: list.reduce((sum, s) => sum + (s.page_count ?? 0), 0),
    };
  }, [spaces]);

  const filtered = useMemo(() => {
    const list = spaces ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.space_name.toLowerCase().includes(q) ||
        s.space_key?.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q),
    );
  }, [spaces, query]);

  if (isLoading) {
    return (
      <>
        <SkeletonSpacesOverview />
        <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-6 md:px-8">
      {/* Hero */}
      <div className="mb-8 rounded-2xl bg-gradient-to-br from-warm-subtle via-background to-brand-subtle/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Spaces
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
              Browse and organize your team&apos;s knowledge. Each space is a
              home for related pages, guides, and docs.
            </p>
            {stats.spaces > 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                {stats.spaces} {stats.spaces === 1 ? "space" : "spaces"}
                {" · "}
                {stats.pages} {stats.pages === 1 ? "page" : "pages"}
              </p>
            )}
          </div>
          <Button
            className="shrink-0 self-start md:mt-9"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Create space
          </Button>
        </div>
      </div>

      {(spaces ?? []).length === 0 ? (
        <button
          onClick={() => setCreateOpen(true)}
          className="w-full rounded-xl px-4 py-16 text-center text-muted-foreground hover:bg-accent/60"
        >
          <p className="font-medium text-foreground">Create your first space</p>
          <p className="mt-1 text-sm">
            Group related pages, guides, and docs in one place.
          </p>
        </button>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Your spaces
              {query ? (
                <span className="ml-2 font-normal normal-case tracking-normal">
                  ({filtered.length} of {spaces!.length})
                </span>
              ) : null}
            </h2>
            {(spaces ?? []).length > 2 && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search spaces..."
                  className="border-0 bg-accent/40 pl-9 shadow-none focus-visible:ring-1"
                />
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No spaces match &ldquo;{query}&rdquo;
            </p>
          ) : (
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              {filtered.map((s) => (
                <SpaceCard
                  key={s.name}
                  space={s}
                  onOpen={() => goToSpace(s.name)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

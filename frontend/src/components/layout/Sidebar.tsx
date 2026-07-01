'use client';

import { useState } from 'react';
import { Check, ChevronsUpDown, Plus, BookOpen, Layers, Star, Clock, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSpaces, useFavorites, useRecentPages } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { Button } from '@/components/ui/button';
import { SkeletonSidebarRow } from '@/components/common/skeletons';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageTree } from './PageTree';
import { CreateSpaceDialog } from './CreateSpaceDialog';
import { SpaceIconDisplay } from '@/components/common/livro-icons';

function SpaceIcon({ icon, name }: { icon?: string | null; name: string }) {
  return <SpaceIconDisplay icon={icon} name={name} />;
}

function PageLinks({
  pages,
  onOpen,
}: {
  pages: { name: string; title: string; space: string }[];
  onOpen: (space: string, page: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {pages.map((p) => (
        <li key={p.name}>
          <button
            onClick={() => onOpen(p.space, p.name)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
            <span className="min-w-0 flex-1 truncate text-left">{p.title || 'Untitled'}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Sidebar() {
  const { data: spaces, isLoading } = useSpaces();
  const { data: favorites } = useFavorites();
  const { data: recent } = useRecentPages();
  const { route, goToSpace, goToPage, goHome } = useRouter();
  const [createOpen, setCreateOpen] = useState(false);

  const currentSpace = spaces?.find((s) => s.name === route.spaceKey);

  return (
    <aside className="flex h-full w-64 flex-col border-r border-brand/10 bg-sidebar">
      <div className="flex h-14 items-center gap-2 border-b border-brand/10 px-3">
        <button onClick={goHome} className="flex items-center gap-2 font-semibold text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/10">
            <BookOpen className="h-4 w-4 text-brand" />
          </span>
          <span>Livro Docs</span>
        </button>
      </div>
      <Separator />

      <div className="p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2 rounded-md border border-brand/10 bg-background px-2 py-1.5 text-sm shadow-sm hover:border-brand/20 hover:bg-accent">
              {currentSpace ? (
                <>
                  <SpaceIcon icon={currentSpace.icon} name={currentSpace.space_name} />
                  <span className="min-w-0 flex-1 truncate text-left font-medium">
                    {currentSpace.space_name}
                  </span>
                </>
              ) : (
                <>
                  <Layers className="h-5 w-5 text-muted-foreground" />
                  <span className="flex-1 text-left text-muted-foreground">All spaces</span>
                </>
              )}
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[244px]">
            <DropdownMenuItem onClick={goHome}>
              <Layers className="h-4 w-4" /> All spaces
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {(spaces ?? []).map((s) => (
              <DropdownMenuItem key={s.name} onClick={() => goToSpace(s.name)}>
                <SpaceIcon icon={s.icon} name={s.space_name} />
                <span className="min-w-0 flex-1 truncate">{s.space_name}</span>
                {s.name === route.spaceKey && <Check className="h-4 w-4" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Create space
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Separator />

      <ScrollArea className="flex-1">
        {currentSpace ? (
          <PageTree space={currentSpace.name} />
        ) : (
          <div className="p-2">
            <p className="px-1 pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Spaces
            </p>
            {isLoading ? (
              <div className="space-y-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <SkeletonSidebarRow key={i} />
                ))}
              </div>
            ) : (spaces ?? []).length === 0 ? (
              <Button variant="outline" className="w-full" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1 h-4 w-4" /> Create your first space
              </Button>
            ) : (
              <ul className="space-y-0.5">
                {spaces!.map((s) => (
                  <li key={s.name}>
                    <button
                      onClick={() => goToSpace(s.name)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground'
                      )}
                    >
                      <SpaceIcon icon={s.icon} name={s.space_name} />
                      <span className="min-w-0 flex-1 truncate text-left">{s.space_name}</span>
                      <span className="text-xs text-muted-foreground">{s.page_count ?? 0}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {(favorites ?? []).length > 0 && (
              <div className="mt-5">
                <p className="flex items-center gap-1.5 px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Star className="h-3.5 w-3.5" /> Starred
                </p>
                <PageLinks pages={favorites!} onOpen={goToPage} />
              </div>
            )}

            {(recent ?? []).length > 0 && (
              <div className="mt-5">
                <p className="flex items-center gap-1.5 px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" /> Recent
                </p>
                <PageLinks pages={recent!.slice(0, 8)} onOpen={goToPage} />
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </aside>
  );
}

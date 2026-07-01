'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, RotateCcw } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { SkeletonHistoryVersion } from '@/components/common/skeletons';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Editor } from '@/components/editor/EditorLazy';
import { useVersions, useRestoreVersion, qk } from '@/lib/queries';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function HistoryPanel({
  pageId,
  canEdit = false,
  open,
  onOpenChange,
}: {
  pageId: string;
  canEdit?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: versions, isLoading } = useVersions(pageId, open);
  const restore = useRestoreVersion(pageId);
  const { toast } = useToast();
  const [selected, setSelected] = useState<string | null>(null);

  const { data: preview } = useQuery({
    queryKey: [...qk.versions(pageId), 'preview', selected],
    queryFn: () => api.getVersion(selected!),
    enabled: !!selected,
  });

  const handleRestore = async (name: string) => {
    try {
      await restore.mutateAsync(name);
      toast({ title: 'Version restored' });
      onOpenChange(false);
    } catch (err) {
      toast({
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" /> Version history
          </SheetTitle>
          <SheetDescription>
            {canEdit
              ? 'Review previous versions and restore any of them.'
              : 'Review previous versions of this page.'}
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1">
          <div className="w-64 shrink-0 border-r">
            <ScrollArea className="h-full">
              {isLoading ? (
                <div className="space-y-1 p-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <SkeletonHistoryVersion key={i} />
                  ))}
                </div>
              ) : (versions ?? []).length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No versions yet.</p>
              ) : (
                <ul className="p-2">
                  {versions!.map((v, i) => (
                    <li key={v.name}>
                      <button
                        onClick={() => setSelected(v.name)}
                        className={cn(
                          'w-full rounded-md p-2 text-left text-sm',
                          selected === v.name ? 'bg-brand/10 text-brand' : 'hover:bg-accent/80',
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <UserAvatar user={v.author_info} className="h-6 w-6" />
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {i === 0 ? 'Current' : `Version`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(v.creation)}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b p-3">
              <span className="truncate text-sm font-medium">{preview?.title ?? 'Select a version'}</span>
              {selected && canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRestore(selected)}
                  disabled={restore.isPending}
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restore
                </Button>
              )}
            </div>
            <ScrollArea className="flex-1">
              <div className="p-6">
                {preview ? (
                  <Editor key={preview.name} content={preview.content ?? null} editable={false} />
                ) : (
                  <p className="text-sm text-muted-foreground">Select a version to preview its content.</p>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

'use client';

import { useState, type ReactNode } from 'react';
import {
  Star,
  Eye,
  EyeOff,
  Paperclip,
  History,
  MoreHorizontal,
  Lock,
  Copy,
  Link2,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Page } from '@/lib/types';
import { useToggleFavorite, useToggleWatch, useDuplicatePage, useDeletePage } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { useToast } from '@/hooks/use-toast';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HistoryPanel } from './panels/HistoryPanel';
import { AttachmentsPanel } from './panels/AttachmentsPanel';
import { RestrictionsDialog } from './panels/RestrictionsDialog';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';

function IconButton({
  onClick,
  active,
  label,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  label: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={onClick}
          aria-label={label}
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
            active && 'text-foreground'
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function PageActions({ page }: { page: Page }) {
  const toggleFavorite = useToggleFavorite(page.name);
  const toggleWatch = useToggleWatch(page.name);
  const duplicate = useDuplicatePage();
  const deletePage = useDeletePage(page.space);
  const { goToPage, goToSpace } = useRouter();
  const { toast } = useToast();

  const [historyOpen, setHistoryOpen] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [restrictionsOpen, setRestrictionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: 'Link copied' });
    } catch {
      toast({ title: 'Could not copy link', variant: 'destructive' });
    }
  };

  const canEdit = !!page.can_edit;
  const hasMoreActions = canEdit || !!page.can_restrict;

  const handleDuplicate = async () => {
    try {
      const copy = await duplicate.mutateAsync(page.name);
      toast({ title: 'Page duplicated' });
      goToPage(page.space, copy.name);
    } catch (err) {
      toast({
        title: 'Could not duplicate page',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    await deletePage.mutateAsync(page.name);
    toast({ title: 'Page deleted' });
    setDeleteOpen(false);
    goToSpace(page.space);
  };

  return (
    <div className="flex items-center gap-0.5">
      <IconButton
        onClick={() => toggleFavorite.mutate()}
        active={page.is_favorite}
        label={page.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
      >
        <Star className={cn('h-4 w-4', page.is_favorite && 'fill-amber-400 text-amber-400')} />
      </IconButton>

      <IconButton
        onClick={() => toggleWatch.mutate()}
        active={page.is_watching}
        label={page.is_watching ? 'Stop watching' : 'Watch'}
      >
        {page.is_watching ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </IconButton>

      <IconButton onClick={() => setAttachmentsOpen(true)} label="Attachments">
        <Paperclip className="h-4 w-4" />
      </IconButton>

      <IconButton onClick={() => setHistoryOpen(true)} label="Version history">
        <History className="h-4 w-4" />
      </IconButton>

      {hasMoreActions && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="More actions"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={copyLink}>
              <Link2 className="h-4 w-4" /> Copy link
            </DropdownMenuItem>
            {canEdit && (
              <DropdownMenuItem onClick={handleDuplicate}>
                <Copy className="h-4 w-4" /> Duplicate
              </DropdownMenuItem>
            )}
            {page.can_restrict && (
              <DropdownMenuItem onClick={() => setRestrictionsOpen(true)}>
                <Lock className="h-4 w-4" /> Restrictions
                {page.is_restricted ? <span className="ml-auto text-xs text-amber-500">On</span> : null}
              </DropdownMenuItem>
            )}
            {canEdit && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4" /> Delete page
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {!hasMoreActions && (
        <IconButton onClick={copyLink} label="Copy link">
          <Link2 className="h-4 w-4" />
        </IconButton>
      )}

      <HistoryPanel
        pageId={page.name}
        canEdit={canEdit}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
      />
      <AttachmentsPanel
        pageId={page.name}
        canEdit={canEdit}
        open={attachmentsOpen}
        onOpenChange={setAttachmentsOpen}
      />
      <RestrictionsDialog
        pageId={page.name}
        space={page.space}
        initialRestricted={!!page.is_restricted}
        initialRestrictions={page.restrictions ?? []}
        open={restrictionsOpen}
        onOpenChange={setRestrictionsOpen}
      />

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete page"
        description={
          <>
            Delete &quot;{page.title}&quot;? Sub-pages move up to the parent. This cannot be undone.
          </>
        }
        onConfirm={handleDelete}
        pending={deletePage.isPending}
      />
    </div>
  );
}

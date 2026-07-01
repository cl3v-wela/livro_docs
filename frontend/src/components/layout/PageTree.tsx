'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, FileText, Plus, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PageTreeItem, PageTreeNode } from '@/lib/types';
import {
  buildTree,
  usePageTree,
  useCreatePage,
  useDeletePage,
  useMovePage,
  useUpdatePage,
  useSpaces,
} from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton, SkeletonTreeRow } from '@/components/common/skeletons';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

function ancestorsOf(items: PageTreeItem[], pageId: string | null): string[] {
  if (!pageId) return [];
  const byId = new Map(items.map((i) => [i.name, i]));
  const path: string[] = [];
  let current = byId.get(pageId)?.parent_page ?? null;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    path.push(current);
    current = byId.get(current)?.parent_page ?? null;
  }
  return path;
}

export function PageTree({ space }: { space: string }) {
  const { data: items, isLoading } = usePageTree(space);
  const { data: spaces } = useSpaces();
  const canEdit = spaces?.find((s) => s.name === space)?.can_edit !== false;
  const { route, goToPage } = useRouter();
  const { toast } = useToast();
  const createPage = useCreatePage();
  const deletePage = useDeletePage(space);
  const movePage = useMovePage(space);
  const updatePage = useUpdatePage(space);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | 'root' | null>(null);
  const [renaming, setRenaming] = useState<PageTreeNode | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleting, setDeleting] = useState<PageTreeNode | null>(null);

  const tree = useMemo(() => buildTree(items ?? []), [items]);

  useEffect(() => {
    if (!items || !route.pageId) return;
    const path = ancestorsOf(items, route.pageId);
    if (path.length) setExpanded((prev) => new Set([...prev, ...path]));
  }, [items, route.pageId]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const handleAddChild = async (parent: PageTreeNode | null) => {
    try {
      const page = await createPage.mutateAsync({
        space,
        title: 'Untitled',
        parent_page: parent?.name ?? null,
      });
      if (parent) setExpanded((prev) => new Set([...prev, parent.name]));
      goToPage(space, page.name);
    } catch (err) {
      toast({
        title: 'Could not create page',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  const handleRename = async () => {
    if (!renaming || !renameValue.trim()) return;
    try {
      await updatePage.mutateAsync({ name: renaming.name, title: renameValue.trim() });
      setRenaming(null);
    } catch (err) {
      toast({
        title: 'Rename failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await deletePage.mutateAsync(deleting.name);
      toast({ title: 'Page deleted', description: deleting.title });
      if (route.pageId === deleting.name) goToPage(space, '');
      setDeleting(null);
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  const handleDrop = async (targetId: string | null) => {
    if (!dragId || dragId === targetId) return;
    if (targetId && ancestorsOf(items ?? [], targetId).includes(dragId)) {
      toast({ title: 'Invalid move', description: 'Cannot move a page into its own child.', variant: 'destructive' });
      return;
    }
    try {
      await movePage.mutateAsync({ name: dragId, parent_page: targetId });
      if (targetId) setExpanded((prev) => new Set([...prev, targetId]));
    } catch (err) {
      toast({
        title: 'Move failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    } finally {
      setDragId(null);
      setDropTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="px-2 py-2">
        <Skeleton className="mb-2 h-3 w-12" />
        <div className="space-y-0.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonTreeRow key={i} depth={i > 2 ? 1 : 0} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn('px-2 py-1', dropTarget === 'root' && 'rounded-md ring-2 ring-brand/40')}
      onDragOver={(e) => {
        e.preventDefault();
        setDropTarget('root');
      }}
      onDrop={() => handleDrop(null)}
    >
      <div className="flex items-center justify-between px-1 py-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pages</span>
        {canEdit && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            title="Add page"
            onClick={() => handleAddChild(null)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        )}
      </div>

      {tree.length === 0 ? (
        canEdit ? (
          <button
            onClick={() => handleAddChild(null)}
            className="mt-1 w-full rounded-md border border-dashed px-3 py-4 text-left text-sm text-muted-foreground hover:bg-accent"
          >
            No pages yet. Create the first one.
          </button>
        ) : (
          <p className="mt-1 px-3 py-4 text-sm text-muted-foreground">No pages yet.</p>
        )
      ) : (
        <ul>
          {tree.map((node) => (
            <TreeNode
              key={node.name}
              node={node}
              activeId={route.pageId}
              expanded={expanded}
              dropTarget={dropTarget}
              onToggle={toggle}
              onSelect={(id) => goToPage(space, id)}
              onAddChild={canEdit ? handleAddChild : undefined}
              onRename={canEdit ? (n) => { setRenaming(n); setRenameValue(n.title); } : undefined}
              onDelete={canEdit ? setDeleting : undefined}
              onDragStart={setDragId}
              onDragOverNode={setDropTarget}
              onDropNode={handleDrop}
            />
          ))}
        </ul>
      )}

      <Dialog open={!!renaming} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename page</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRename()}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button onClick={handleRename} disabled={updatePage.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete page"
        description={
          <>
            Delete &quot;{deleting?.title}&quot;? Its sub-pages will move up to the parent. This
            cannot be undone.
          </>
        }
        onConfirm={handleDelete}
        pending={deletePage.isPending}
      />
    </div>
  );
}

interface TreeNodeProps {
  node: PageTreeNode;
  activeId: string | null;
  expanded: Set<string>;
  dropTarget: string | 'root' | null;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  onAddChild?: (node: PageTreeNode) => void;
  onRename?: (node: PageTreeNode) => void;
  onDelete?: (node: PageTreeNode) => void;
  onDragStart: (id: string) => void;
  onDragOverNode: (id: string | null) => void;
  onDropNode: (id: string) => void;
}

function TreeNode({
  node,
  activeId,
  expanded,
  dropTarget,
  onToggle,
  onSelect,
  onAddChild,
  onRename,
  onDelete,
  onDragStart,
  onDragOverNode,
  onDropNode,
}: TreeNodeProps) {
  const hasChildren = node.children.length > 0;
  const isOpen = expanded.has(node.name);
  const isActive = activeId === node.name;

  return (
    <li>
      <div
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          onDragStart(node.name);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDragOverNode(node.name);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDropNode(node.name);
        }}
        className={cn(
          'group flex items-center gap-1 rounded-md pr-1 text-sm',
          isActive ? 'bg-brand/10 font-medium text-brand' : 'text-muted-foreground hover:bg-accent/80',
          dropTarget === node.name && 'ring-2 ring-brand/50'
        )}
        style={{ paddingLeft: `${node.depth * 12 + 4}px` }}
      >
        <button
          type="button"
          onClick={() => hasChildren && onToggle(node.name)}
          className={cn('flex h-6 w-5 shrink-0 items-center justify-center', !hasChildren && 'invisible')}
          aria-label="Toggle"
        >
          <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-90')} />
        </button>
        <button
          type="button"
          onClick={() => onSelect(node.name)}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left"
        >
          <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="truncate">{node.title || 'Untitled'}</span>
        </button>
        <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100">
          {onAddChild && (
            <button
              type="button"
              title="Add subpage"
              onClick={() => onAddChild(node)}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-background"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
          {(onRename || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  title="More"
                  className="flex h-6 w-6 items-center justify-center rounded hover:bg-background"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {onRename && (
                  <DropdownMenuItem onClick={() => onRename(node)}>
                    <Pencil className="h-4 w-4" /> Rename
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    onClick={() => onDelete(node)}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {hasChildren && isOpen && (
        <ul>
          {node.children.map((child) => (
            <TreeNode
              key={child.name}
              node={child}
              activeId={activeId}
              expanded={expanded}
              dropTarget={dropTarget}
              onToggle={onToggle}
              onSelect={onSelect}
              onAddChild={onAddChild}
              onRename={onRename}
              onDelete={onDelete}
              onDragStart={onDragStart}
              onDragOverNode={onDragOverNode}
              onDropNode={onDropNode}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

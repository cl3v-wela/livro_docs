'use client';

import { useState } from 'react';
import { MessageSquare, Trash2 } from 'lucide-react';
import { useFrappe } from '@/lib/frappe';
import { useComments, useAddComment, useDeleteComment } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { SkeletonComment } from '@/components/common/skeletons';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import { useToast } from '@/hooks/use-toast';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso.replace(' ', 'T') + 'Z').getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function Comments({ pageId }: { pageId: string }) {
  const { user } = useFrappe();
  const { data: comments, isLoading } = useComments(pageId);
  const addComment = useAddComment(pageId);
  const deleteComment = useDeleteComment(pageId);
  const { toast } = useToast();
  const [draft, setDraft] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await deleteComment.mutateAsync(deletingId);
      setDeletingId(null);
    } catch (err) {
      toast({
        title: 'Could not delete comment',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  const submit = async () => {
    if (!draft.trim()) return;
    try {
      await addComment.mutateAsync({ content: draft.trim() });
      setDraft('');
    } catch (err) {
      toast({
        title: 'Could not post comment',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  return (
    <section className="mt-8 border-t pt-5">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <MessageSquare className="h-4 w-4" />
        Comments {comments?.length ? `(${comments.length})` : ''}
      </h2>

      <div className="mb-6 flex gap-3">
        <UserAvatar user={{ name: user ?? '', full_name: user ?? 'You', image: null }} />
        <div className="flex-1 space-y-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a comment..."
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit();
            }}
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={submit} disabled={!draft.trim() || addComment.isPending}>
              {addComment.isPending ? 'Posting...' : 'Comment'}
            </Button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <SkeletonComment key={i} />
          ))}
        </div>
      ) : (comments ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
      ) : (
        <ul className="space-y-5">
          {comments!.map((c) => (
            <li key={c.name} className="group flex gap-3">
              <UserAvatar user={c.author} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{c.author.full_name}</span>
                  <span className="text-xs text-muted-foreground">{timeAgo(c.creation)}</span>
                  {c.owner === user && (
                    <button
                      onClick={() => setDeletingId(c.name)}
                      className="ml-auto text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                      title="Delete comment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{c.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDeleteDialog
        open={!!deletingId}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title="Delete comment"
        description="Delete this comment? This cannot be undone."
        onConfirm={handleDelete}
        pending={deleteComment.isPending}
      />
    </section>
  );
}

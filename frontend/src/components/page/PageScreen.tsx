'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, AlertCircle, FileQuestion, Pencil, Eye, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageContainer } from '@/components/layout/PageContainer';
import { usePage, useUpdatePage } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { isNotFoundError, isPermissionError } from '@/lib/errors';
import { Editor } from '@/components/editor/EditorLazy';
import { Comments } from './Comments';
import { PageActions } from './PageActions';
import { LabelsBar } from './LabelsBar';
import { Button } from '@/components/ui/button';
import { SkeletonPage } from '@/components/common/skeletons';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

function formatEdited(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T') + 'Z');
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface Draft {
  title: string;
  content: string | null;
}

export function PageScreen({ space, pageId }: { space: string; pageId: string }) {
  const { data: page, isLoading, isError, error } = usePage(pageId);
  const update = useUpdatePage(space);
  const { goToSpace, goHome } = useRouter();

  // Live (published) values, mirrored from the server.
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [editorKey, setEditorKey] = useState(0);

  // Edit session: pages open read-only; editing works on a local draft and is
  // only persisted to the server when the user clicks Publish (Confluence-style).
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState<string | null>(null);
  // A draft recovered from a previous session (e.g. after a refresh mid-edit).
  const [pendingDraft, setPendingDraft] = useState<Draft | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);

  const loadedPageRef = useRef<string | null>(null);
  const draftKey = `livro-draft:${pageId}`;

  // Mirror server content into local state. Skipped while actively editing so a
  // background refetch / realtime update never clobbers an in-progress draft.
  useEffect(() => {
    if (!page) return;
    const firstLoad = loadedPageRef.current !== page.name;
    if (!firstLoad && mode === 'edit') return;
    if (!firstLoad && page.title === title && page.content === content) return;

    loadedPageRef.current = page.name;
    setTitle(page.title);
    setContent(page.content);
    setInitialized(true);
    if (!firstLoad) setEditorKey((k) => k + 1);
  }, [page, mode, title, content]);

  // Surface a recoverable draft saved in a previous session.
  useEffect(() => {
    if (!initialized || mode === 'edit') return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) {
        setPendingDraft(null);
        return;
      }
      const d = JSON.parse(raw) as Draft;
      if (d && (d.content !== content || d.title !== title)) {
        setPendingDraft(d);
      } else {
        localStorage.removeItem(draftKey);
        setPendingDraft(null);
      }
    } catch {
      /* ignore malformed draft */
    }
  }, [initialized, draftKey, content, title, mode]);

  const dirty = mode === 'edit' && (draftTitle !== title || draftContent !== content);

  // Persist the working draft locally while editing, so a refresh / crash keeps
  // unpublished work. Cleared on publish or discard.
  useEffect(() => {
    if (mode !== 'edit') return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ title: draftTitle, content: draftContent }));
      } catch {
        /* storage full / unavailable */
      }
    }, 500);
    return () => clearTimeout(id);
  }, [mode, draftKey, draftTitle, draftContent]);

  // Warn before leaving the tab with unpublished changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const startEdit = (seed?: Draft) => {
    setDraftTitle(seed ? seed.title : title);
    setDraftContent(seed ? seed.content : content);
    setPendingDraft(null);
    setEditorKey((k) => k + 1);
    setMode('edit');
  };

  const publish = async () => {
    if (!page) return;
    try {
      await update.mutateAsync({
        name: page.name,
        title: draftTitle || 'Untitled',
        content: draftContent ?? '',
      });
      setTitle(draftTitle || 'Untitled');
      setContent(draftContent ?? '');
      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* ignore */
      }
      setEditorKey((k) => k + 1);
      setMode('view');
    } catch {
      // Mutation error is surfaced via update.isError; stay in edit mode.
    }
  };

  const finishCancelEdit = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
    setPendingDraft(null);
    setEditorKey((k) => k + 1);
    setMode('view');
    setDiscardOpen(false);
  };

  const cancelEdit = () => {
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    finishCancelEdit();
  };

  const discardPendingDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
    setPendingDraft(null);
  };

  if (isLoading) {
    return <SkeletonPage />;
  }

  if (isError || !page) {
    const denied = isError && isPermissionError(error);
    const missing = isError && isNotFoundError(error);

    return (
      <div className="mx-auto flex w-full max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
        {denied ? (
          <Lock className="mb-4 h-10 w-10 text-muted-foreground" />
        ) : (
          <FileQuestion className="mb-4 h-10 w-10 text-muted-foreground" />
        )}
        <p className="text-lg font-semibold text-foreground">
          {denied ? 'Access restricted' : missing ? 'Page not found' : 'Unable to load page'}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {denied
            ? 'You do not have permission to view this page. Contact a space admin if you need access.'
            : missing
              ? 'This page may have been deleted or moved.'
              : error instanceof Error
                ? error.message
                : 'Something went wrong while loading this page.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => goToSpace(space)}>
            Back to space
          </Button>
          <Button variant="ghost" onClick={goHome}>
            All spaces
          </Button>
        </div>
      </div>
    );
  }

  const canEdit = !!page.can_edit;
  const editing = canEdit && mode === 'edit';

  const toolbarBtn =
    'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors';
  const toolbarBtnGhost = cn(
    toolbarBtn,
    'text-muted-foreground hover:bg-accent hover:text-foreground'
  );
  const toolbarBtnOutline = cn(
    toolbarBtn,
    'border border-brand/20 bg-background text-foreground shadow-sm hover:border-brand/30 hover:bg-accent'
  );

  return (
    <PageContainer>
      <div className="mb-3 flex h-8 items-center justify-between">
        <div className="text-xs">
          {editing &&
            (update.isPending ? (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Publishing...
              </span>
            ) : update.isError ? (
              <span className="flex items-center gap-1 text-destructive">
                <AlertCircle className="h-3.5 w-3.5" /> Publish failed
              </span>
            ) : dirty ? (
              <span className="text-amber-600 dark:text-amber-400">Unpublished changes</span>
            ) : (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Check className="h-3.5 w-3.5" /> No changes
              </span>
            ))}
        </div>
        <div className="flex items-center gap-1">
          {canEdit &&
            (editing ? (
              <>
                <button onClick={cancelEdit} className={toolbarBtnGhost}>
                  Cancel
                </button>
                <button
                  onClick={publish}
                  disabled={!dirty || update.isPending}
                  className={cn(
                    toolbarBtnOutline,
                    'disabled:opacity-50',
                    dirty && 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                  )}
                >
                  Publish
                </button>
              </>
            ) : (
              <button onClick={() => startEdit()} className={toolbarBtnOutline}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
            ))}
          <PageActions page={page} />
        </div>
      </div>

      {!editing && pendingDraft && canEdit && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <span>You have unpublished changes from a previous session.</span>
          <button onClick={() => startEdit(pendingDraft)} className="font-medium underline underline-offset-2">
            Resume editing
          </button>
          <button onClick={discardPendingDraft} className="font-medium underline underline-offset-2">
            Discard
          </button>
        </div>
      )}

      <input
        value={editing ? draftTitle : title}
        onChange={(e) => setDraftTitle(e.target.value)}
        placeholder="Give this page a title"
        readOnly={!editing}
        className="w-full border-0 bg-transparent text-3xl font-semibold leading-tight tracking-tight outline-none placeholder:text-muted-foreground/40"
      />

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
        {page.modified_by_info && <UserAvatar user={page.modified_by_info} className="h-6 w-6" />}
        <span>
          {page.modified_by_info ? page.modified_by_info.full_name : 'Unknown'}
          {' · '}
          last edited {formatEdited(page.modified)}
        </span>
        {page.is_restricted ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
            <Lock className="h-3 w-3" /> Restricted
          </span>
        ) : null}
      </div>

      <div className="mt-3">
        <LabelsBar
          pageId={page.name}
          space={page.space}
          labels={page.labels ?? []}
          canEdit={editing}
        />
      </div>

      <div className="my-4 border-t" />

      {initialized ? (
        <Editor
          key={`${page.name}-${editorKey}-${editing ? 'edit' : 'view'}`}
          content={editing ? draftContent : content}
          editable={editing}
          onChange={editing ? setDraftContent : undefined}
          pageId={page.name}
        />
      ) : (
        <div className="livro-prose py-4 text-muted-foreground">Loading editor...</div>
      )}

      <Comments pageId={page.name} />

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard unpublished changes?"
        description="Your edits haven't been published yet. If you leave edit mode now, those changes will be lost."
        confirmLabel="Discard changes"
        variant="destructive"
        onConfirm={finishCancelEdit}
      />
    </PageContainer>
  );
}

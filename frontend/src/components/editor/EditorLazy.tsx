'use client';

import dynamic from 'next/dynamic';
import type { EditorProps } from './Editor';

/**
 * Lazy boundary for the TipTap editor. TipTap + ProseMirror is the heaviest
 * dependency in the app (~hundreds of KiB); statically importing it pulled it
 * into the initial bundle even on views that never edit/render rich content
 * (workspace home, sidebar). Loading it on demand keeps it out of the critical
 * path and lets it cache separately after first use.
 */
const EditorInner = dynamic(() => import('./Editor').then((m) => m.Editor), {
  ssr: false,
  loading: () => (
    <div className="py-8 text-center text-sm text-muted-foreground">Loading editor...</div>
  ),
});

export function Editor(props: EditorProps) {
  return <EditorInner {...props} />;
}

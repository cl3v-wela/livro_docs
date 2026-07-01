'use client';

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import Image from '@tiptap/extension-image';
import { ReactNodeViewRenderer, NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { cn } from '@/lib/utils';

const MIN_WIDTH = 60;

function ResizableImageView({ node, updateAttributes, selected, editor }: NodeViewProps) {
  const { src, alt, width } = node.attrs as { src: string; alt?: string; width?: number | null };
  const imgRef = useRef<HTMLImageElement>(null);
  const [resizing, setResizing] = useState(false);
  const editable = editor.isEditable;

  const startResize = (e: ReactPointerEvent) => {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = imgRef.current?.offsetWidth ?? 0;
    const maxWidth = imgRef.current?.parentElement?.parentElement?.offsetWidth ?? Infinity;
    setResizing(true);

    const onMove = (ev: PointerEvent) => {
      const next = Math.max(MIN_WIDTH, Math.min(startWidth + (ev.clientX - startX), maxWidth));
      updateAttributes({ width: Math.round(next) });
    };
    const onUp = () => {
      setResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <NodeViewWrapper
      className="livro-image relative my-2 inline-block leading-none"
      data-drag-handle
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt ?? ''}
        draggable={false}
        style={{ width: width ? `${width}px` : undefined }}
        className={cn(
          'block max-w-full rounded-md',
          selected && editable && 'outline outline-2 outline-offset-2 outline-brand'
        )}
      />
      {editable && (
        <span
          role="presentation"
          contentEditable={false}
          onPointerDown={startResize}
          className={cn(
            'absolute -bottom-1 -right-1 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-2 border-background bg-brand shadow transition-opacity',
            selected || resizing ? 'opacity-100' : 'opacity-0 hover:opacity-100'
          )}
        />
      )}
    </NodeViewWrapper>
  );
}

/**
 * Image node with a drag-to-resize handle. Persists the chosen pixel width in
 * the document so it survives reloads (and renders at that width in read mode).
 */
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => {
          const attr = el.getAttribute('width');
          const fromStyle = (el as HTMLElement).style?.width;
          const raw = attr || fromStyle;
          if (!raw) return null;
          const n = parseInt(String(raw), 10);
          return Number.isFinite(n) ? n : null;
        },
        renderHTML: (attrs) => {
          if (!attrs.width) return {};
          return { width: attrs.width, style: `width: ${attrs.width}px` };
        },
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});

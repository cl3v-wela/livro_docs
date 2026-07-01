'use client';

import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import Mention from '@tiptap/extension-mention';
import { ReactRenderer } from '@tiptap/react';
import type { SuggestionProps, SuggestionKeyDownProps } from '@tiptap/suggestion';
import { api } from '@/lib/api';
import type { MentionUser } from '@/lib/types';
import { cn } from '@/lib/utils';

interface MentionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const MentionList = forwardRef<MentionListHandle, SuggestionProps<MentionUser>>((props, ref) => {
  const [selected, setSelected] = useState(0);

  useEffect(() => setSelected(0), [props.items]);

  const pick = (index: number) => {
    const item = props.items[index];
    if (item) props.command({ id: item.id, label: item.label } as MentionUser);
  };

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        setSelected((s) => (s + props.items.length - 1) % props.items.length);
        return true;
      }
      if (event.key === 'ArrowDown') {
        setSelected((s) => (s + 1) % props.items.length);
        return true;
      }
      if (event.key === 'Enter') {
        pick(selected);
        return true;
      }
      return false;
    },
  }));

  if (props.items.length === 0) {
    return (
      <div className="w-64 rounded-lg border bg-popover p-3 text-sm text-muted-foreground shadow-md">
        No people found
      </div>
    );
  }

  return (
    <div className="max-h-72 w-64 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md">
      {props.items.map((item, index) => (
        <button
          key={item.id}
          onMouseEnter={() => setSelected(index)}
          onClick={() => pick(index)}
          className={cn(
            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
            index === selected ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
          )}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt={item.label} className="h-full w-full object-cover" />
            ) : (
              item.label.charAt(0).toUpperCase()
            )}
          </span>
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
        </button>
      ))}
    </div>
  );
});
MentionList.displayName = 'MentionList';

function createMentionRenderer() {
  let component: ReactRenderer<MentionListHandle, SuggestionProps<MentionUser>> | null = null;
  let popup: HTMLDivElement | null = null;

  const position = (props: SuggestionProps<MentionUser>) => {
    if (!popup) return;
    const rect = props.clientRect?.();
    if (!rect) return;
    const height = popup.offsetHeight || 288;
    const below = window.innerHeight - rect.bottom;
    const top = below < height + 16 ? rect.top - height - 6 : rect.bottom + 6;
    popup.style.top = `${Math.max(8, top)}px`;
    popup.style.left = `${rect.left}px`;
  };

  return {
    onStart: (props: SuggestionProps<MentionUser>) => {
      component = new ReactRenderer(MentionList, { props, editor: props.editor });
      popup = document.createElement('div');
      popup.style.position = 'fixed';
      popup.style.zIndex = '50';
      popup.appendChild(component.element);
      document.body.appendChild(popup);
      position(props);
    },
    onUpdate: (props: SuggestionProps<MentionUser>) => {
      component?.updateProps(props);
      position(props);
    },
    onKeyDown: (props: SuggestionKeyDownProps) => {
      if (props.event.key === 'Escape') {
        popup?.remove();
        return true;
      }
      return component?.ref?.onKeyDown(props) ?? false;
    },
    onExit: () => {
      popup?.remove();
      popup = null;
      component?.destroy();
      component = null;
    },
  };
}

export const MentionExtension = Mention.configure({
  HTMLAttributes: { class: 'livro-mention' },
  suggestion: {
    char: '@',
    items: async ({ query }: { query: string }) => {
      try {
        return await api.getMentionableUsers(query);
      } catch {
        return [];
      }
    },
    render: createMentionRenderer,
  },
});

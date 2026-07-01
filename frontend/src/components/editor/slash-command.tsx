'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Extension, type Editor, type Range } from '@tiptap/core';
import Suggestion, { type SuggestionProps, type SuggestionKeyDownProps } from '@tiptap/suggestion';
import { ReactRenderer } from '@tiptap/react';
import {
  Type,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code2,
  Minus,
  Table as TableIcon,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SlashItem {
  title: string;
  description: string;
  searchTerms: string[];
  icon: typeof Type;
  command: (props: { editor: Editor; range: Range }) => void;
}

const ITEMS: SlashItem[] = [
  {
    title: 'Text',
    description: 'Plain paragraph',
    searchTerms: ['paragraph', 'text', 'p'],
    icon: Type,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setParagraph().run(),
  },
  {
    title: 'Heading 1',
    description: 'Large section heading',
    searchTerms: ['h1', 'title', 'heading'],
    icon: Heading1,
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run(),
  },
  {
    title: 'Heading 2',
    description: 'Medium section heading',
    searchTerms: ['h2', 'subtitle', 'heading'],
    icon: Heading2,
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run(),
  },
  {
    title: 'Heading 3',
    description: 'Small section heading',
    searchTerms: ['h3', 'heading'],
    icon: Heading3,
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run(),
  },
  {
    title: 'Bullet list',
    description: 'Simple bulleted list',
    searchTerms: ['unordered', 'ul', 'bullet', 'list'],
    icon: List,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  },
  {
    title: 'Numbered list',
    description: 'List with ordering',
    searchTerms: ['ordered', 'ol', 'number', 'list'],
    icon: ListOrdered,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  },
  {
    title: 'To-do list',
    description: 'Track tasks with checkboxes',
    searchTerms: ['todo', 'task', 'checkbox', 'check'],
    icon: ListChecks,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleTaskList().run(),
  },
  {
    title: 'Quote',
    description: 'Capture a quote',
    searchTerms: ['blockquote', 'quote'],
    icon: Quote,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  },
  {
    title: 'Code block',
    description: 'Formatted code snippet',
    searchTerms: ['code', 'snippet', 'pre'],
    icon: Code2,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
  },
  {
    title: 'Info panel',
    description: 'Highlight info in a callout',
    searchTerms: ['callout', 'panel', 'info', 'note', 'warning'],
    icon: Info,
    command: ({ editor, range }) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({ type: 'callout', attrs: { variant: 'info' }, content: [{ type: 'paragraph' }] })
        .run(),
  },
  {
    title: 'Table',
    description: 'Insert a 3x3 table',
    searchTerms: ['table', 'grid', 'rows', 'columns'],
    icon: TableIcon,
    command: ({ editor, range }) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run(),
  },
  {
    title: 'Divider',
    description: 'Visually separate content',
    searchTerms: ['hr', 'divider', 'rule', 'line', 'separator'],
    icon: Minus,
    command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },
];

interface SlashListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

const SlashList = forwardRef<SlashListHandle, SuggestionProps<SlashItem>>((props, ref) => {
  const [selected, setSelected] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => setSelected(0), [props.items]);

  useLayoutEffect(() => {
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-index="${selected}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const pick = (index: number) => {
    const item = props.items[index];
    if (item) props.command(item);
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
      <div className="w-72 rounded-lg border bg-popover p-3 text-sm text-muted-foreground shadow-md">
        No blocks found
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="max-h-80 w-72 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md"
    >
      {props.items.map((item, index) => {
        const Icon = item.icon;
        return (
          <button
            key={item.title}
            data-index={index}
            onMouseEnter={() => setSelected(index)}
            onClick={() => pick(index)}
            className={cn(
              'flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm',
              index === selected ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border bg-background">
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-medium">{item.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
});
SlashList.displayName = 'SlashList';

function createRenderer() {
  let component: ReactRenderer<SlashListHandle, SuggestionProps<SlashItem>> | null = null;
  let popup: HTMLDivElement | null = null;

  const position = (props: SuggestionProps<SlashItem>) => {
    if (!popup) return;
    const rect = props.clientRect?.();
    if (!rect) return;
    const menuHeight = popup.offsetHeight || 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < menuHeight + 16 ? rect.top - menuHeight - 6 : rect.bottom + 6;
    popup.style.top = `${Math.max(8, top)}px`;
    popup.style.left = `${rect.left}px`;
  };

  return {
    onStart: (props: SuggestionProps<SlashItem>) => {
      component = new ReactRenderer(SlashList, { props, editor: props.editor });
      popup = document.createElement('div');
      popup.style.position = 'fixed';
      popup.style.zIndex = '50';
      popup.appendChild(component.element);
      document.body.appendChild(popup);
      position(props);
    },
    onUpdate: (props: SuggestionProps<SlashItem>) => {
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

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        char: '/',
        allowSpaces: false,
        startOfLine: false,
        command: ({ editor, range, props }) => props.command({ editor, range }),
        items: ({ query }) => {
          const q = query.toLowerCase().trim();
          if (!q) return ITEMS;
          return ITEMS.filter(
            (item) =>
              item.title.toLowerCase().includes(q) ||
              item.searchTerms.some((t) => t.includes(q))
          );
        },
        render: createRenderer,
      }),
    ];
  },
});

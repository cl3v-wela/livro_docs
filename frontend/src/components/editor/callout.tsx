'use client';

import { Node, mergeAttributes } from '@tiptap/core';
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  NodeViewContent,
  type NodeViewProps,
} from '@tiptap/react';
import { Info, StickyNote, CheckCircle2, AlertTriangle, OctagonAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type CalloutVariant = 'info' | 'note' | 'success' | 'warning' | 'error';

interface VariantConfig {
  label: string;
  icon: typeof Info;
  wrapper: string;
  ictext: string;
}

const VARIANTS: Record<CalloutVariant, VariantConfig> = {
  info: {
    label: 'Info',
    icon: Info,
    wrapper: 'border-blue-200 bg-blue-50 dark:border-blue-900/50 dark:bg-blue-950/40',
    ictext: 'text-blue-500',
  },
  note: {
    label: 'Note',
    icon: StickyNote,
    wrapper: 'border-purple-200 bg-purple-50 dark:border-purple-900/50 dark:bg-purple-950/40',
    ictext: 'text-purple-500',
  },
  success: {
    label: 'Success',
    icon: CheckCircle2,
    wrapper: 'border-green-200 bg-green-50 dark:border-green-900/50 dark:bg-green-950/40',
    ictext: 'text-green-600',
  },
  warning: {
    label: 'Warning',
    icon: AlertTriangle,
    wrapper: 'border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/40',
    ictext: 'text-amber-500',
  },
  error: {
    label: 'Error',
    icon: OctagonAlert,
    wrapper: 'border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40',
    ictext: 'text-red-500',
  },
};

function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const variant = (node.attrs.variant as CalloutVariant) || 'info';
  const cfg = VARIANTS[variant] ?? VARIANTS.info;
  const Icon = cfg.icon;

  return (
    <NodeViewWrapper
      className={cn('livro-callout my-4 flex gap-3 rounded-lg border px-4 py-3', cfg.wrapper)}
      data-variant={variant}
    >
      <div contentEditable={false} className="select-none pt-0.5">
        {editor.isEditable ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="rounded hover:bg-black/5 dark:hover:bg-white/10" title="Change panel type">
                <Icon className={cn('h-5 w-5', cfg.ictext)} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {(Object.keys(VARIANTS) as CalloutVariant[]).map((key) => {
                const V = VARIANTS[key];
                const VIcon = V.icon;
                return (
                  <DropdownMenuItem key={key} onClick={() => updateAttributes({ variant: key })}>
                    <VIcon className={cn('h-4 w-4', V.ictext)} /> {V.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Icon className={cn('h-5 w-5', cfg.ictext)} />
        )}
      </div>
      <NodeViewContent className="min-w-0 flex-1 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0" />
    </NodeViewWrapper>
  );
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: 'info',
        parseHTML: (el) => el.getAttribute('data-variant') || 'info',
        renderHTML: (attrs) => ({ 'data-variant': attrs.variant }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

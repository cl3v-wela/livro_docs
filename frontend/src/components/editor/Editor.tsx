'use client';

import { useEffect, useRef, type ChangeEvent, type ReactNode } from 'react';
import { useEditor, EditorContent, type Editor as TiptapEditor, type JSONContent } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { TableKit } from '@tiptap/extension-table';
import { ResizableImage } from './resizable-image';
import { Bold, Italic, Underline as UnderlineIcon, Strikethrough, Code, Link as LinkIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { uploadFile } from '@/lib/frappe';
import { useToast } from '@/hooks/use-toast';
import { EditorToolbar } from './EditorToolbar';
import { Callout } from './callout';
import { SlashCommand } from './slash-command';
import { MentionExtension } from './mention';

export interface EditorProps {
  content: string | null;
  editable?: boolean;
  onChange?: (json: string) => void;
  className?: string;
  pageId?: string;
}

/**
 * Collect image File objects from a clipboard/drag DataTransfer. Pasted
 * screenshots usually arrive via `items` (not `files`), so we check both and
 * de-duplicate.
 */
function imageFilesFrom(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  const out: File[] = [];
  const seen = new Set<string>();
  const add = (f: File | null) => {
    if (!f || !f.type.startsWith('image/')) return;
    const key = `${f.name}:${f.size}:${f.type}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(f);
  };
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === 'file') add(item.getAsFile());
  }
  for (const file of Array.from(dt.files ?? [])) add(file);
  return out;
}

function parseContent(content: string | null): JSONContent | undefined {
  if (!content) return undefined;
  try {
    return JSON.parse(content) as JSONContent;
  } catch {
    return {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: content }] }],
    };
  }
}

export function Editor({ content, editable = false, onChange, className, pageId }: EditorProps) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const { toast } = useToast();
  const editorRef = useRef<TiptapEditor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageIdRef = useRef(pageId);
  pageIdRef.current = pageId;
  const toastRef = useRef(toast);
  toastRef.current = toast;

  // Upload an image file and insert it into the document (at `pos` when given,
  // e.g. a drop location; otherwise at the current selection).
  const uploadAndInsertRef = useRef<(file: File, pos?: number) => Promise<void>>(async () => {});
  uploadAndInsertRef.current = async (file: File, pos?: number) => {
    const ed = editorRef.current;
    if (!ed || !file.type.startsWith('image/')) return;
    toastRef.current({ title: 'Uploading image…' });
    try {
      // Upload as private: the S3/OBS integration then returns an authenticated
      // proxy URL (…/generate_file?key=…) that redirects to a signed URL. Public
      // uploads return a raw OBS URL the bucket refuses to serve (403).
      const { file_url } = await uploadFile(file, {
        doctype: 'Livro Page',
        docname: pageIdRef.current,
        isPrivate: true,
      });
      const node = { type: 'image', attrs: { src: file_url, alt: file.name } };
      if (typeof pos === 'number') {
        ed.chain().focus().insertContentAt(pos, node).run();
      } else {
        ed.chain().focus().insertContent(node).run();
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[livro] image upload failed', err);
      toastRef.current({
        title: 'Image upload failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: !editable,
          autolink: true,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow', class: 'text-brand underline underline-offset-2' },
        },
      }),
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === 'heading' ? 'Heading' : "Type '/' for commands, or start writing...",
        includeChildren: false,
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: true } }),
      ResizableImage.configure({
        inline: false,
        HTMLAttributes: { class: 'rounded-md max-w-full my-2' },
      }),
      Callout,
      MentionExtension,
      ...(editable ? [SlashCommand] : []),
    ],
    content: parseContent(content),
    editorProps: {
      attributes: {
        class: cn('livro-prose focus:outline-none', editable ? 'min-h-[160px]' : ''),
      },
      handlePaste: (_view, event) => {
        const images = imageFilesFrom(event.clipboardData);
        if (images.length === 0) return false;
        event.preventDefault();
        images.forEach((f) => uploadAndInsertRef.current(f));
        return true;
      },
      handleDrop: (view, event) => {
        const dragEvent = event as DragEvent;
        const images = imageFilesFrom(dragEvent.dataTransfer);
        if (images.length === 0) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: dragEvent.clientX, top: dragEvent.clientY })?.pos;
        images.forEach((f) => uploadAndInsertRef.current(f, pos));
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current?.(JSON.stringify(editor.getJSON()));
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editable, editor]);

  if (!editor) {
    return <div className={cn('livro-prose text-muted-foreground', className)}>Loading editor...</div>;
  }

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link URL', previous ?? 'https://');
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  const pickImage = () => fileInputRef.current?.click();

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    files.forEach((f) => uploadAndInsertRef.current(f));
    e.target.value = '';
  };

  return (
    <div className={cn('flex flex-col', className)}>
      {editable && <EditorToolbar editor={editor} onInsertImage={pickImage} />}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={onFileChange}
      />

      {editable && (
        <BubbleMenu
          editor={editor}
          shouldShow={({ editor: ed, from, to }) =>
            ed.isEditable && from !== to && !ed.isActive('codeBlock')
          }
          className="flex items-center gap-0.5 rounded-lg border bg-popover p-1 shadow-md"
        >
          <BubbleButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')} label="Bold">
            <Bold className="h-4 w-4" />
          </BubbleButton>
          <BubbleButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')} label="Italic">
            <Italic className="h-4 w-4" />
          </BubbleButton>
          <BubbleButton onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive('underline')} label="Underline">
            <UnderlineIcon className="h-4 w-4" />
          </BubbleButton>
          <BubbleButton onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive('strike')} label="Strikethrough">
            <Strikethrough className="h-4 w-4" />
          </BubbleButton>
          <BubbleButton onClick={() => editor.chain().focus().toggleCode().run()} active={editor.isActive('code')} label="Code">
            <Code className="h-4 w-4" />
          </BubbleButton>
          <BubbleButton onClick={setLink} active={editor.isActive('link')} label="Link">
            <LinkIcon className="h-4 w-4" />
          </BubbleButton>
        </BubbleMenu>
      )}

      <EditorContent editor={editor} className={editable ? 'py-4' : ''} />
    </div>
  );
}

function BubbleButton({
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
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
        active && 'bg-accent text-foreground'
      )}
    >
      {children}
    </button>
  );
}

'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SkeletonTemplateCard } from '@/components/common/skeletons';
import { TemplateIcon } from '@/components/common/livro-icons';
import { useTemplates, useCreateFromTemplate } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { useToast } from '@/hooks/use-toast';

export function TemplatePickerDialog({
  space,
  parentPage,
  open,
  onOpenChange,
}: {
  space: string;
  parentPage?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: templates, isLoading } = useTemplates();
  const create = useCreateFromTemplate();
  const { goToPage } = useRouter();
  const { toast } = useToast();

  const choose = async (template: string) => {
    try {
      const page = await create.mutateAsync({ space, template, parent_page: parentPage ?? null });
      onOpenChange(false);
      goToPage(space, page.name);
    } catch (err) {
      toast({
        title: 'Could not create page',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create a page</DialogTitle>
          <DialogDescription>Start blank or pick a template to get a head start.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 py-2 sm:grid-cols-2">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonTemplateCard key={i} />)
            : templates!.map((t) => (
                <button
                  key={t.key}
                  onClick={() => choose(t.key)}
                  disabled={create.isPending}
                  className="flex flex-col items-start gap-2 rounded-lg border border-border/80 p-4 text-left transition-colors hover:border-brand/30 hover:bg-accent/50 disabled:opacity-60"
                >
                  <TemplateIcon icon={t.icon} />
                  <span className="font-medium">{t.title}</span>
                  <span className="text-xs text-muted-foreground">{t.description}</span>
                </button>
              ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

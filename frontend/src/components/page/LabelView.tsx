'use client';

import { Tag, FileText, ChevronRight, ArrowLeft } from 'lucide-react';
import { usePagesByLabel, useSpaces } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { SkeletonLabelView } from '@/components/common/skeletons';
import { Button } from '@/components/ui/button';
import { timeAgo } from '@/lib/format';
import { PageContainer } from '@/components/layout/PageContainer';

export function LabelView({ space, label }: { space: string; label: string }) {
  const { data: pages, isLoading } = usePagesByLabel(label, space);
  const { data: spaces } = useSpaces();
  const { goToPage, goToSpace } = useRouter();

  const current = spaces?.find((s) => s.name === space);

  if (isLoading) {
    return <SkeletonLabelView />;
  }

  return (
    <PageContainer>
      <Button variant="ghost" size="sm" className="mb-4 -ml-2" onClick={() => goToSpace(space)}>
        <ArrowLeft className="mr-1 h-4 w-4" /> {current?.space_name ?? space}
      </Button>

      <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
        <Tag className="h-6 w-6 text-muted-foreground" /> {label}
      </h1>
      <p className="mt-1 text-muted-foreground">Pages labelled “{label}”.</p>

      <div className="mt-6">
        {(pages ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No pages with this label.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {pages!.map((p) => (
              <li key={p.name}>
                <button
                  onClick={() => goToPage(space, p.name)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent/50"
                >
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate font-medium">{p.title || 'Untitled'}</span>
                  <span className="text-xs text-muted-foreground">{timeAgo(p.modified)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageContainer>
  );
}

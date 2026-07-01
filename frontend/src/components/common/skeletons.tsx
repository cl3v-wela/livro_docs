import * as React from 'react';
import { cn } from '@/lib/utils';
import { PageContainer } from '@/components/layout/PageContainer';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-md bg-muted/70',
        "after:absolute after:inset-0 after:content-[''] after:animate-skeleton-shimmer after:bg-gradient-to-r after:from-transparent after:via-background/50 after:to-transparent",
        className
      )}
      {...props}
    />
  );
}

function SkeletonLine({ className }: { className?: string }) {
  return <Skeleton className={cn('h-3.5', className)} />;
}

function SkeletonSidebarRow() {
  return (
    <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
      <Skeleton className="h-6 w-6 shrink-0 rounded-md" />
      <SkeletonLine className="min-w-0 flex-1" />
      <Skeleton className="h-3 w-5 shrink-0" />
    </div>
  );
}

function SkeletonTreeRow({ depth = 0 }: { depth?: number }) {
  return (
    <div
      className="flex items-center gap-2 rounded-md py-1.5 pr-2"
      style={{ paddingLeft: `${8 + depth * 14}px` }}
    >
      <Skeleton className="h-3.5 w-3.5 shrink-0 rounded-sm" />
      <SkeletonLine className="flex-1" />
    </div>
  );
}

function SkeletonListRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
      <SkeletonLine className="flex-1" />
      <Skeleton className="h-3 w-14 shrink-0" />
      <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
    </div>
  );
}

function SkeletonSpaceRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
      <SkeletonLine className="h-4 w-40" />
      <SkeletonLine className="hidden h-4 flex-1 sm:block" />
      <Skeleton className="h-3 w-16 shrink-0" />
      <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
    </div>
  );
}

function SkeletonSpacesOverview() {
  return (
    <PageContainer>
      <div className="mb-8 rounded-2xl bg-muted/20 p-6 md:p-8">
        <Skeleton className="mb-4 h-9 w-40" />
        <SkeletonLine className="mb-2 h-4 w-full max-w-xl" />
        <SkeletonLine className="h-4 w-3/4 max-w-lg" />
        <Skeleton className="mt-4 h-4 w-32" />
      </div>
      <Skeleton className="mb-4 h-3 w-24" />
      <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/40">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonSpaceRow key={i} />
        ))}
      </div>
    </PageContainer>
  );
}

function SkeletonSpaceHome() {
  return (
    <PageContainer>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Skeleton className="h-11 w-11 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <SkeletonLine className="w-64" />
          </div>
        </div>
        <Skeleton className="h-9 w-28 shrink-0 rounded-md" />
      </div>
      <Skeleton className="mb-3 h-3 w-16" />
      <div className="overflow-hidden rounded-lg border border-border/40">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={cn(i > 0 && 'border-t border-border/40')}>
            <SkeletonListRow />
          </div>
        ))}
      </div>
    </PageContainer>
  );
}

function SkeletonPage() {
  return (
    <PageContainer>
      <div className="mb-3 flex h-8 items-center justify-between">
        <Skeleton className="h-4 w-28" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16 rounded-md" />
          <Skeleton className="h-8 w-20 rounded-md" />
        </div>
      </div>
      <Skeleton className="mb-3 h-10 w-2/3" />
      <div className="mb-3 flex items-center gap-3">
        <Skeleton className="h-6 w-6 rounded-full" />
        <SkeletonLine className="w-52" />
      </div>
      <Skeleton className="mb-6 h-9 w-full rounded-md" />
      <div className="space-y-3">
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-[95%]" />
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-[88%]" />
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-[72%]" />
      </div>
    </PageContainer>
  );
}

function SkeletonComment() {
  return (
    <div className="flex gap-3">
      <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <SkeletonLine className="w-24" />
          <Skeleton className="h-3 w-10" />
        </div>
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-4/5" />
      </div>
    </div>
  );
}

function SkeletonAttachmentRow() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border/40 p-2">
      <Skeleton className="h-9 w-9 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <SkeletonLine className="w-2/3" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}

function SkeletonHistoryVersion() {
  return (
    <div className="space-y-2 rounded-md p-2">
      <div className="flex items-center gap-2">
        <Skeleton className="h-6 w-6 rounded-full" />
        <SkeletonLine className="w-20" />
      </div>
      <Skeleton className="h-3 w-28" />
    </div>
  );
}

function SkeletonTemplateCard() {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/40 p-4">
      <Skeleton className="h-9 w-9 rounded-md" />
      <SkeletonLine className="h-4 w-2/3" />
      <SkeletonLine className="w-full" />
    </div>
  );
}

function SkeletonLabelView() {
  return (
    <PageContainer>
      <Skeleton className="mb-4 h-8 w-32" />
      <Skeleton className="mb-2 h-9 w-48" />
      <SkeletonLine className="mb-6 w-56" />
      <div className="overflow-hidden rounded-lg border border-border/40">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className={cn(i > 0 && 'border-t border-border/40')}>
            <SkeletonListRow />
          </div>
        ))}
      </div>
    </PageContainer>
  );
}

export {
  Skeleton,
  SkeletonLine,
  SkeletonSidebarRow,
  SkeletonTreeRow,
  SkeletonListRow,
  SkeletonSpacesOverview,
  SkeletonSpaceHome,
  SkeletonPage,
  SkeletonComment,
  SkeletonAttachmentRow,
  SkeletonHistoryVersion,
  SkeletonTemplateCard,
  SkeletonLabelView,
};

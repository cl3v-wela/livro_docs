import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Centered main-content column shared by all Livro Docs screens. */
export function PageContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-4xl px-6 py-6 md:px-8', className)}>
      {children}
    </div>
  );
}

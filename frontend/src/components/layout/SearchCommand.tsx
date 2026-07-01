'use client';

import { useEffect, useState } from 'react';
import { Search, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useDebounce } from '@/hooks/use-debounce';
import { useSearch } from '@/lib/queries';
import { useRouter } from '@/lib/router';

export function SearchCommand({
  className,
  variant = 'bar',
}: {
  className?: string;
  variant?: 'bar' | 'icon';
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 250);
  const { data: results, isFetching } = useSearch(debounced);
  const { goToPage } = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const select = (space: string, page: string) => {
    setOpen(false);
    setQuery('');
    goToPage(space, page);
  };

  return (
    <>
      {variant === 'bar' ? (
        <button
          onClick={() => setOpen(true)}
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-lg border border-brand/15 bg-brand-subtle/50 px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:border-brand/25 hover:bg-brand-subtle hover:text-foreground',
            className
          )}
        >
          <Search className="h-4 w-4 shrink-0 opacity-70" />
          <span className="flex-1 truncate text-left">Search pages...</span>
          <kbd className="hidden rounded border border-border/80 bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline">
            ⌘K
          </kbd>
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          aria-label="Search pages"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Search className="h-4 w-4" />
        </button>
      )}

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search pages..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {debounced.trim().length < 2 ? (
            <CommandEmpty>Type at least 2 characters to search.</CommandEmpty>
          ) : isFetching ? (
            <CommandEmpty>Searching...</CommandEmpty>
          ) : (results ?? []).length === 0 ? (
            <CommandEmpty>No pages found.</CommandEmpty>
          ) : (
            <CommandGroup heading="Pages">
              {results!.map((r) => (
                <CommandItem
                  key={r.name}
                  value={`${r.title} ${r.name}`}
                  onSelect={() => select(r.space, r.name)}
                >
                  <FileText className="h-4 w-4 shrink-0 opacity-70" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.title}</p>
                    {r.snippet && (
                      <p className="truncate text-xs text-muted-foreground">{r.snippet}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{r.space}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}

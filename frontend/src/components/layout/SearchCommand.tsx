"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Search, FileText, Layers, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useDebounce } from "@/hooks/use-debounce";
import { useSearch, useSpaces, useCourses } from "@/lib/queries";
import { useRouter } from "@/lib/router";
import { SpaceIconDisplay } from "@/components/common/livro-icons";

function matchesQuery(q: string, ...fields: (string | null | undefined)[]) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((f) => f?.toLowerCase().includes(needle));
}

const SearchContext = createContext<{ openSearch: () => void } | null>(null);

function useSearchDialog() {
  const ctx = useContext(SearchContext);
  if (!ctx)
    throw new Error("useSearchDialog must be used within a SearchProvider");
  return ctx;
}

/**
 * Owns the single command dialog + global ⌘K listener. Mount once near the top
 * of the tree; trigger buttons open it via context so we never render duplicate
 * dialogs (previously each Topbar trigger rendered its own).
 */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 250);
  const { data: spaces } = useSpaces();
  const { data: courses } = useCourses();
  const { data: pages, isFetching } = useSearch(debounced);
  const { goToSpace, goToCourse, goToPage } = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const trimmed = debounced.trim();
  const q = trimmed.toLowerCase();

  const filteredSpaces = useMemo(() => {
    if (!q) return [];
    return (spaces ?? []).filter((s) =>
      matchesQuery(q, s.space_name, s.space_key, s.description),
    );
  }, [spaces, q]);

  const filteredCourses = useMemo(() => {
    if (!q) return [];
    return (courses ?? []).filter((c) =>
      matchesQuery(q, c.course_name, c.course_key, c.summary),
    );
  }, [courses, q]);

  const pageResults = trimmed.length >= 2 ? (pages ?? []) : [];
  const hasResults =
    filteredSpaces.length > 0 ||
    filteredCourses.length > 0 ||
    pageResults.length > 0;

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  const selectSpace = (name: string) => {
    close();
    goToSpace(name);
  };

  const selectCourse = (name: string) => {
    close();
    goToCourse(name);
  };

  const selectPage = (space: string, page: string) => {
    close();
    goToPage(space, page);
  };

  return (
    <SearchContext.Provider value={{ openSearch: () => setOpen(true) }}>
      {children}

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search spaces, courses, pages..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {!trimmed ? (
            <CommandEmpty>
              Type to search spaces, courses, and pages.
            </CommandEmpty>
          ) : trimmed.length < 2 && !hasResults ? (
            <CommandEmpty>
              Type at least 2 characters to search pages.
            </CommandEmpty>
          ) : isFetching && !hasResults ? (
            <CommandEmpty>Searching...</CommandEmpty>
          ) : !hasResults ? (
            <CommandEmpty>No results found.</CommandEmpty>
          ) : (
            <>
              {filteredSpaces.length > 0 && (
                <CommandGroup heading="Spaces">
                  {filteredSpaces.map((s) => (
                    <CommandItem
                      key={s.name}
                      value={`space ${s.space_name} ${s.name}`}
                      onSelect={() => selectSpace(s.name)}
                    >
                      <SpaceIconDisplay
                        icon={s.icon}
                        name={s.space_name}
                        className="h-5 w-5"
                        iconClassName="h-3 w-3"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{s.space_name}</p>
                        {s.description && (
                          <p className="truncate text-xs text-muted-foreground">
                            {s.description}
                          </p>
                        )}
                      </div>
                      <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {filteredCourses.length > 0 && (
                <CommandGroup heading="Courses">
                  {filteredCourses.map((c) => (
                    <CommandItem
                      key={c.name}
                      value={`course ${c.course_name} ${c.name}`}
                      onSelect={() => selectCourse(c.name)}
                    >
                      <SpaceIconDisplay
                        icon={c.icon}
                        name={c.course_name}
                        className="h-5 w-5"
                        iconClassName="h-3 w-3"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.course_name}</p>
                        {c.summary && (
                          <p className="truncate text-xs text-muted-foreground">
                            {c.summary}
                          </p>
                        )}
                      </div>
                      <GraduationCap className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {pageResults.length > 0 && (
                <CommandGroup heading="Pages">
                  {pageResults.map((r) => (
                    <CommandItem
                      key={r.name}
                      value={`page ${r.title} ${r.name}`}
                      onSelect={() => selectPage(r.space, r.name)}
                    >
                      <FileText className="h-4 w-4 shrink-0 opacity-70" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{r.title}</p>
                        {r.snippet && (
                          <p className="truncate text-xs text-muted-foreground">
                            {r.snippet}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {r.space}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </>
          )}
        </CommandList>
      </CommandDialog>
    </SearchContext.Provider>
  );
}

/**
 * Button that opens the shared search dialog. Multiple triggers can be mounted
 * (e.g. desktop bar + mobile icon); they all control the single dialog.
 */
export function SearchTrigger({
  className,
  variant = "bar",
}: {
  className?: string;
  variant?: "bar" | "icon";
}) {
  const { openSearch } = useSearchDialog();
  const [isMac, setIsMac] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & {
      userAgentData?: { platform?: string };
    };
    const platform =
      nav.userAgentData?.platform || nav.platform || nav.userAgent || "";
    setIsMac(/mac|iphone|ipod|ipad/i.test(platform));
  }, []);

  if (variant === "icon") {
    return (
      <button
        onClick={openSearch}
        aria-label="Search spaces, courses, and pages"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Search className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button
      onClick={openSearch}
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-lg border border-brand/15 bg-brand-subtle/50 px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:border-brand/25 hover:bg-brand-subtle hover:text-foreground",
        className,
      )}
    >
      <Search className="h-4 w-4 shrink-0 opacity-70" />
      <span className="flex-1 truncate text-left">
        Search spaces, courses, pages...
      </span>
      <kbd className="hidden rounded border border-border/80 bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline">
        {isMac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

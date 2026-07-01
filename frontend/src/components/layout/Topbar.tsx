'use client';

import { useMemo } from 'react';
import { ChevronRight, Home, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRouter } from '@/lib/router';
import { useBreadcrumbs, useSpaces } from '@/lib/queries';
import { SpaceIconDisplay } from '@/components/common/livro-icons';
import { SearchTrigger } from './SearchCommand';
import { PresenceAvatars } from './PresenceAvatars';
import { ModeToggle } from '@/components/mode-toggle';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';

function CrumbSep() {
  return <ChevronRight className="mx-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden />;
}

export function Topbar() {
  const { route, goToSpace, goToPage, goHome } = useRouter();
  const { data: spaces } = useSpaces();
  const isDocs = route.section === 'docs';
  const { data: crumbs } = useBreadcrumbs(isDocs ? route.pageId : null);

  const space = isDocs ? spaces?.find((s) => s.name === route.spaceKey) : undefined;

  const displayCrumbs = useMemo(() => {
    const list = crumbs ?? [];
    if (list.length <= 3) return list;
    return [list[0], { name: '__ellipsis__', title: '…' }, ...list.slice(-2)];
  }, [crumbs]);

  const currentPageTitle =
    crumbs && crumbs.length > 0 ? crumbs[crumbs.length - 1]?.title || 'Untitled' : null;

  return (
    <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-brand/10 bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-4">
      <button
        onClick={goHome}
        className="flex shrink-0 items-center gap-2 rounded-md px-1.5 py-1 text-foreground transition-colors hover:bg-accent md:hidden"
        aria-label="Livro Docs home"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/livro_docs/images/livro.png"
          alt="Livro Docs"
          className="h-6 w-6 object-contain"
        />
      </button>

      <nav
        className="flex min-w-0 flex-1 items-center gap-0.5 text-sm"
        aria-label="Breadcrumb"
      >
        <button
          onClick={goHome}
          className={cn(
            'hidden shrink-0 items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-accent md:inline-flex',
            !space ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Home className="h-3.5 w-3.5" />
          <span>Home</span>
        </button>

        {space && (
          <>
            <CrumbSep />
            <button
              onClick={() => goToSpace(space.name)}
              className={cn(
                'flex min-w-0 max-w-[9rem] items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-accent sm:max-w-[12rem]',
                route.pageId ? 'text-muted-foreground hover:text-foreground' : 'font-medium text-foreground'
              )}
            >
              <SpaceIconDisplay icon={space.icon} name={space.space_name} className="h-5 w-5" iconClassName="h-3 w-3" />
              <span className="truncate">{space.space_name}</span>
            </button>
          </>
        )}

        <span className="hidden min-w-0 items-center md:flex">
          {displayCrumbs.map((c, i) => {
            if (c.name === '__ellipsis__') {
              return (
                <span key="ellipsis" className="flex items-center">
                  <CrumbSep />
                  <span className="px-1.5 text-muted-foreground">
                    <MoreHorizontal className="h-4 w-4" />
                  </span>
                </span>
              );
            }
            const isLast = i === displayCrumbs.length - 1;
            return (
              <span key={c.name} className="flex min-w-0 items-center">
                <CrumbSep />
                <button
                  onClick={() => space && goToPage(space.name, c.name)}
                  className={cn(
                    'max-w-[10rem] truncate rounded-md px-2 py-1 transition-colors hover:bg-accent lg:max-w-[14rem]',
                    isLast ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {c.title || 'Untitled'}
                </button>
              </span>
            );
          })}
        </span>

        {route.pageId && currentPageTitle && (
          <span className="flex min-w-0 items-center md:hidden">
            <CrumbSep />
            <span className="truncate px-1 font-medium text-foreground">{currentPageTitle}</span>
          </span>
        )}
      </nav>

      <div className="hidden flex-1 justify-center md:flex md:max-w-md lg:max-w-lg">
        <SearchTrigger className="w-full" />
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <div className="md:hidden">
          <SearchTrigger variant="icon" />
        </div>

        {isDocs && route.pageId && (
          <div className="hidden sm:block">
            <PresenceAvatars pageId={route.pageId} />
          </div>
        )}

        <div className="mx-0.5 hidden h-5 w-px bg-border sm:block" aria-hidden />

        <NotificationBell />
        <ModeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

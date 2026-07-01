'use client';

import { useEffect } from 'react';
import { useFrappe } from '@/lib/frappe';
import { RouterProvider, useRouter, loginUrl } from '@/lib/router';
import { useLivroRealtime } from '@/lib/realtime';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { SpacesOverview } from '@/components/page/SpacesOverview';
import { SpaceHome } from '@/components/page/SpaceHome';
import { PageScreen } from '@/components/page/PageScreen';
import { LabelView } from '@/components/page/LabelView';

function RouteContent() {
  const { route } = useRouter();
  if (!route.spaceKey) return <SpacesOverview />;
  if (route.label) return <LabelView space={route.spaceKey} label={route.label} />;
  if (!route.pageId) return <SpaceHome space={route.spaceKey} />;
  return <PageScreen key={route.pageId} space={route.spaceKey} pageId={route.pageId} />;
}

function Shell() {
  useLivroRealtime();
  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden h-full md:block">
        <Sidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto">
          <RouteContent />
        </main>
      </div>
    </div>
  );
}

export function AppShell() {
  const { isLoggedIn, authLoading } = useFrappe();

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      window.location.href = loginUrl();
    }
  }, [authLoading, isLoggedIn]);

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Loading your workspace...
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Redirecting to login...
      </div>
    );
  }

  return (
    <RouterProvider>
      <Shell />
    </RouterProvider>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { call } from '@/lib/frappe';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AppShell } from '@/components/layout/AppShell';

function AppNotInstalled() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-4xl font-bold">Livro Docs</CardTitle>
          <CardDescription className="text-lg text-amber-600">App is not installed on this site</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="mb-2 font-medium text-amber-800">
              The app &quot;livro_docs&quot; has been added to bench but is not yet installed on this site.
            </p>
            <p className="text-sm text-amber-700">Run the following command to install it:</p>
          </div>
          <div className="rounded-lg bg-muted p-4 font-mono text-sm">
            <p>bench --site <span className="text-brand">your-site-name</span> install-app livro_docs</p>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

export function HomeView() {
  const { isError, error } = useQuery({
    queryKey: ['backend-check'],
    queryFn: () => call('livro_docs.api.check_backend'),
    retry: false,
    staleTime: Infinity,
  });

  if (isError && error instanceof Error && error.message.toLowerCase().includes('not installed')) {
    return <AppNotInstalled />;
  }

  return <AppShell />;
}

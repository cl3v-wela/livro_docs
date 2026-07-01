import React from 'react';
import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import { FrappeProvider } from '@/lib/frappe';
import { QueryProvider } from '@/lib/query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from '@/components/theme-provider';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Livro Docs',
  description: 'A Confluence-style documentation workspace for Frappe',
};

// Served by Frappe at the domain root (not under the `/livro_docs` basePath),
// so we emit a literal <link> (React hoists it to <head>) to avoid Next.js
// prepending basePath to metadata icons.
const LOGO_URL = '/assets/livro_docs/images/livro.png';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <link rel="icon" type="image/png" href={LOGO_URL} />
      <link rel="apple-touch-icon" href={LOGO_URL} />
      <body className={poppins.className}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <QueryProvider>
            <FrappeProvider>
              <TooltipProvider delayDuration={200}>
                {children}
                <Toaster />
              </TooltipProvider>
            </FrappeProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

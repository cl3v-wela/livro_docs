import { HomeView } from '../home-view';

/**
 * Optional catch-all so deep links (e.g. /SPACE/PAGE/) resolve to the SPA
 * shell instead of 404ing. Client-side routing (see lib/router.tsx) reads the
 * space/page from window.location. For the static export we only emit the root
 * index.html here; in production Frappe's www fallback serves it for any path,
 * and the Next dev server renders this route on demand for any path.
 */
export function generateStaticParams() {
  return [{ slug: [] as string[] }];
}

export default function Page() {
  return <HomeView />;
}

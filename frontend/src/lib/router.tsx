"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";

/**
 * Lightweight client-side router for the static-export SPA.
 *
 * We deliberately avoid Next route params: deep links are served the root
 * `index.html` (via the Frappe www fallback), so we resolve the active
 * space/page from `window.location` instead. This keeps refreshes and direct
 * links working without per-page static generation.
 */

const BASE = process.env.NODE_ENV === "development" ? "" : "/livro_docs";

export type Section = "docs" | "courses";

export interface Route {
  section: Section;
  spaceKey: string | null;
  pageId: string | null;
  label?: string | null;
}

function parsePath(pathname: string, search = ""): Route {
  let p = pathname;
  if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length);
  p = p.replace(/^\/+|\/+$/g, "");
  const label = new URLSearchParams(search).get("label");
  if (!p) return { section: "docs", spaceKey: null, pageId: null, label };
  const seg = p.split("/");
  if (seg[0] === "courses") {
    return {
      section: "courses",
      spaceKey: seg[1] ? decodeURIComponent(seg[1]) : null,
      pageId: seg[2] ? decodeURIComponent(seg[2]) : null,
      label: null,
    };
  }
  return {
    section: "docs",
    spaceKey: seg[0] ? decodeURIComponent(seg[0]) : null,
    pageId: seg[1] ? decodeURIComponent(seg[1]) : null,
    label,
  };
}

function buildPath(route: Route): string {
  let path = BASE;
  if (route.section === "courses") {
    path += "/courses";
    if (route.spaceKey) {
      path += "/" + encodeURIComponent(route.spaceKey);
      if (route.pageId) path += "/" + encodeURIComponent(route.pageId);
    }
    return path + "/";
  }
  if (route.spaceKey) {
    path += "/" + encodeURIComponent(route.spaceKey);
    if (route.pageId) path += "/" + encodeURIComponent(route.pageId);
  }
  let url = (path || "") + "/";
  if (route.label) url += `?label=${encodeURIComponent(route.label)}`;
  return url;
}

interface RouterValue {
  route: Route;
  navigate: (route: Route) => void;
  goToSpace: (spaceKey: string) => void;
  goToPage: (spaceKey: string, pageId: string) => void;
  goToLabel: (spaceKey: string, label: string) => void;
  goHome: () => void;
  goToCourses: () => void;
  goToCourse: (courseKey: string) => void;
  goToLesson: (courseKey: string, lessonId: string) => void;
  href: (route: Route) => string;
}

const RouterContext = createContext<RouterValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>(() =>
    parsePath(
      typeof window !== "undefined" ? window.location.pathname : "/",
      typeof window !== "undefined" ? window.location.search : "",
    ),
  );

  useEffect(() => {
    const onPop = () =>
      setRoute(parsePath(window.location.pathname, window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((next: Route) => {
    window.history.pushState({}, "", buildPath(next));
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  const value = useMemo<RouterValue>(
    () => ({
      route,
      navigate,
      goToSpace: (spaceKey) =>
        navigate({ section: "docs", spaceKey, pageId: null }),
      goToPage: (spaceKey, pageId) =>
        navigate({ section: "docs", spaceKey, pageId }),
      goToLabel: (spaceKey, label) =>
        navigate({ section: "docs", spaceKey, pageId: null, label }),
      goHome: () => navigate({ section: "docs", spaceKey: null, pageId: null }),
      goToCourses: () =>
        navigate({ section: "courses", spaceKey: null, pageId: null }),
      goToCourse: (courseKey) =>
        navigate({ section: "courses", spaceKey: courseKey, pageId: null }),
      goToLesson: (courseKey, lessonId) =>
        navigate({ section: "courses", spaceKey: courseKey, pageId: lessonId }),
      href: buildPath,
    }),
    [route, navigate],
  );

  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("useRouter must be used within a RouterProvider");
  return ctx;
}

export function loginUrl() {
  return `${BASE}/login/`;
}

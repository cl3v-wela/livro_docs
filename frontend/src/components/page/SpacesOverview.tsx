"use client";

import { useState } from "react";
import {
  Plus,
  FileText,
  Lock,
  ChevronRight,
  ChevronDown,
  GraduationCap,
  PlayCircle,
  CircleCheck,
} from "lucide-react";
import { useSpacesPage, useCoursesPage } from "@/lib/queries";
import { useRouter } from "@/lib/router";
import type { Space, CourseListItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { SkeletonSpacesOverview } from "@/components/common/skeletons";
import { CreateSpaceDialog } from "@/components/layout/CreateSpaceDialog";
import { CreateCourseDialog } from "@/components/layout/CreateCourseDialog";
import { SpaceIconDisplay } from "@/components/common/livro-icons";
import { PageContainer } from "@/components/layout/PageContainer";

function SpaceRow({ space, onOpen }: { space: Space; onOpen: () => void }) {
  const pages = space.page_count ?? 0;

  return (
    <button
      onClick={onOpen}
      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50"
    >
      <SpaceIconDisplay
        icon={space.icon}
        name={space.space_name}
        className="h-9 w-9 shrink-0 rounded-lg"
        iconClassName="h-4 w-4"
      />

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">{space.space_name}</span>
          {space.is_restricted ? (
            <Lock
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-label="Restricted"
            />
          ) : null}
        </span>
        {space.description ? (
          <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground sm:block">
            {space.description}
          </span>
        ) : null}
      </div>

      <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        <FileText className="h-3.5 w-3.5 shrink-0" />
        {pages} {pages === 1 ? "page" : "pages"}
      </span>

      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-40 transition-opacity group-hover:opacity-100" />
    </button>
  );
}

function CourseRow({
  course,
  onOpen,
}: {
  course: CourseListItem;
  onOpen: () => void;
}) {
  const lessons = course.lesson_count ?? 0;
  const enrolled = !!course.enrollment_status;
  const progress = course.progress ?? 0;

  return (
    <button
      onClick={onOpen}
      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50"
    >
      <SpaceIconDisplay
        icon={course.icon}
        name={course.course_name}
        className="h-9 w-9 shrink-0 rounded-lg"
        iconClassName="h-4 w-4"
      />

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">{course.course_name}</span>
          {course.status === "Draft" && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
              Draft
            </span>
          )}
          {course.is_restricted ? (
            <Lock
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-label="Restricted"
            />
          ) : null}
        </span>
        {course.summary ? (
          <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground sm:block">
            {course.summary}
          </span>
        ) : null}
      </div>

      {course.enrollment_status === "Completed" ? (
        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand">
          <CircleCheck className="h-3.5 w-3.5" /> Done
        </span>
      ) : enrolled ? (
        <span className="shrink-0 text-xs text-muted-foreground">
          {Math.round(progress)}%
        </span>
      ) : null}

      <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        <PlayCircle className="h-3.5 w-3.5 shrink-0" />
        {lessons} {lessons === 1 ? "lesson" : "lessons"}
      </span>

      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-40 transition-opacity group-hover:opacity-100" />
    </button>
  );
}

const PAGE_SIZE = 5;

// Persisted at module scope so the "Load more" limit survives client-side
// navigation (the component unmounts when you leave the overview). React Query
// keeps the paged data cached by limit, so returning here restores instantly.
let persistedSpaceLimit = PAGE_SIZE;
let persistedCourseLimit = PAGE_SIZE;

export function SpacesOverview() {
  const [createOpen, setCreateOpen] = useState(false);
  const [createCourseOpen, setCreateCourseOpen] = useState(false);
  const [spaceLimit, setSpaceLimit] = useState(persistedSpaceLimit);
  const [courseLimit, setCourseLimit] = useState(persistedCourseLimit);

  const bumpSpaceLimit = () =>
    setSpaceLimit((n) => (persistedSpaceLimit = n + PAGE_SIZE));
  const bumpCourseLimit = () =>
    setCourseLimit((n) => (persistedCourseLimit = n + PAGE_SIZE));

  const {
    data: spacesPage,
    isLoading,
    isFetching: spacesFetching,
  } = useSpacesPage(spaceLimit);
  const { data: coursesPage, isFetching: coursesFetching } =
    useCoursesPage(courseLimit);
  const { goToSpace, goToCourse } = useRouter();

  const spaceItems = spacesPage?.items ?? [];
  const courseItems = coursesPage?.items ?? [];

  if (isLoading) {
    return (
      <>
        <SkeletonSpacesOverview />
        <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      </>
    );
  }

  return (
    <PageContainer>
      <div className="mb-8 rounded-2xl bg-gradient-to-br from-warm-subtle via-background to-brand-subtle/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Workspace
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
              Browse your team&apos;s knowledge and learning. Spaces hold pages
              and docs; courses guide you through modules, lessons, and quizzes.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 self-start md:mt-2">
            <Button variant="outline" onClick={() => setCreateCourseOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Create course
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Create space
            </Button>
          </div>
        </div>
      </div>

      <section className="mb-10">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Spaces
        </h2>
        {spaceItems.length === 0 ? (
          <button
            onClick={() => setCreateOpen(true)}
            className="w-full rounded-xl border border-dashed border-border/60 px-4 py-10 text-center text-muted-foreground hover:bg-accent/60"
          >
            <p className="font-medium text-foreground">
              Create your first space
            </p>
            <p className="mt-1 text-sm">
              Group related pages, guides, and docs in one place.
            </p>
          </button>
        ) : (
          <>
            <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60">
              {spaceItems.map((s) => (
                <SpaceRow
                  key={s.name}
                  space={s}
                  onOpen={() => goToSpace(s.name)}
                />
              ))}
            </div>
            {spacesPage?.has_more && (
              <button
                onClick={bumpSpaceLimit}
                disabled={spacesFetching}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-border/60 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground disabled:opacity-60"
              >
                <ChevronDown className="h-4 w-4" />
                {spacesFetching ? "Loading..." : "Load more"}
              </button>
            )}
          </>
        )}
      </section>

      <section>
        <h2 className="mb-4 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <GraduationCap className="h-4 w-4" /> Courses
        </h2>
        {courseItems.length === 0 ? (
          <button
            onClick={() => setCreateCourseOpen(true)}
            className="w-full rounded-xl border border-dashed border-border/60 px-4 py-10 text-center text-muted-foreground hover:bg-accent/60"
          >
            <p className="font-medium text-foreground">
              Create your first course
            </p>
            <p className="mt-1 text-sm">
              Organize modules and lessons into a guided path.
            </p>
          </button>
        ) : (
          <>
            <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60">
              {courseItems.map((c) => (
                <CourseRow
                  key={c.name}
                  course={c}
                  onOpen={() => goToCourse(c.name)}
                />
              ))}
            </div>
            {coursesPage?.has_more && (
              <button
                onClick={bumpCourseLimit}
                disabled={coursesFetching}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-border/60 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground disabled:opacity-60"
              >
                <ChevronDown className="h-4 w-4" />
                {coursesFetching ? "Loading..." : "Load more"}
              </button>
            )}
          </>
        )}
      </section>

      <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      <CreateCourseDialog
        open={createCourseOpen}
        onOpenChange={setCreateCourseOpen}
      />
    </PageContainer>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { Plus, GraduationCap, Search, Lock, CircleCheck, PlayCircle } from 'lucide-react';
import { useCourses } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import type { CourseListItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SpaceIconDisplay } from '@/components/common/livro-icons';
import { CreateCourseDialog } from '@/components/layout/CreateCourseDialog';
import { PageContainer } from '@/components/layout/PageContainer';

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent">
      <div
        className="h-full rounded-full bg-brand transition-all"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

function CourseCard({ course, onOpen }: { course: CourseListItem; onOpen: () => void }) {
  const lessons = course.lesson_count ?? 0;
  const enrolled = !!course.enrollment_status;
  const progress = course.progress ?? 0;

  return (
    <button
      onClick={onOpen}
      className="group flex w-full flex-col gap-3 rounded-xl border border-border/60 p-4 text-left transition-colors hover:bg-accent/50"
    >
      <div className="flex items-start gap-3">
        <SpaceIconDisplay
          icon={course.icon}
          name={course.course_name}
          className="h-11 w-11 shrink-0 rounded-xl"
          iconClassName="h-5 w-5"
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="truncate font-semibold leading-tight">{course.course_name}</h3>
            {course.status === 'Draft' && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                Draft
              </span>
            )}
            {course.is_restricted ? (
              <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Restricted" />
            ) : null}
          </div>
          <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm leading-5 text-muted-foreground">
            {course.summary || '\u00A0'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <PlayCircle className="h-3.5 w-3.5" />
          {lessons} {lessons === 1 ? 'lesson' : 'lessons'}
        </span>
        {course.enrollment_status === 'Completed' ? (
          <span className="flex items-center gap-1 font-medium text-brand">
            <CircleCheck className="h-3.5 w-3.5" /> Completed
          </span>
        ) : enrolled ? (
          <span>{Math.round(progress)}% complete</span>
        ) : (
          <span className="text-muted-foreground/70">Not enrolled</span>
        )}
      </div>

      {enrolled && course.enrollment_status !== 'Completed' && <ProgressBar value={progress} />}
    </button>
  );
}

export function CoursesOverview() {
  const { data: courses, isLoading } = useCourses();
  const { goToCourse } = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const list = courses ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.course_name.toLowerCase().includes(q) ||
        c.course_key?.toLowerCase().includes(q) ||
        c.summary?.toLowerCase().includes(q)
    );
  }, [courses, query]);

  return (
    <PageContainer>
      <div className="mb-8 rounded-2xl bg-gradient-to-br from-warm-subtle via-background to-brand-subtle/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight md:text-4xl">
              <GraduationCap className="h-8 w-8 text-brand" /> Courses
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
              Structured learning paths built from modules, lessons, and quizzes. Enroll to track
              your progress.
            </p>
          </div>
          <Button className="shrink-0 self-start md:mt-2" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Create course
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border border-border/60 bg-accent/30" />
          ))}
        </div>
      ) : (courses ?? []).length === 0 ? (
        <button
          onClick={() => setCreateOpen(true)}
          className="w-full rounded-xl px-4 py-16 text-center text-muted-foreground hover:bg-accent/60"
        >
          <p className="font-medium text-foreground">Create your first course</p>
          <p className="mt-1 text-sm">Organize modules and lessons into a guided path.</p>
        </button>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              All courses
              {query ? (
                <span className="ml-2 font-normal normal-case tracking-normal">
                  ({filtered.length} of {courses!.length})
                </span>
              ) : null}
            </h2>
            {(courses ?? []).length > 2 && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search courses..."
                  className="border-0 bg-accent/40 pl-9 shadow-none focus-visible:ring-1"
                />
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No courses match &ldquo;{query}&rdquo;
            </p>
          ) : (
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              {filtered.map((c) => (
                <CourseCard key={c.name} course={c} onOpen={() => goToCourse(c.name)} />
              ))}
            </div>
          )}
        </>
      )}

      <CreateCourseDialog open={createOpen} onOpenChange={setCreateOpen} />
    </PageContainer>
  );
}

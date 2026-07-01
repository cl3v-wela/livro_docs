'use client';

import { useMemo, useState } from 'react';
import {
  Lock,
  FileQuestion,
  Pencil,
  BarChart3,
  CircleCheck,
  Circle,
  PlayCircle,
  HelpCircle,
  FileText,
  Clock,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCourse, useEnroll, useUnenroll, useDeleteCourse } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { isNotFoundError, isPermissionError } from '@/lib/errors';
import type { Course, LessonSummary, LessonType } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { SkeletonPage } from '@/components/common/skeletons';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageContainer } from '@/components/layout/PageContainer';
import { useToast } from '@/hooks/use-toast';
import { CourseBuilder } from './CourseBuilder';
import { CourseStatistics } from './CourseStatistics';

function flattenLessons(course: Course): LessonSummary[] {
  return course.modules.flatMap((m) => m.lessons);
}

function LessonTypeIcon({ type, done }: { type: LessonType; done: boolean }) {
  if (done) return <CircleCheck className="h-4 w-4 shrink-0 text-brand" />;
  if (type === 'Video') return <PlayCircle className="h-4 w-4 shrink-0 text-muted-foreground" />;
  if (type === 'Quiz') return <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" />;
  return <Circle className="h-4 w-4 shrink-0 text-muted-foreground/50" />;
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-accent">
      <div
        className="h-full rounded-full bg-brand transition-all"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function CourseHome({ courseKey }: { courseKey: string }) {
  const { data: course, isLoading, isError, error } = useCourse(courseKey);
  const { goHome, goToLesson } = useRouter();
  const enroll = useEnroll();
  const unenroll = useUnenroll(courseKey);
  const deleteCourse = useDeleteCourse();
  const { toast } = useToast();
  const [mode, setMode] = useState<'view' | 'build' | 'stats'>('view');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const completed = useMemo(
    () => new Set(course?.completed_lessons ?? []),
    [course?.completed_lessons]
  );
  const lessons = useMemo(() => (course ? flattenLessons(course) : []), [course]);
  const nextLesson = useMemo(
    () => lessons.find((l) => !completed.has(l.name)) ?? lessons[0],
    [lessons, completed]
  );

  if (isLoading) return <SkeletonPage />;

  if (isError || !course) {
    const denied = isError && isPermissionError(error);
    const missing = isError && isNotFoundError(error);
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
        {denied ? (
          <Lock className="mb-4 h-10 w-10 text-muted-foreground" />
        ) : (
          <FileQuestion className="mb-4 h-10 w-10 text-muted-foreground" />
        )}
        <p className="text-lg font-semibold text-foreground">
          {denied ? 'Access restricted' : missing ? 'Course not found' : 'Unable to load course'}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {denied
            ? 'You do not have access to this course.'
            : missing
              ? 'This course may have been deleted.'
              : error instanceof Error
                ? error.message
                : 'Something went wrong.'}
        </p>
        <Button variant="outline" className="mt-6" onClick={goHome}>
          Back to workspace
        </Button>
      </div>
    );
  }

  if (mode === 'build' && course.can_edit) {
    return <CourseBuilder course={course} onDone={() => setMode('view')} />;
  }

  if (mode === 'stats' && course.can_edit) {
    return <CourseStatistics course={course} onDone={() => setMode('view')} />;
  }

  const enrolled = !!course.enrollment;
  const progress = course.enrollment?.progress ?? 0;
  const curriculumLocked = course.curriculum_locked ?? (!enrolled && !course.can_edit);
  const lessonCount = course.lesson_count ?? lessons.length;
  const moduleCount = course.module_count ?? course.modules.length;

  const handleEnroll = async () => {
    try {
      await enroll.mutateAsync(course.name);
      toast({ title: 'Enrolled', description: course.course_name });
    } catch (err) {
      toast({
        title: 'Could not enroll',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteCourse.mutateAsync(course.name);
      toast({ title: 'Course deleted' });
      goHome();
    } catch (err) {
      toast({
        title: 'Could not delete course',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  return (
    <PageContainer>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              {course.course_name}
            </h1>
            {course.status === 'Draft' && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold uppercase text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                Draft
              </span>
            )}
            {course.is_restricted ? (
              <Lock className="h-4 w-4 text-muted-foreground" aria-label="Restricted" />
            ) : null}
          </div>
          {course.summary && (
            <p className="mt-1 text-sm text-muted-foreground">{course.summary}</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {lessonCount} {lessonCount === 1 ? 'lesson' : 'lessons'} ·{' '}
            {moduleCount} {moduleCount === 1 ? 'module' : 'modules'}
          </p>
        </div>
        {course.can_edit && (
          <div className="flex shrink-0 items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => setMode('stats')}>
              <BarChart3 className="mr-1.5 h-3.5 w-3.5" /> Stats
            </Button>
            <Button variant="outline" size="sm" onClick={() => setMode('build')}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
            </Button>
            {course.can_admin && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        {enrolled ? (
          <>
            <Button
              onClick={() => nextLesson && goToLesson(course.name, nextLesson.name)}
              disabled={!nextLesson}
            >
              {progress > 0 ? 'Continue' : 'Start learning'}
            </Button>
            <div className="flex flex-1 items-center gap-3">
              <ProgressBar value={progress} />
              <span className="shrink-0 text-sm text-muted-foreground">
                {Math.round(progress)}%
              </span>
            </div>
          </>
        ) : course.can_enroll ? (
          <Button onClick={handleEnroll} disabled={enroll.isPending}>
            {enroll.isPending ? 'Enrolling...' : 'Enroll'}
          </Button>
        ) : course.can_edit ? (
          <Button
            variant="outline"
            onClick={() => nextLesson && goToLesson(course.name, nextLesson.name)}
            disabled={!nextLesson}
          >
            Preview lessons
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            Enrollment is invite only for this course.
          </p>
        )}
        {enrolled && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => unenroll.mutate()}
            disabled={unenroll.isPending}
            className="text-muted-foreground"
          >
            Unenroll
          </Button>
        )}
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Curriculum
      </h2>
      {curriculumLocked ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border/60 px-4 py-12 text-center">
          <Lock className="mb-3 h-8 w-8 text-muted-foreground/60" />
          <p className="font-medium text-foreground">Enroll to unlock the curriculum</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            This course has {lessonCount} {lessonCount === 1 ? 'lesson' : 'lessons'} across{' '}
            {moduleCount} {moduleCount === 1 ? 'module' : 'modules'}. Enroll to view and start
            learning.
          </p>
        </div>
      ) : course.modules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 px-4 py-12 text-center text-sm text-muted-foreground">
          No content yet.
          {course.can_edit && ' Use Edit to add modules and lessons.'}
        </div>
      ) : (
        <div className="space-y-5">
          {course.modules.map((m, mi) => (
            <div key={m.name} className="rounded-xl border border-border/60">
              <div className="border-b border-border/60 px-4 py-3">
                <p className="text-sm font-semibold">
                  <span className="text-muted-foreground">Module {mi + 1}:</span> {m.title}
                </p>
                {m.description && (
                  <p className="mt-0.5 text-sm text-muted-foreground">{m.description}</p>
                )}
              </div>
              <ul className="divide-y divide-border/60">
                {m.lessons.map((l) => {
                  const canOpen = enrolled || course.can_edit;
                  return (
                    <li key={l.name}>
                      <button
                        disabled={!canOpen}
                        onClick={() => goToLesson(course.name, l.name)}
                        className={cn(
                          'flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors',
                          canOpen ? 'hover:bg-accent/50' : 'cursor-default opacity-70'
                        )}
                      >
                        <LessonTypeIcon type={l.lesson_type} done={completed.has(l.name)} />
                        <span className="min-w-0 flex-1 truncate">{l.title || 'Untitled'}</span>
                        {l.status === 'Draft' && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                            Draft
                          </span>
                        )}
                        {l.duration_minutes ? (
                          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" /> {l.duration_minutes}m
                          </span>
                        ) : (
                          <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
                        )}
                      </button>
                    </li>
                  );
                })}
                {m.lessons.length === 0 && (
                  <li className="px-4 py-3 text-sm text-muted-foreground">No lessons yet</li>
                )}
              </ul>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this course?"
        description="This permanently deletes the course, its modules, lessons, quizzes, and all learner progress. This cannot be undone."
        confirmLabel="Delete course"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </PageContainer>
  );
}

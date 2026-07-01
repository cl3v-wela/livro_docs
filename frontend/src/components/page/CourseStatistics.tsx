'use client';

import { ArrowLeft, BarChart3, CircleCheck, Users, BookOpen, HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCourseStatistics } from '@/lib/queries';
import { isPermissionError } from '@/lib/errors';
import type { Course } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { SkeletonPage } from '@/components/common/skeletons';
import { PageContainer } from '@/components/layout/PageContainer';
import { formatDateTime } from '@/lib/format';

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  progress,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: typeof Users;
  progress?: number;
}) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-border/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <Icon className="h-5 w-5 shrink-0 text-muted-foreground/60" />
      </div>
      {progress !== undefined && (
        <div className="mt-auto pt-3">
          <ProgressBar value={progress} />
        </div>
      )}
    </div>
  );
}

function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-accent', className)}>
      <div
        className="h-full rounded-full bg-brand transition-all"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function CourseStatistics({
  course,
  onDone,
}: {
  course: Course;
  onDone: () => void;
}) {
  const { data: stats, isLoading, isError, error } = useCourseStatistics(course.name);

  if (isLoading) return <SkeletonPage />;

  if (isError || !stats) {
    const denied = isError && isPermissionError(error);
    return (
      <PageContainer>
        <button
          onClick={onDone}
          className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to course
        </button>
        <div className="rounded-xl border border-dashed border-border/60 px-4 py-12 text-center text-sm text-muted-foreground">
          {denied
            ? 'You do not have permission to view course statistics.'
            : 'Could not load statistics.'}
        </div>
      </PageContainer>
    );
  }

  const { summary, learners, lessons } = stats;

  return (
    <PageContainer>
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          onClick={onDone}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to course
        </button>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BarChart3 className="h-4 w-4" />
          Statistics
        </div>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">{course.course_name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enrollment and progress overview. Only visible to course authors.
        </p>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Enrolled" value={summary.total_enrollments} icon={Users} />
        <StatCard label="Completed" value={summary.completed} icon={CircleCheck} />
        <StatCard label="In progress" value={summary.in_progress} icon={BookOpen} />
        <StatCard
          label="Avg progress"
          value={`${Math.round(summary.average_progress)}%`}
          icon={BarChart3}
          progress={summary.average_progress}
        />
        <StatCard
          label="Completion rate"
          value={`${Math.round(summary.completion_rate)}%`}
          icon={CircleCheck}
          progress={summary.completion_rate}
        />
        <StatCard label="Quiz attempts" value={summary.quiz_attempts} icon={HelpCircle} />
      </div>

      <section className="mb-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Learners
        </h2>
        {learners.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 px-4 py-10 text-center text-sm text-muted-foreground">
            No enrollments yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-accent/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Learner</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Progress</th>
                  <th className="px-4 py-2.5 font-medium">Lessons</th>
                  <th className="px-4 py-2.5 font-medium">Enrolled</th>
                  <th className="px-4 py-2.5 font-medium">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {learners.map((l) => (
                  <tr key={l.user} className="hover:bg-accent/20">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {l.user_image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={l.user_image}
                            alt=""
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-medium">
                            {(l.full_name || l.user).charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">{l.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground">{l.user}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-xs font-medium',
                          l.status === 'Completed'
                            ? 'bg-brand-subtle text-brand'
                            : 'bg-accent text-muted-foreground'
                        )}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-[8rem] items-center gap-2">
                        <ProgressBar value={l.progress} className="flex-1" />
                        <span className="w-10 shrink-0 text-right tabular-nums text-xs text-muted-foreground">
                          {Math.round(l.progress)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">
                      {l.lessons_completed}/{summary.published_lessons}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDateTime(l.enrolled_on ?? undefined) || '—'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDateTime(l.completed_on ?? undefined) || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lessons.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Lesson completion
          </h2>
          <div className="space-y-2">
            {lessons.map((l) => (
              <div
                key={l.lesson}
                className="flex items-center gap-3 rounded-lg border border-border/60 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{l.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {l.completions} of {summary.total_enrollments} learners
                  </p>
                </div>
                <div className="flex w-32 items-center gap-2">
                  <ProgressBar value={l.completion_rate} className="flex-1" />
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {Math.round(l.completion_rate)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </PageContainer>
  );
}

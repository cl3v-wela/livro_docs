'use client';

import { useState } from 'react';
import {
  Check,
  ChevronsUpDown,
  Plus,
  Layers,
  Star,
  Clock,
  FileText,
  GraduationCap,
  CircleCheck,
  Circle,
  PlayCircle,
  HelpCircle,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSpaces, useFavorites, useRecentPages, useCourses, useCourse } from '@/lib/queries';
import { useRouter } from '@/lib/router';
import type { LessonType } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { SkeletonSidebarRow } from '@/components/common/skeletons';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageTree } from './PageTree';
import { CreateSpaceDialog } from './CreateSpaceDialog';
import { CreateCourseDialog } from './CreateCourseDialog';
import { SpaceIconDisplay } from '@/components/common/livro-icons';

function SpaceIcon({ icon, name }: { icon?: string | null; name: string }) {
  return <SpaceIconDisplay icon={icon} name={name} />;
}

function PageLinks({
  pages,
  onOpen,
}: {
  pages: { name: string; title: string; space: string }[];
  onOpen: (space: string, page: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {pages.map((p) => (
        <li key={p.name}>
          <button
            onClick={() => onOpen(p.space, p.name)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
            <span className="min-w-0 flex-1 truncate text-left">{p.title || 'Untitled'}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function LessonTypeIcon({ type, done }: { type: LessonType; done: boolean }) {
  if (done) return <CircleCheck className="h-3.5 w-3.5 shrink-0 text-brand" />;
  if (type === 'Video') return <PlayCircle className="h-3.5 w-3.5 shrink-0 opacity-70" />;
  if (type === 'Quiz') return <HelpCircle className="h-3.5 w-3.5 shrink-0 opacity-70" />;
  return <Circle className="h-3.5 w-3.5 shrink-0 opacity-40" />;
}

function CourseCurriculumNav({ courseKey }: { courseKey: string }) {
  const { data: course } = useCourse(courseKey);
  const { route, goToLesson, goToCourse, goHome } = useRouter();

  return (
    <div className="p-2">
      <button
        onClick={goHome}
        className="mb-2 flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All spaces & courses
      </button>

      {!course ? (
        <div className="space-y-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonSidebarRow key={i} />
          ))}
        </div>
      ) : (
        <>
          <button
            onClick={() => goToCourse(courseKey)}
            className="mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent"
          >
            <GraduationCap className="h-4 w-4 shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate text-left">{course.course_name}</span>
          </button>
          {course.modules.map((m) => {
            const completed = new Set(course.completed_lessons ?? []);
            return (
              <div key={m.name} className="mt-3">
                <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {m.title}
                </p>
                <ul className="space-y-0.5">
                  {m.lessons.map((l) => (
                    <li key={l.name}>
                      <button
                        onClick={() => goToLesson(courseKey, l.name)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
                          route.pageId === l.name
                            ? 'bg-accent font-medium text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <LessonTypeIcon type={l.lesson_type} done={completed.has(l.name)} />
                        <span className="min-w-0 flex-1 truncate text-left">
                          {l.title || 'Untitled'}
                        </span>
                      </button>
                    </li>
                  ))}
                  {m.lessons.length === 0 && (
                    <li className="px-2 py-1 text-xs text-muted-foreground">No lessons yet</li>
                  )}
                </ul>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

export function Sidebar() {
  const { data: spaces, isLoading } = useSpaces();
  const { data: courses } = useCourses();
  const { data: favorites } = useFavorites();
  const { data: recent } = useRecentPages();
  const { route, goToSpace, goToPage, goToCourse, goHome } = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [createCourseOpen, setCreateCourseOpen] = useState(false);

  const inCourse = route.section === 'courses' && !!route.spaceKey;
  const currentSpace = route.section === 'docs' ? spaces?.find((s) => s.name === route.spaceKey) : undefined;

  return (
    <aside className="flex h-full w-64 flex-col border-r border-brand/10 bg-sidebar">
      <div className="flex h-14 items-center gap-2 border-b border-brand/10 px-3">
        <button onClick={goHome} className="flex items-center gap-2 font-semibold text-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/livro_docs/images/livro.png"
            alt="Livro Docs"
            className="h-8 w-8 shrink-0 object-contain"
          />
          <span>Livro Docs</span>
        </button>
      </div>
      <Separator />

      {inCourse ? (
        <ScrollArea className="flex-1">
          <CourseCurriculumNav courseKey={route.spaceKey!} />
        </ScrollArea>
      ) : (
        <>
          <div className="p-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-2 rounded-md border border-brand/10 bg-background px-2 py-1.5 text-sm shadow-sm hover:border-brand/20 hover:bg-accent">
                  {currentSpace ? (
                    <>
                      <SpaceIcon icon={currentSpace.icon} name={currentSpace.space_name} />
                      <span className="min-w-0 flex-1 truncate text-left font-medium">
                        {currentSpace.space_name}
                      </span>
                    </>
                  ) : (
                    <>
                      <Layers className="h-5 w-5 text-muted-foreground" />
                      <span className="flex-1 text-left text-muted-foreground">All spaces</span>
                    </>
                  )}
                  <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-[244px]">
                <DropdownMenuItem onClick={goHome}>
                  <Layers className="h-4 w-4" /> All spaces
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {(spaces ?? []).map((s) => (
                  <DropdownMenuItem key={s.name} onClick={() => goToSpace(s.name)}>
                    <SpaceIcon icon={s.icon} name={s.space_name} />
                    <span className="min-w-0 flex-1 truncate">{s.space_name}</span>
                    {s.name === route.spaceKey && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" /> Create space
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <Separator />

          <ScrollArea className="flex-1">
            {currentSpace ? (
              <PageTree space={currentSpace.name} />
            ) : (
              <div className="p-2">
                <p className="px-1 pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Spaces
                </p>
                {isLoading ? (
                  <div className="space-y-1">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <SkeletonSidebarRow key={i} />
                    ))}
                  </div>
                ) : (spaces ?? []).length === 0 ? (
                  <Button variant="outline" className="w-full" onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-1 h-4 w-4" /> Create your first space
                  </Button>
                ) : (
                  <ul className="space-y-0.5">
                    {spaces!.map((s) => (
                      <li key={s.name}>
                        <button
                          onClick={() => goToSpace(s.name)}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground'
                          )}
                        >
                          <SpaceIcon icon={s.icon} name={s.space_name} />
                          <span className="min-w-0 flex-1 truncate text-left">{s.space_name}</span>
                          <span className="text-xs text-muted-foreground">{s.page_count ?? 0}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5">
                  <p className="flex items-center gap-1.5 px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <GraduationCap className="h-3.5 w-3.5" /> Courses
                  </p>
                  {(courses ?? []).length === 0 ? (
                    <Button variant="outline" className="w-full" onClick={() => setCreateCourseOpen(true)}>
                      <Plus className="mr-1 h-4 w-4" /> Create a course
                    </Button>
                  ) : (
                    <ul className="space-y-0.5">
                      {courses!.map((c) => (
                        <li key={c.name}>
                          <button
                            onClick={() => goToCourse(c.name)}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <SpaceIcon icon={c.icon} name={c.course_name} />
                            <span className="min-w-0 flex-1 truncate text-left">{c.course_name}</span>
                            {c.enrollment_status === 'Completed' && (
                              <CircleCheck className="h-3.5 w-3.5 shrink-0 text-brand" />
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {(favorites ?? []).length > 0 && (
                  <div className="mt-5">
                    <p className="flex items-center gap-1.5 px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Star className="h-3.5 w-3.5" /> Starred
                    </p>
                    <PageLinks pages={favorites!} onOpen={goToPage} />
                  </div>
                )}

                {(recent ?? []).length > 0 && (
                  <div className="mt-5">
                    <p className="flex items-center gap-1.5 px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" /> Recent
                    </p>
                    <PageLinks pages={recent!.slice(0, 8)} onOpen={goToPage} />
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </>
      )}

      <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      <CreateCourseDialog open={createCourseOpen} onOpenChange={setCreateCourseOpen} />
    </aside>
  );
}

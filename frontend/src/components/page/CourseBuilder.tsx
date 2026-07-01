'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  GripVertical,
  PlayCircle,
  HelpCircle,
  FileText,
} from 'lucide-react';
import {
  useUpdateCourse,
  useCreateModule,
  useUpdateModule,
  useDeleteModule,
  useReorderModules,
  useCreateLesson,
  useDeleteLesson,
  useReorderLessons,
  useSetCoursePermissions,
} from '@/lib/queries';
import { useRouter } from '@/lib/router';
import type { Course, CourseModule, CoursePermission, LessonType } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageContainer } from '@/components/layout/PageContainer';
import { useToast } from '@/hooks/use-toast';
import { CourseInvitePanel } from '@/components/page/panels/CourseInvitePanel';

const LESSON_TYPES: LessonType[] = ['Text', 'Video', 'Quiz'];

function LessonTypeIcon({ type }: { type: LessonType }) {
  if (type === 'Video') return <PlayCircle className="h-4 w-4 text-muted-foreground" />;
  if (type === 'Quiz') return <HelpCircle className="h-4 w-4 text-muted-foreground" />;
  return <FileText className="h-4 w-4 text-muted-foreground" />;
}

function ModuleEditor({ course, module, index, total }: { course: Course; module: CourseModule; index: number; total: number }) {
  const updateModule = useUpdateModule(course.name);
  const deleteModule = useDeleteModule(course.name);
  const reorderModules = useReorderModules(course.name);
  const createLesson = useCreateLesson(course.name);
  const deleteLesson = useDeleteLesson(course.name);
  const reorderLessons = useReorderLessons(course.name);
  const { goToLesson } = useRouter();
  const { toast } = useToast();

  const [title, setTitle] = useState(module.title);
  const [description, setDescription] = useState(module.description ?? '');
  const [newLesson, setNewLesson] = useState('');
  const [newType, setNewType] = useState<LessonType>('Text');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const moduleIds = course.modules.map((m) => m.name);

  const moveModule = (dir: -1 | 1) => {
    const next = [...moduleIds];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    reorderModules.mutate(next);
  };

  const moveLesson = (lessonIndex: number, dir: -1 | 1) => {
    const ids = module.lessons.map((l) => l.name);
    const target = lessonIndex + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[lessonIndex], ids[target]] = [ids[target], ids[lessonIndex]];
    reorderLessons.mutate({ module: module.name, order: ids });
  };

  const saveModule = () => {
    if (title === module.title && description === (module.description ?? '')) return;
    updateModule.mutate({ name: module.name, title: title || 'Untitled module', description });
  };

  const addLesson = async () => {
    const t = newLesson.trim();
    try {
      const created = await createLesson.mutateAsync({
        module: module.name,
        title: t || 'Untitled lesson',
        lesson_type: newType,
      });
      setNewLesson('');
      setNewType('Text');
      goToLesson(course.name, created.name);
    } catch (err) {
      toast({
        title: 'Could not add lesson',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="rounded-xl border border-border/60">
      <div className="flex items-start gap-2 border-b border-border/60 p-3">
        <GripVertical className="mt-2 h-4 w-4 shrink-0 text-muted-foreground/50" />
        <div className="flex-1 space-y-2">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveModule}
            placeholder="Module title"
            className="font-medium"
          />
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={saveModule}
            placeholder="Module description (optional)"
            className="min-h-0 text-sm"
            rows={1}
          />
        </div>
        <div className="flex shrink-0 flex-col gap-0.5">
          <button
            onClick={() => moveModule(-1)}
            disabled={index === 0}
            className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
            aria-label="Move module up"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            onClick={() => moveModule(1)}
            disabled={index === total - 1}
            className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
            aria-label="Move module down"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={() => setConfirmDelete(true)}
          className="rounded p-1 text-destructive hover:bg-destructive/10"
          aria-label="Delete module"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <ul className="divide-y divide-border/60">
        {module.lessons.map((l, li) => (
          <li key={l.name} className="flex items-center gap-2 px-3 py-2 text-sm">
            <LessonTypeIcon type={l.lesson_type} />
            <button
              onClick={() => goToLesson(course.name, l.name)}
              className="min-w-0 flex-1 truncate text-left hover:underline"
            >
              {l.title || 'Untitled'}
            </button>
            {l.status === 'Draft' && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                Draft
              </span>
            )}
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                onClick={() => moveLesson(li, -1)}
                disabled={li === 0}
                className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                aria-label="Move lesson up"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => moveLesson(li, 1)}
                disabled={li === module.lessons.length - 1}
                className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                aria-label="Move lesson down"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => deleteLesson.mutate(l.name)}
                className="rounded p-1 text-destructive hover:bg-destructive/10"
                aria-label="Delete lesson"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 p-3">
        <Input
          value={newLesson}
          onChange={(e) => setNewLesson(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addLesson();
            }
          }}
          placeholder="New lesson title"
          className="h-9 flex-1"
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as LessonType)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        >
          {LESSON_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <Button size="sm" onClick={addLesson} disabled={createLesson.isPending}>
          <Plus className="mr-1 h-4 w-4" /> Add lesson
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this module?"
        description="This deletes the module and all of its lessons. This cannot be undone."
        confirmLabel="Delete module"
        variant="destructive"
        onConfirm={() => deleteModule.mutate(module.name)}
      />
    </div>
  );
}

export function CourseBuilder({ course, onDone }: { course: Course; onDone: () => void }) {
  const updateCourse = useUpdateCourse(course.name);
  const setPermissions = useSetCoursePermissions(course.name);
  const createModule = useCreateModule(course.name);
  const { toast } = useToast();

  const [name, setName] = useState(course.course_name);
  const [summary, setSummary] = useState(course.summary ?? '');
  const [status, setStatus] = useState(course.status);
  const [enrollmentType, setEnrollmentType] = useState(course.enrollment_type);
  const [inviteList, setInviteList] = useState<CoursePermission[]>(course.permissions ?? []);
  const [newModule, setNewModule] = useState('');

  useEffect(() => {
    setInviteList(course.permissions ?? []);
  }, [course.permissions]);

  const inviteOnly = enrollmentType === 'Invite Only';
  const canManageInvites = inviteOnly && !!course.can_admin;

  const permissionsDirty =
    canManageInvites &&
    JSON.stringify(inviteList) !== JSON.stringify(course.permissions ?? []);

  const dirty =
    name !== course.course_name ||
    summary !== (course.summary ?? '') ||
    status !== course.status ||
    enrollmentType !== course.enrollment_type ||
    permissionsDirty;

  const saveSettings = async () => {
    if (canManageInvites && inviteList.length === 0) {
      toast({
        title: 'Add at least one invite',
        description: 'Invite-only courses need at least one user or role.',
        variant: 'destructive',
      });
      return;
    }
    try {
      await updateCourse.mutateAsync({
        name: course.name,
        course_name: name || course.course_name,
        summary,
        status,
        enrollment_type: enrollmentType,
      });
      if (canManageInvites) {
        await setPermissions.mutateAsync({
          isRestricted: true,
          permissions: inviteList,
        });
      }
      toast({ title: 'Course saved' });
    } catch (err) {
      toast({
        title: 'Could not save course',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  const addModule = async () => {
    const t = newModule.trim();
    try {
      await createModule.mutateAsync({ title: t || 'Untitled module' });
      setNewModule('');
    } catch (err) {
      toast({
        title: 'Could not add module',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  return (
    <PageContainer>
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={onDone}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to course
        </button>
        <Button
          onClick={saveSettings}
          disabled={!dirty || updateCourse.isPending || setPermissions.isPending}
        >
          {updateCourse.isPending || setPermissions.isPending ? 'Saving...' : 'Save course'}
        </Button>
      </div>

      <div className="rounded-xl border border-border/60 p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Course settings
        </h2>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Course name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Summary</label>
            <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Course['status'])}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Enrollment</label>
              <select
                value={enrollmentType}
                onChange={(e) =>
                  setEnrollmentType(e.target.value as Course['enrollment_type'])
                }
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="Open">Open (anyone can self-enroll)</option>
                <option value="Invite Only">Invite only</option>
              </select>
            </div>
          </div>

          {inviteOnly && !course.can_admin && (
            <p className="text-sm text-muted-foreground">
              Only course admins can manage invites. Ask an admin to add learners.
            </p>
          )}

          <CourseInvitePanel
            list={inviteList}
            onChange={setInviteList}
            enabled={canManageInvites}
          />
        </div>
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Curriculum
        </h2>
        <div className="space-y-4">
          {course.modules.map((m, i) => (
            <ModuleEditor
              key={m.name}
              course={course}
              module={m}
              index={i}
              total={course.modules.length}
            />
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Input
            value={newModule}
            onChange={(e) => setNewModule(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addModule();
              }
            }}
            placeholder="New module title"
            className="h-10 flex-1"
          />
          <Button variant="outline" onClick={addModule} disabled={createModule.isPending}>
            <Plus className="mr-1 h-4 w-4" /> Add module
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Circle,
  Lock,
  FileQuestion,
  Pencil,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  useLesson,
  useCourse,
  useUpdateLesson,
  useCompleteLesson,
} from '@/lib/queries';
import { useRouter } from '@/lib/router';
import { isNotFoundError, isPermissionError } from '@/lib/errors';
import type { Course, LessonSummary, LessonType } from '@/lib/types';
import { Editor } from '@/components/editor/EditorLazy';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SkeletonPage } from '@/components/common/skeletons';
import { useToast } from '@/hooks/use-toast';
import { QuizPlayer } from './QuizPlayer';
import { QuizEditor } from './QuizEditor';

function flatten(course?: Course): LessonSummary[] {
  return course ? course.modules.flatMap((m) => m.lessons) : [];
}

function toEmbed(url?: string | null): string | null {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return url;
}

export function LessonScreen({ courseKey, lessonId }: { courseKey: string; lessonId: string }) {
  const { data: lesson, isLoading, isError, error } = useLesson(lessonId);
  const { data: course } = useCourse(courseKey);
  const updateLesson = useUpdateLesson(courseKey);
  const completeLesson = useCompleteLesson(courseKey);
  const { goToCourse, goToLesson } = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState<string | null>(null);
  const [draftType, setDraftType] = useState<LessonType>('Text');
  const [draftVideo, setDraftVideo] = useState('');
  const [draftDuration, setDraftDuration] = useState<number>(0);
  const [draftStatus, setDraftStatus] = useState('Published');
  const [editorKey, setEditorKey] = useState(0);

  const lessons = useMemo(() => flatten(course), [course]);
  const currentIndex = lessons.findIndex((l) => l.name === lessonId);
  const prev = currentIndex > 0 ? lessons[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < lessons.length - 1 ? lessons[currentIndex + 1] : null;
  const completed = useMemo(() => new Set(course?.completed_lessons ?? []), [course?.completed_lessons]);
  const isCompleted = lesson ? completed.has(lesson.name) || !!lesson.is_completed : false;

  useEffect(() => {
    if (!lesson) return;
    setDraftTitle(lesson.title);
    setDraftContent(lesson.content);
    setDraftType(lesson.lesson_type);
    setDraftVideo(lesson.video_url ?? '');
    setDraftDuration(lesson.duration_minutes ?? 0);
    setDraftStatus(lesson.status);
  }, [lesson]);

  if (isLoading) return <SkeletonPage />;

  if (isError || !lesson) {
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
          {denied ? 'Access restricted' : missing ? 'Lesson not found' : 'Unable to load lesson'}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {denied
            ? 'Enroll in the course to access this lesson.'
            : missing
              ? 'This lesson may have been deleted.'
              : error instanceof Error
                ? error.message
                : 'Something went wrong.'}
        </p>
        <Button variant="outline" className="mt-6" onClick={() => goToCourse(courseKey)}>
          Back to course
        </Button>
      </div>
    );
  }

  const canEdit = !!lesson.can_edit;
  const editing = canEdit && mode === 'edit';
  const embed = toEmbed(lesson.video_url);

  const saveLesson = async () => {
    try {
      await updateLesson.mutateAsync({
        name: lesson.name,
        title: draftTitle || 'Untitled lesson',
        content: draftType === 'Quiz' ? undefined : draftContent ?? '',
        lesson_type: draftType,
        video_url: draftVideo,
        duration_minutes: draftDuration,
        status: draftStatus,
      });
      toast({ title: 'Lesson saved' });
      setEditorKey((k) => k + 1);
      setMode('view');
    } catch (err) {
      toast({
        title: 'Could not save lesson',
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    }
  };

  const toggleComplete = () => {
    completeLesson.mutate({ lesson: lesson.name, completed: !isCompleted });
  };

  return (
    <PageContainer>
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          onClick={() => goToCourse(courseKey)}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {course?.course_name ?? 'Course'}
        </button>
        {canEdit &&
          (editing ? (
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setMode('view')}>
                Cancel
              </Button>
              {draftType !== 'Quiz' && (
                <Button size="sm" onClick={saveLesson} disabled={updateLesson.isPending}>
                  {updateLesson.isPending ? 'Saving...' : 'Save'}
                </Button>
              )}
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setMode('edit')}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit lesson
            </Button>
          ))}
      </div>

      {editing ? (
        <div className="space-y-4">
          <Input
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="Lesson title"
            className="text-xl font-semibold"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Type</label>
              <select
                value={draftType}
                onChange={(e) => setDraftType(e.target.value as LessonType)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="Text">Text</option>
                <option value="Video">Video</option>
                <option value="Quiz">Quiz</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Duration (min)</label>
              <Input
                type="number"
                min={0}
                value={draftDuration}
                onChange={(e) => setDraftDuration(Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Status</label>
              <select
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          {draftType === 'Video' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Video URL</label>
              <Input
                value={draftVideo}
                onChange={(e) => setDraftVideo(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
          )}

          {draftType === 'Quiz' ? (
            <div className="rounded-xl border border-border/60 p-4">
              <p className="mb-3 text-sm text-muted-foreground">
                Save the lesson type first, then build the quiz below.
              </p>
              <QuizEditor
                courseKey={courseKey}
                lessonId={lesson.name}
                lessonTitle={draftTitle || lesson.title}
                onSaved={() => setMode('view')}
              />
            </div>
          ) : (
            <div className="border-t pt-3">
              <Editor
                key={`edit-${lesson.name}-${editorKey}`}
                content={draftContent}
                editable
                onChange={setDraftContent}
                pageId={lesson.name}
              />
            </div>
          )}
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{lesson.title}</h1>
          <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
            {lesson.lesson_type}
            {lesson.status === 'Draft' && ' · Draft'}
          </p>

          <div className="my-5 border-t" />

          {lesson.lesson_type === 'Quiz' ? (
            <QuizPlayer courseKey={courseKey} lessonId={lesson.name} />
          ) : (
            <>
              {lesson.lesson_type === 'Video' &&
                (embed ? (
                  <div className="mb-6 aspect-video w-full overflow-hidden rounded-xl border border-border/60 bg-black">
                    <iframe
                      src={embed}
                      title={lesson.title}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <p className="mb-6 text-sm text-muted-foreground">No video added yet.</p>
                ))}
              {lesson.content ? (
                <Editor key={`view-${lesson.name}`} content={lesson.content} editable={false} />
              ) : lesson.lesson_type === 'Text' ? (
                <p className="text-sm text-muted-foreground">This lesson has no content yet.</p>
              ) : null}
            </>
          )}
        </>
      )}

      {!editing && lesson.lesson_type !== 'Quiz' && (
        <div className="mt-8">
          <Button
            variant={isCompleted ? 'outline' : 'default'}
            onClick={toggleComplete}
            disabled={completeLesson.isPending}
          >
            {isCompleted ? (
              <>
                <CircleCheck className="mr-1.5 h-4 w-4 text-brand" /> Completed
              </>
            ) : (
              <>
                <Circle className="mr-1.5 h-4 w-4" /> Mark as complete
              </>
            )}
          </Button>
        </div>
      )}

      {!editing && (
        <div className="mt-8 flex items-center justify-between border-t pt-4">
          <button
            onClick={() => prev && goToLesson(courseKey, prev.name)}
            disabled={!prev}
            className={cn(
              'flex items-center gap-1.5 text-sm',
              prev ? 'text-muted-foreground hover:text-foreground' : 'cursor-default opacity-30'
            )}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="max-w-[12rem] truncate">{prev ? prev.title : 'Previous'}</span>
          </button>
          <button
            onClick={() => next && goToLesson(courseKey, next.name)}
            disabled={!next}
            className={cn(
              'flex items-center gap-1.5 text-sm',
              next ? 'text-muted-foreground hover:text-foreground' : 'cursor-default opacity-30'
            )}
          >
            <span className="max-w-[12rem] truncate">{next ? next.title : 'Next'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </PageContainer>
  );
}

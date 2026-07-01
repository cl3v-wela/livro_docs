'use client';

import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { api } from './api';
import { isPermissionError } from './errors';
import type { Page, PageTreeItem, PageTreeNode } from './types';

export const qk = {
  spaces: ['spaces'] as const,
  space: (name: string) => ['space', name] as const,
  pageTree: (space: string) => ['pageTree', space] as const,
  page: (name: string) => ['page', name] as const,
  breadcrumbs: (name: string) => ['breadcrumbs', name] as const,
  comments: (page: string) => ['comments', page] as const,
  search: (query: string, space?: string) => ['search', query, space ?? null] as const,
  recent: ['recent'] as const,
  favorites: ['favorites'] as const,
  versions: (page: string) => ['versions', page] as const,
  attachments: (page: string) => ['attachments', page] as const,
  notifications: ['notifications'] as const,
  unreadCount: ['unreadCount'] as const,
  templates: ['templates'] as const,
  labels: (space?: string) => ['labels', space ?? null] as const,
  pagesByLabel: (label: string, space?: string) => ['pagesByLabel', label, space ?? null] as const,
  courses: ['courses'] as const,
  course: (name: string) => ['course', name] as const,
  courseStats: (name: string) => ['courseStats', name] as const,
  lesson: (name: string) => ['lesson', name] as const,
  quiz: (lesson: string) => ['quiz', lesson] as const,
  myEnrollments: ['myEnrollments'] as const,
};

/** Build a nested tree from the flat, ordered page list returned by the API. */
export function buildTree(items: PageTreeItem[]): PageTreeNode[] {
  const byId = new Map<string, PageTreeNode>();
  for (const item of items) {
    byId.set(item.name, { ...item, children: [], depth: 0 });
  }
  const roots: PageTreeNode[] = [];
  for (const node of byId.values()) {
    if (node.parent_page && byId.has(node.parent_page)) {
      byId.get(node.parent_page)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const setDepth = (nodes: PageTreeNode[], depth: number) => {
    for (const n of nodes) {
      n.depth = depth;
      setDepth(n.children, depth + 1);
    }
  };
  setDepth(roots, 0);
  return roots;
}

// ---------------------------------------------------------------------------
// Spaces
// ---------------------------------------------------------------------------

export function useSpaces() {
  return useQuery({ queryKey: qk.spaces, queryFn: () => api.getSpaces() });
}

// Server-paginated list for the workspace overview. The key is prefixed with
// `qk.spaces`, so existing space mutations that invalidate ['spaces'] also
// refresh this paged view. `limit` grows as the user clicks "Load more".
export function useSpacesPage(limit: number) {
  return useQuery({
    queryKey: [...qk.spaces, 'page', limit],
    queryFn: () => api.getSpacesPage(limit),
    placeholderData: keepPreviousData,
  });
}

export function useCreateSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createSpace,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.spaces }),
  });
}

export function useUpdateSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateSpace,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.spaces }),
  });
}

export function useDeleteSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteSpace,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.spaces }),
  });
}

export function useSpace(name: string | null) {
  return useQuery({
    queryKey: qk.space(name ?? ''),
    queryFn: () => api.getSpace(name!),
    enabled: !!name,
  });
}

export function useSetSpacePermissions(space: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { isRestricted: boolean; permissions: import('./types').SpacePermission[] }) =>
      api.setSpacePermissions(space, p.isRestricted, p.permissions),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.space(space) });
      qc.invalidateQueries({ queryKey: qk.spaces });
      qc.invalidateQueries({ queryKey: qk.pageTree(space) });
    },
  });
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

export function usePageTree(space: string | null) {
  return useQuery({
    queryKey: qk.pageTree(space ?? ''),
    queryFn: () => api.getPageTree(space!),
    enabled: !!space,
  });
}

export function usePage(name: string | null) {
  return useQuery({
    queryKey: qk.page(name ?? ''),
    queryFn: () => api.getPage(name!),
    enabled: !!name,
    retry: (count, error) => !isPermissionError(error) && count < 2,
  });
}

export function useBreadcrumbs(name: string | null) {
  return useQuery({
    queryKey: qk.breadcrumbs(name ?? ''),
    queryFn: () => api.getBreadcrumbs(name!),
    enabled: !!name,
    retry: false,
  });
}

export function useCreatePage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createPage,
    onSuccess: (page) => {
      qc.invalidateQueries({ queryKey: qk.pageTree(page.space) });
      qc.invalidateQueries({ queryKey: qk.spaces });
    },
  });
}

export function useUpdatePage(space?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updatePage,
    onSuccess: (res, variables) => {
      qc.setQueryData<Page>(qk.page(res.name), (prev) =>
        prev
          ? {
              ...prev,
              ...res,
              // Keep the cache in sync with exactly what we persisted so that
              // re-navigating to this page doesn't show stale content.
              ...(variables.content !== undefined ? { content: variables.content } : {}),
              ...(variables.title !== undefined ? { title: variables.title } : {}),
            }
          : prev
      );
      if (space) qc.invalidateQueries({ queryKey: qk.pageTree(space) });
    },
  });
}

export function useMovePage(space: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.movePage,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.pageTree(space) }),
  });
}

export function useDeletePage(space: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.deletePage(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.pageTree(space) });
      qc.invalidateQueries({ queryKey: qk.spaces });
    },
  });
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

export function useComments(page: string | null) {
  return useQuery({
    queryKey: qk.comments(page ?? ''),
    queryFn: () => api.getComments(page!),
    enabled: !!page,
  });
}

export function useAddComment(page: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { content: string; reply_to?: string | null }) =>
      api.addComment({ page, ...p }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.comments(page) }),
  });
}

export function useDeleteComment(page: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.deleteComment(name),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.comments(page) }),
  });
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export function useSearch(query: string, space?: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: qk.search(trimmed, space),
    queryFn: () => api.search(trimmed, space),
    enabled: trimmed.length >= 2,
    staleTime: 10_000,
  });
}

// ---------------------------------------------------------------------------
// Recent & favorites
// ---------------------------------------------------------------------------

export function useRecentPages() {
  return useQuery({ queryKey: qk.recent, queryFn: () => api.getRecentPages() });
}

export function useFavorites() {
  return useQuery({ queryKey: qk.favorites, queryFn: () => api.getFavorites() });
}

export function useToggleFavorite(pageId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.toggleFavorite(pageId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.page(pageId) });
      qc.invalidateQueries({ queryKey: qk.favorites });
    },
  });
}

export function useToggleWatch(pageId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.toggleWatch(pageId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.page(pageId) }),
  });
}

export function useDuplicatePage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.duplicatePage(name),
    onSuccess: (page) => qc.invalidateQueries({ queryKey: qk.pageTree(page.space) }),
  });
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export function useSetLabels(pageId: string, space?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (labels: string[]) => api.setPageLabels(pageId, labels),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.page(pageId) });
      qc.invalidateQueries({ queryKey: qk.labels(space) });
    },
  });
}

export function useLabels(space?: string) {
  return useQuery({ queryKey: qk.labels(space), queryFn: () => api.getAllLabels(space) });
}

export function usePagesByLabel(label: string | null, space?: string) {
  return useQuery({
    queryKey: qk.pagesByLabel(label ?? '', space),
    queryFn: () => api.listPagesByLabel(label!, space),
    enabled: !!label,
  });
}

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

export function useVersions(pageId: string | null, enabled = true) {
  return useQuery({
    queryKey: qk.versions(pageId ?? ''),
    queryFn: () => api.getVersions(pageId!),
    enabled: !!pageId && enabled,
  });
}

export function useRestoreVersion(pageId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (versionName: string) => api.restoreVersion(versionName),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.page(pageId) });
      qc.invalidateQueries({ queryKey: qk.versions(pageId) });
    },
  });
}

// ---------------------------------------------------------------------------
// Attachments
// ---------------------------------------------------------------------------

export function useAttachments(pageId: string | null, enabled = true) {
  return useQuery({
    queryKey: qk.attachments(pageId ?? ''),
    queryFn: () => api.getAttachments(pageId!),
    enabled: !!pageId && enabled,
  });
}

export function useDeleteAttachment(pageId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.deleteAttachment(name),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.attachments(pageId) }),
  });
}

// ---------------------------------------------------------------------------
// Restrictions
// ---------------------------------------------------------------------------

export function useSetRestrictions(pageId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { isRestricted: boolean; restrictions: import('./types').PageRestriction[] }) =>
      api.setPageRestrictions(pageId, p.isRestricted, p.restrictions),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.page(pageId) }),
  });
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export function useNotifications() {
  return useQuery({ queryKey: qk.notifications, queryFn: () => api.getNotifications() });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: qk.unreadCount,
    queryFn: () => api.getUnreadNotificationCount(),
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.markNotificationRead(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.notifications });
      qc.invalidateQueries({ queryKey: qk.unreadCount });
    },
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.markAllNotificationsRead(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.notifications });
      qc.invalidateQueries({ queryKey: qk.unreadCount });
    },
  });
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export function useTemplates() {
  return useQuery({ queryKey: qk.templates, queryFn: () => api.getTemplates(), staleTime: Infinity });
}

export function useCreateFromTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createPageFromTemplate,
    onSuccess: (page) => {
      qc.invalidateQueries({ queryKey: qk.pageTree(page.space) });
      qc.invalidateQueries({ queryKey: qk.spaces });
    },
  });
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

export function useCourses() {
  return useQuery({ queryKey: qk.courses, queryFn: () => api.getCourses() });
}

// Server-paginated course list for the overview (see useSpacesPage).
export function useCoursesPage(limit: number) {
  return useQuery({
    queryKey: [...qk.courses, 'page', limit],
    queryFn: () => api.getCoursesPage(limit),
    placeholderData: keepPreviousData,
  });
}

export function useCourse(name: string | null) {
  return useQuery({
    queryKey: qk.course(name ?? ''),
    queryFn: () => api.getCourse(name!),
    enabled: !!name,
    retry: (count, error) => !isPermissionError(error) && count < 2,
  });
}

export function useCourseStatistics(course: string | null, enabled = true) {
  return useQuery({
    queryKey: qk.courseStats(course ?? ''),
    queryFn: () => api.getCourseStatistics(course!),
    enabled: !!course && enabled,
    // Progress/enrollments change outside this view (learners in other sessions),
    // so always pull fresh numbers when the Stats view is opened.
    staleTime: 0,
    refetchOnMount: 'always',
    retry: (count, error) => !isPermissionError(error) && count < 2,
  });
}

export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createCourse,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.courses }),
  });
}

export function useUpdateCourse(name: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateCourse,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.course(name) });
      qc.invalidateQueries({ queryKey: qk.courses });
    },
  });
}

export function useDeleteCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteCourse,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.courses }),
  });
}

export function useSetCoursePermissions(name: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { isRestricted: boolean; permissions: import('./types').CoursePermission[] }) =>
      api.setCoursePermissions(name, p.isRestricted, p.permissions),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.course(name) });
      qc.invalidateQueries({ queryKey: qk.courses });
    },
  });
}

function useCourseInvalidator(course: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: qk.course(course) });
    qc.invalidateQueries({ queryKey: qk.courses });
  };
}

export function useCreateModule(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({
    mutationFn: (p: { title?: string; description?: string }) =>
      api.createModule({ course, ...p }),
    onSuccess: invalidate,
  });
}

export function useUpdateModule(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({ mutationFn: api.updateModule, onSuccess: invalidate });
}

export function useDeleteModule(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({
    mutationFn: (name: string) => api.deleteModule(name),
    onSuccess: invalidate,
  });
}

export function useReorderModules(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({
    mutationFn: (order: string[]) => api.reorderModules(course, order),
    onSuccess: invalidate,
  });
}

export function useCreateLesson(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({
    mutationFn: (p: { module: string; title?: string; lesson_type?: import('./types').LessonType }) =>
      api.createLesson({ course, ...p }),
    onSuccess: invalidate,
  });
}

export function useLesson(name: string | null) {
  return useQuery({
    queryKey: qk.lesson(name ?? ''),
    queryFn: () => api.getLesson(name!),
    enabled: !!name,
    retry: (count, error) => !isPermissionError(error) && count < 2,
  });
}

export function useUpdateLesson(course: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.updateLesson,
    onSuccess: (_res, variables) => {
      qc.invalidateQueries({ queryKey: qk.lesson(variables.name) });
      qc.invalidateQueries({ queryKey: qk.course(course) });
    },
  });
}

export function useDeleteLesson(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({
    mutationFn: (name: string) => api.deleteLesson(name),
    onSuccess: invalidate,
  });
}

export function useReorderLessons(course: string) {
  const invalidate = useCourseInvalidator(course);
  return useMutation({
    mutationFn: (p: { module: string; order: string[] }) => api.reorderLessons(p.module, p.order),
    onSuccess: invalidate,
  });
}

export function useQuiz(lesson: string | null, enabled = true) {
  return useQuery({
    queryKey: qk.quiz(lesson ?? ''),
    queryFn: async () => (await api.getQuiz(lesson!)) ?? null,
    enabled: !!lesson && enabled,
  });
}

export function useSaveQuiz(course: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.saveQuiz,
    onSuccess: (_res, variables) => {
      qc.invalidateQueries({ queryKey: qk.quiz(variables.lesson) });
      qc.invalidateQueries({ queryKey: qk.lesson(variables.lesson) });
      qc.invalidateQueries({ queryKey: qk.course(course) });
    },
  });
}

export function useSubmitQuiz(course: string, lesson: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answers: Record<string, string[]>) => api.submitQuiz(lesson, answers),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.quiz(lesson) });
      qc.invalidateQueries({ queryKey: qk.lesson(lesson) });
      qc.invalidateQueries({ queryKey: qk.course(course) });
      qc.invalidateQueries({ queryKey: ['courseStats'] });
    },
  });
}

export function useEnroll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (course: string) => api.enroll(course),
    onSuccess: (course) => {
      qc.invalidateQueries({ queryKey: qk.course(course.name) });
      qc.invalidateQueries({ queryKey: qk.courses });
      qc.invalidateQueries({ queryKey: qk.myEnrollments });
      qc.invalidateQueries({ queryKey: ['courseStats'] });
    },
  });
}

export function useUnenroll(course: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.unenroll(course),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.course(course) });
      qc.invalidateQueries({ queryKey: qk.courses });
      qc.invalidateQueries({ queryKey: qk.myEnrollments });
      qc.invalidateQueries({ queryKey: ['courseStats'] });
    },
  });
}

export function useMyEnrollments() {
  return useQuery({ queryKey: qk.myEnrollments, queryFn: () => api.getMyEnrollments() });
}

export function useCompleteLesson(course: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { lesson: string; completed: boolean }) => {
      const res = p.completed
        ? await api.completeLesson(p.lesson)
        : await api.uncompleteLesson(p.lesson);
      return { progress: res.progress };
    },
    onSuccess: (_res, variables) => {
      qc.invalidateQueries({ queryKey: qk.lesson(variables.lesson) });
      qc.invalidateQueries({ queryKey: qk.course(course) });
      qc.invalidateQueries({ queryKey: qk.courses });
      qc.invalidateQueries({ queryKey: ['courseStats'] });
    },
  });
}

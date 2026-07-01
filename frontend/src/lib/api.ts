import { call } from './frappe';
import type {
  Attachment,
  Breadcrumb,
  Comment,
  Course,
  CourseListItem,
  CoursePermission,
  CourseModule,
  EnrollmentListItem,
  LabelCount,
  Lesson,
  LessonSummary,
  LessonType,
  MentionUser,
  NotificationItem,
  Page,
  PageRestriction,
  PageSummary,
  PageTreeItem,
  PageVersion,
  Quiz,
  QuizQuestion,
  QuizResult,
  CourseStatistics,
  RoleOption,
  SearchResult,
  Space,
  SpacePermission,
  Template,
  UserInfo,
} from './types';

const M = 'livro_docs.api';
const MC = 'livro_docs.courses';

/**
 * Typed wrapper around the livro_docs whitelisted API. All calls go through the
 * shared `call()` transport (cookie session + CSRF / token auth).
 */
export const api = {
  // Spaces
  getSpaces: (includeArchived = false) =>
    call<Space[]>(`${M}.get_spaces`, includeArchived ? { include_archived: 1 } : undefined),
  getSpacesPage: (limit: number, includeArchived = false) =>
    call<{ items: Space[]; has_more: boolean }>(`${M}.get_spaces_page`, {
      limit,
      include_archived: includeArchived ? 1 : 0,
    }),
  getSpace: (name: string) => call<Space>(`${M}.get_space`, { name }),
  createSpace: (p: { space_name: string; space_key: string; icon?: string; description?: string }) =>
    call<Space>(`${M}.create_space`, p),
  updateSpace: (p: { name: string } & Partial<Pick<Space, 'space_name' | 'icon' | 'description' | 'is_archived'>>) =>
    call<Space>(`${M}.update_space`, p),
  deleteSpace: (name: string) => call<{ deleted: string }>(`${M}.delete_space`, { name }),
  setSpacePermissions: (
    name: string,
    isRestricted: boolean,
    permissions: SpacePermission[]
  ) =>
    call<Space>(`${M}.set_space_permissions`, {
      name,
      is_restricted: isRestricted ? 1 : 0,
      permissions: JSON.stringify(permissions),
    }),

  // Pages
  getPageTree: (space: string) => call<PageTreeItem[]>(`${M}.get_page_tree`, { space }),
  getPage: (name: string) => call<Page>(`${M}.get_page`, { name }),
  createPage: (p: { space: string; title?: string; parent_page?: string | null; content?: string }) =>
    call<Page>(`${M}.create_page`, p),
  updatePage: (p: { name: string; title?: string; content?: string; status?: string }) =>
    call<Pick<Page, 'name' | 'title' | 'status' | 'modified' | 'modified_by'>>(`${M}.update_page`, p),
  movePage: (p: { name: string; parent_page?: string | null; sort_order?: number }) =>
    call<{ name: string; parent_page: string | null; sort_order: number }>(`${M}.move_page`, p),
  deletePage: (name: string) => call<{ deleted: string }>(`${M}.delete_page`, { name }),
  duplicatePage: (name: string) => call<Page>(`${M}.duplicate_page`, { name }),
  getBreadcrumbs: (page: string) => call<Breadcrumb[]>(`${M}.get_breadcrumbs`, { page }),
  getRecentPages: () => call<PageSummary[]>(`${M}.get_recent_pages`),

  // Search
  search: (query: string, space?: string) =>
    call<SearchResult[]>(`${M}.search`, space ? { query, space } : { query }),

  // Comments
  getComments: (page: string) => call<Comment[]>(`${M}.get_comments`, { page }),
  addComment: (p: { page: string; content: string; reply_to?: string | null }) =>
    call<Comment>(`${M}.add_comment`, p),
  deleteComment: (name: string) => call<{ deleted: string }>(`${M}.delete_comment`, { name }),

  // Labels
  setPageLabels: (page: string, labels: string[]) =>
    call<string[]>(`${M}.set_page_labels`, { page, labels: JSON.stringify(labels) }),
  getAllLabels: (space?: string) =>
    call<LabelCount[]>(`${M}.get_all_labels`, space ? { space } : undefined),
  listPagesByLabel: (label: string, space?: string) =>
    call<PageSummary[]>(`${M}.list_pages_by_label`, space ? { label, space } : { label }),

  // Versions
  getVersions: (page: string) => call<PageVersion[]>(`${M}.get_versions`, { page }),
  getVersion: (name: string) => call<PageVersion>(`${M}.get_version`, { name }),
  restoreVersion: (name: string) => call<Page>(`${M}.restore_version`, { name }),

  // Attachments
  getAttachments: (page: string) => call<Attachment[]>(`${M}.get_attachments`, { page }),
  deleteAttachment: (name: string) => call<{ deleted: string }>(`${M}.delete_attachment`, { name }),

  // Favorites & watchers
  toggleFavorite: (page: string) => call<{ favorited: boolean }>(`${M}.toggle_favorite`, { page }),
  getFavorites: () => call<PageSummary[]>(`${M}.get_favorites`),
  toggleWatch: (page: string) => call<{ watching: boolean }>(`${M}.toggle_watch`, { page }),

  // Restrictions
  setPageRestrictions: (page: string, isRestricted: boolean, restrictions: PageRestriction[]) =>
    call<Page>(`${M}.set_page_restrictions`, {
      page,
      is_restricted: isRestricted ? 1 : 0,
      restrictions: JSON.stringify(restrictions),
    }),

  // Notifications
  getNotifications: () => call<NotificationItem[]>(`${M}.get_notifications`),
  getUnreadNotificationCount: () => call<number>(`${M}.get_unread_notification_count`),
  markNotificationRead: (name: string) => call<{ ok: boolean }>(`${M}.mark_notification_read`, { name }),
  markAllNotificationsRead: () => call<{ ok: boolean }>(`${M}.mark_all_notifications_read`),

  // Mentions
  getMentionableUsers: (query: string, space?: string) =>
    call<MentionUser[]>(
      `${M}.get_mentionable_users`,
      space ? { query, space } : query ? { query } : { query: '' }
    ),
  getAssignableRoles: (query: string) =>
    call<RoleOption[]>(`${M}.get_assignable_roles`, query ? { query } : { query: '' }),

  // Templates
  getTemplates: () => call<Template[]>(`${M}.get_templates`),
  createPageFromTemplate: (p: { space: string; template: string; parent_page?: string | null; title?: string }) =>
    call<Page>(`${M}.create_page_from_template`, p),

  // Presence
  getUserAvatars: (users: string[]) =>
    call<Record<string, UserInfo>>(`${M}.get_user_avatars`, { users: JSON.stringify(users) }),

  // Courses
  getCourses: () => call<CourseListItem[]>(`${MC}.get_courses`),
  getCoursesPage: (limit: number) =>
    call<{ items: CourseListItem[]; has_more: boolean }>(`${MC}.get_courses_page`, { limit }),
  getCourse: (name: string) => call<Course>(`${MC}.get_course`, { name }),
  createCourse: (p: {
    course_name: string;
    course_key: string;
    icon?: string;
    summary?: string;
    description?: string;
    enrollment_type?: string;
    is_restricted?: number;
  }) => call<Course>(`${MC}.create_course`, p),
  updateCourse: (
    p: { name: string } & Partial<
      Pick<Course, 'course_name' | 'icon' | 'cover_image' | 'summary' | 'description' | 'status' | 'enrollment_type'>
    >
  ) => call<Course>(`${MC}.update_course`, p),
  deleteCourse: (name: string) => call<{ deleted: string }>(`${MC}.delete_course`, { name }),
  setCoursePermissions: (name: string, isRestricted: boolean, permissions: CoursePermission[]) =>
    call<Course>(`${MC}.set_course_permissions`, {
      name,
      is_restricted: isRestricted ? 1 : 0,
      permissions: JSON.stringify(permissions),
    }),

  // Modules
  createModule: (p: { course: string; title?: string; description?: string }) =>
    call<CourseModule>(`${MC}.create_module`, p),
  updateModule: (p: { name: string; title?: string; description?: string }) =>
    call<CourseModule>(`${MC}.update_module`, p),
  deleteModule: (name: string) => call<{ deleted: string }>(`${MC}.delete_module`, { name }),
  reorderModules: (course: string, order: string[]) =>
    call<{ ok: boolean }>(`${MC}.reorder_modules`, { course, order: JSON.stringify(order) }),

  // Lessons
  createLesson: (p: { course: string; module: string; title?: string; lesson_type?: LessonType }) =>
    call<LessonSummary>(`${MC}.create_lesson`, p),
  getLesson: (name: string) => call<Lesson>(`${MC}.get_lesson`, { name }),
  updateLesson: (p: {
    name: string;
    title?: string;
    content?: string;
    lesson_type?: LessonType;
    video_url?: string;
    duration_minutes?: number;
    status?: string;
  }) => call<Pick<Lesson, 'name' | 'title' | 'status' | 'lesson_type'>>(`${MC}.update_lesson`, p),
  deleteLesson: (name: string) => call<{ deleted: string }>(`${MC}.delete_lesson`, { name }),
  reorderLessons: (module: string, order: string[]) =>
    call<{ ok: boolean }>(`${MC}.reorder_lessons`, { module, order: JSON.stringify(order) }),

  // Quiz
  saveQuiz: (p: {
    lesson: string;
    title?: string;
    passing_score?: number;
    shuffle?: number;
    allow_retake?: number;
    questions: QuizQuestion[];
  }) => call<Quiz>(`${MC}.save_quiz`, { ...p, questions: JSON.stringify(p.questions) }),
  getQuiz: (lesson: string) => call<Quiz | null>(`${MC}.get_quiz`, { lesson }),
  submitQuiz: (lesson: string, answers: Record<string, string[]>) =>
    call<QuizResult>(`${MC}.submit_quiz`, { lesson, answers: JSON.stringify(answers) }),

  // Enrollment & progress
  enroll: (course: string) => call<Course>(`${MC}.enroll`, { course }),
  unenroll: (course: string) => call<{ unenrolled: string }>(`${MC}.unenroll`, { course }),
  getMyEnrollments: () => call<EnrollmentListItem[]>(`${MC}.get_my_enrollments`),
  getCourseStatistics: (course: string) =>
    call<CourseStatistics>(`${MC}.get_course_statistics`, { course }),
  completeLesson: (lesson: string) =>
    call<{ completed: string; progress: number }>(`${MC}.complete_lesson`, { lesson }),
  uncompleteLesson: (lesson: string) =>
    call<{ uncompleted: string; progress: number }>(`${MC}.uncomplete_lesson`, { lesson }),
};

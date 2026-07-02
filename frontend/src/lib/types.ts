export interface UserInfo {
  name: string;
  full_name: string;
  image: string | null;
}

export interface Space {
  name: string;
  space_name: string;
  space_key: string;
  icon?: string | null;
  description?: string | null;
  is_archived: 0 | 1;
  is_restricted?: 0 | 1;
  page_count?: number;
  can_view?: boolean;
  can_edit?: boolean;
  can_admin?: boolean;
  permissions?: SpacePermission[];
  members?: SpaceMember[];
}

export interface SpaceMember {
  user: string;
  full_name: string;
  image?: string | null;
  level: SpacePermissionLevel;
}

export type PermissionLevel = 'View' | 'Edit';
export type SpacePermissionLevel = 'View' | 'Edit' | 'Admin';

export interface SpacePermission {
  user?: string;
  role?: string;
  level: SpacePermissionLevel;
  full_name?: string;
  role_label?: string;
}

export type PageStatus = 'Published' | 'Draft';

export interface PageTreeItem {
  name: string;
  title: string;
  parent_page: string | null;
  sort_order: number;
  status: PageStatus;
  modified: string;
  is_restricted?: 0 | 1;
}

export interface PageRestriction {
  user?: string;
  role?: string;
  level: PermissionLevel;
  full_name?: string;
  role_label?: string;
}

export interface PageTreeNode extends PageTreeItem {
  children: PageTreeNode[];
  depth: number;
}

export interface Page {
  name: string;
  title: string;
  space: string;
  parent_page: string | null;
  status: PageStatus;
  sort_order: number;
  content: string | null;
  content_text?: string;
  owner: string;
  modified: string;
  modified_by: string;
  creation: string;
  owner_info?: UserInfo | null;
  modified_by_info?: UserInfo | null;
  labels?: string[];
  restrictions?: PageRestriction[];
  is_restricted?: 0 | 1;
  can_edit?: boolean;
  can_restrict?: boolean;
  is_favorite?: boolean;
  is_watching?: boolean;
}

export interface PageSummary {
  name: string;
  title: string;
  space: string;
  modified: string;
  is_restricted?: 0 | 1;
}

export interface PageVersion {
  name: string;
  title: string;
  snapshot_author: string;
  creation: string;
  author_info?: UserInfo | null;
  content?: string;
}

export interface Attachment {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  is_private: 0 | 1;
  owner: string;
  creation: string;
  owner_info?: UserInfo | null;
}

export interface LabelCount {
  label: string;
  count: number;
}

export interface MentionUser {
  id: string;
  label: string;
  image: string | null;
}

export interface RoleOption {
  id: string;
  label: string;
}

export interface Template {
  key: string;
  title: string;
  icon: string;
  description: string;
}

export interface NotificationItem {
  name: string;
  subject: string;
  read: 0 | 1;
  creation: string;
  document_name: string;
  from_user: string;
  type: string;
  space: string | null;
  from_user_info?: UserInfo | null;
}

export interface Breadcrumb {
  name: string;
  title: string;
}

export interface Comment {
  name: string;
  content: string;
  owner: string;
  creation: string;
  reply_to: string | null;
  author: UserInfo;
}

export interface SearchResult {
  name: string;
  title: string;
  space: string;
  snippet: string;
  modified: string;
}

// ---------------------------------------------------------------------------
// Courses (LMS)
// ---------------------------------------------------------------------------

export type CourseStatus = 'Draft' | 'Published';
export type EnrollmentType = 'Open' | 'Invite Only';
export type LessonType = 'Text' | 'Video' | 'Quiz';
export type QuestionType = 'Single Choice' | 'Multiple Choice' | 'True False';

export interface CoursePermission {
  user?: string;
  role?: string;
  level: SpacePermissionLevel;
  full_name?: string;
  role_label?: string;
}

export interface CourseListItem {
  name: string;
  course_name: string;
  course_key: string;
  icon?: string | null;
  cover_image?: string | null;
  summary?: string | null;
  status: CourseStatus;
  enrollment_type: EnrollmentType;
  is_restricted?: 0 | 1;
  lesson_count?: number;
  progress?: number | null;
  enrollment_status?: 'Enrolled' | 'Completed' | null;
  can_view?: boolean;
  can_edit?: boolean;
  can_admin?: boolean;
  is_enrolled?: boolean;
  can_enroll?: boolean;
}

export interface LessonSummary {
  name: string;
  title: string;
  module: string;
  lesson_type: LessonType;
  status: PageStatus;
  sort_order: number;
  duration_minutes?: number | null;
  quiz?: string | null;
  has_quiz?: boolean;
}

export interface CourseModule {
  name: string;
  title: string;
  description?: string | null;
  sort_order: number;
  lessons: LessonSummary[];
}

export interface Enrollment {
  name: string;
  status: 'Enrolled' | 'Completed';
  progress: number;
  enrolled_on?: string | null;
  completed_on?: string | null;
}

export interface Course extends CourseListItem {
  description?: string | null;
  modules: CourseModule[];
  module_count?: number;
  curriculum_locked?: boolean;
  enrollment: Enrollment | null;
  completed_lessons: string[];
  owner_info?: UserInfo | null;
  permissions?: CoursePermission[];
}

export interface Lesson {
  name: string;
  title: string;
  course: string;
  module: string;
  lesson_type: LessonType;
  status: PageStatus;
  sort_order: number;
  content: string | null;
  content_text?: string;
  video_url?: string | null;
  duration_minutes?: number | null;
  quiz?: string | null;
  can_edit?: boolean;
  is_completed?: boolean;
}

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  idx?: number;
  question_text: string;
  question_type: QuestionType;
  points: number;
  options: QuizOption[];
  correct_options?: string[];
  explanation?: string | null;
}

export interface QuizAttemptSummary {
  name: string;
  score: number;
  passed: 0 | 1;
  submitted_on: string;
}

export interface Quiz {
  name: string;
  title: string;
  passing_score: number;
  shuffle: 0 | 1;
  allow_retake?: 0 | 1;
  questions: QuizQuestion[];
  last_attempt?: QuizAttemptSummary | null;
  last_result?: QuizResult | null;
}

export interface QuizFeedback {
  idx: number;
  is_correct: boolean;
  correct_options: string[];
  explanation?: string | null;
}

export interface QuizResult {
  score: number;
  passed: boolean;
  passing_score: number;
  feedback: QuizFeedback[];
  answers?: Record<string, string[]>;
}

export interface EnrollmentListItem {
  name: string;
  course: string;
  status: 'Enrolled' | 'Completed';
  progress: number;
  enrolled_on?: string | null;
  completed_on?: string | null;
  course_info?: {
    name: string;
    course_name: string;
    course_key: string;
    icon?: string | null;
    summary?: string | null;
    status: CourseStatus;
  } | null;
}

export interface CourseStatsSummary {
  total_enrollments: number;
  completed: number;
  in_progress: number;
  average_progress: number;
  completion_rate: number;
  published_lessons: number;
  quiz_attempts: number;
}

export interface CourseLearnerStat {
  user: string;
  full_name: string;
  user_image?: string | null;
  status: 'Enrolled' | 'Completed';
  progress: number;
  enrolled_on?: string | null;
  completed_on?: string | null;
  lessons_completed: number;
}

export interface CourseLessonStat {
  lesson: string;
  title: string;
  completions: number;
  completion_rate: number;
}

export interface CourseStatistics {
  summary: CourseStatsSummary;
  learners: CourseLearnerStat[];
  lessons: CourseLessonStat[];
}

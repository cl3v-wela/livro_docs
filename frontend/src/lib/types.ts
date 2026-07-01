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

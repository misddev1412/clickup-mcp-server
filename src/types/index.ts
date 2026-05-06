export interface ClickUpUser {
  id: number;
  username: string;
  email: string;
  profilePicture: string | null;
}

export interface ClickUpStatus {
  status: string;
  color: string;
  type: string;
  orderindex: number;
}

export interface ClickUpTag {
  name: string;
  tag_fg: string;
  tag_bg: string;
  creator: number;
}

export interface ClickUpTask {
  id: string;
  name: string;
  status: ClickUpStatus;
  description?: string;
  markdown_description?: string;
  assignees: ClickUpUser[];
  tags: ClickUpTag[];
  priority: { id: string; priority: string; color: string; orderindex: string } | null;
  due_date: string | null;
  start_date: string | null;
  time_estimate: number | null;
  creator: ClickUpUser;
  list: { id: string; name: string; access: boolean };
  folder: { id: string; name: string; hidden: boolean; access: boolean };
  space: { id: string };
  url: string;
  parent?: string | null;
  points?: number | null;
  custom_fields?: Array<{ id: string; name: string; value: unknown }>;
}

export interface ClickUpList {
  id: string;
  name: string;
  orderindex: number;
  status: { status: string; color: string } | null;
  priority: { priority: string; color: string } | null;
  assignee: ClickUpUser | null;
  task_count: number;
  due_date: string | null;
  start_date: string | null;
  folder: { id: string; name: string; hidden: boolean; access: boolean };
  space: { id: string; name: string; access: boolean };
  archived: boolean;
  permission_level: string;
}

export interface ClickUpFolder {
  id: string;
  name: string;
  orderindex: number;
  override_statuses: boolean;
  hidden: boolean;
  space: { id: string; name: string };
  task_count: string;
  lists: ClickUpList[];
}

export interface ClickUpSpace {
  id: string;
  name: string;
  private: boolean;
  statuses: ClickUpStatus[];
  multiple_assignees: boolean;
  features: Record<string, unknown>;
}

export interface ClickUpComment {
  id: string;
  comment: Array<{ text: string }>;
  comment_text: string;
  user: ClickUpUser;
  date: string;
  resolved: boolean;
  assignee: ClickUpUser | null;
}

export interface ClickUpTimeEntry {
  id: string;
  task?: { id: string; name: string };
  wid: string;
  user: ClickUpUser;
  billable: boolean;
  start: string;
  end: string | null;
  duration: string;
  description: string;
  tags: ClickUpTag[];
}

export interface ClickUpChecklist {
  id: string;
  task_id: string;
  name: string;
  date_created: string;
  orderindex: number;
  creator: number;
  resolved: number;
  unresolved: number;
  items: ClickUpChecklistItem[];
}

export interface ClickUpChecklistItem {
  id: string;
  name: string;
  orderindex: number;
  resolved: boolean;
  assignee: ClickUpUser | null;
  date_created: string;
  created_by: ClickUpUser;
  children: ClickUpChecklistItem[];
}

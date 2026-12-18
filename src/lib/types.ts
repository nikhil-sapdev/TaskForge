import type { Timestamp } from "firebase/firestore";

export type Role = "viewer" | "editor";

export type Priority = "low" | "medium" | "high";

export type TaskStatus = "todo" | "doing" | "done";

export type Recurrence = "none" | "daily" | "weekly" | "monthly";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL: string | null;
}

/** users/{userId}/listRefs/{listId} — lookup for "lists I own or can access". */
export interface ListRef {
  listId: string;
  name: string;
  ownerId: string;
  role: Role;
  accentColor: string;
  updatedAt?: Timestamp | null;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskLocation {
  lat: number;
  lng: number;
}

/** lists/{listId} */
export interface TodoList {
  id: string;
  name: string;
  ownerId: string;
  members: Record<string, Role>;
  accentColor: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

/** lists/{listId}/tasks/{taskId} */
export interface Task {
  id: string;
  title: string;
  notes: string;
  dueDate: string | null;
  priority: Priority;
  tags: string[];
  subtasks: Subtask[];
  done: boolean;
  status: TaskStatus;
  recurrence: Recurrence;
  location: TaskLocation | null;
  assignedTo: string | null;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type TaskInput = Pick<
  Task,
  | "title"
  | "notes"
  | "dueDate"
  | "priority"
  | "tags"
  | "subtasks"
  | "location"
  | "assignedTo"
  | "status"
  | "recurrence"
>;

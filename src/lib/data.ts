import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { nextDueDate } from "./utils";
import type {
  Activity,
  ActivityType,
  Actor,
  ListRef,
  Role,
  Task,
  TaskComment,
  TaskInput,
  TodoList,
  UserProfile,
} from "./types";

const ACTIVITY_PAGE_SIZE = 60;

function listRefsCol(uid: string) {
  return collection(db!, "users", uid, "listRefs");
}

export function subscribeListRefs(
  uid: string,
  onData: (refs: ListRef[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(listRefsCol(uid), orderBy("updatedAt", "desc"));
  return onSnapshot(
    q,
    (snap) => {
      const refs = snap.docs.map((d) => ({ ...(d.data() as Omit<ListRef, "listId">), listId: d.id }));
      onData(refs);
    },
    (err) => onError(err)
  );
}

export function subscribeList(
  listId: string,
  onData: (list: TodoList | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db!, "lists", listId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({ ...(snap.data() as Omit<TodoList, "id">), id: snap.id });
    },
    (err) => onError(err)
  );
}

export function subscribeTasks(
  listId: string,
  onData: (tasks: Task[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db!, "lists", listId, "tasks"), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => {
      const tasks = snap.docs.map((d) => {
        const data = d.data() as DocumentData;
        return {
          id: d.id,
          title: data.title ?? "",
          notes: data.notes ?? "",
          dueDate: data.dueDate ?? null,
          priority: data.priority ?? "medium",
          tags: data.tags ?? [],
          subtasks: data.subtasks ?? [],
          done: Boolean(data.done),
          status: data.status ?? (data.done ? "done" : "todo"),
          recurrence: data.recurrence ?? "none",
          location: data.location ?? null,
          assignedTo: data.assignedTo ?? null,
          createdBy: data.createdBy ?? "",
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        } satisfies Task;
      });
      onData(tasks);
    },
    (err) => onError(err)
  );
}

/** Newest activity records for a list. Loaded only while the Activity tab is open. */
export function subscribeActivities(
  listId: string,
  onData: (activities: Activity[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db!, "lists", listId, "activities"),
    orderBy("createdAt", "desc"),
    limit(ACTIVITY_PAGE_SIZE)
  );
  return onSnapshot(
    q,
    (snap) => {
      const activities = snap.docs.map((d) => {
        const data = d.data() as DocumentData;
        return {
          id: d.id,
          type: (data.type ?? "task_updated") as ActivityType,
          actorId: data.actorId ?? "",
          actorName: data.actorName ?? "Someone",
          taskId: data.taskId ?? null,
          taskTitle: data.taskTitle ?? null,
          detail: data.detail ?? "",
          createdAt: data.createdAt ?? null,
        } satisfies Activity;
      });
      onData(activities);
    },
    (err) => onError(err)
  );
}

/** Comments on one task, oldest first. Loaded only while the comments dialog is open. */
export function subscribeComments(
  listId: string,
  taskId: string,
  onData: (comments: TaskComment[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db!, "lists", listId, "tasks", taskId, "comments"),
    orderBy("createdAt", "asc")
  );
  return onSnapshot(
    q,
    (snap) => {
      const comments = snap.docs.map((d) => {
        const data = d.data() as DocumentData;
        return {
          id: d.id,
          text: data.text ?? "",
          authorId: data.authorId ?? "",
          authorName: data.authorName ?? "Someone",
          createdAt: data.createdAt ?? null,
        } satisfies TaskComment;
      });
      onData(comments);
    },
    (err) => onError(err)
  );
}

/** Fetch profiles for a set of user ids. Used for member names and assignee display. */
export async function fetchProfiles(uids: string[]): Promise<Record<string, UserProfile>> {
  const unique = Array.from(new Set(uids.filter(Boolean)));
  const result: Record<string, UserProfile> = {};
  if (unique.length === 0) return result;

  // Firestore "in" queries accept up to 30 values (10 on older projects); use chunks of 10.
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 10) chunks.push(unique.slice(i, i + 10));

  await Promise.all(
    chunks.map(async (chunk) => {
      const snap = await getDocs(
        query(collection(db!, "users"), where(documentId(), "in", chunk))
      );
      snap.docs.forEach((d) => {
        const data = d.data();
        result[d.id] = {
          uid: d.id,
          name: data.name ?? "",
          email: data.email ?? "",
          photoURL: data.photoURL ?? null,
        };
      });
    })
  );
  return result;
}

/* -------------------------------------------------------------------------- */
/* Activity log                                                                */
/* -------------------------------------------------------------------------- */

async function logActivity(
  listId: string,
  actor: Actor,
  entry: {
    type: ActivityType;
    detail: string;
    taskId?: string | null;
    taskTitle?: string | null;
  }
): Promise<void> {
  await addDoc(collection(db!, "lists", listId, "activities"), {
    type: entry.type,
    actorId: actor.uid,
    actorName: actor.name.trim().slice(0, 100) || "Someone",
    taskId: entry.taskId ?? null,
    taskTitle: entry.taskTitle ?? null,
    detail: entry.detail.slice(0, 300),
    createdAt: serverTimestamp(),
  });
}

/**
 * Activity is a secondary record. If it fails, the main change must still succeed,
 * so errors are logged instead of shown to the user.
 */
async function safeLogActivity(
  listId: string,
  actor: Actor,
  entry: {
    type: ActivityType;
    detail: string;
    taskId?: string | null;
    taskTitle?: string | null;
  }
): Promise<void> {
  try {
    await logActivity(listId, actor, entry);
  } catch (err) {
    console.error("Failed to write activity log entry", err);
  }
}

/* -------------------------------------------------------------------------- */
/* Lists                                                                       */
/* -------------------------------------------------------------------------- */

export async function createList(
  uid: string,
  actorName: string,
  name: string,
  accentColor: string
): Promise<string> {
  const now = serverTimestamp();
  const ref = await addDoc(collection(db!, "lists"), {
    name: name.trim(),
    ownerId: uid,
    members: { [uid]: "editor" as Role },
    accentColor,
    createdAt: now,
    updatedAt: now,
  });
  await setDoc(doc(db!, "users", uid, "listRefs", ref.id), {
    listId: ref.id,
    name: name.trim(),
    ownerId: uid,
    role: "editor" as Role,
    accentColor,
    updatedAt: now,
  });
  await safeLogActivity(ref.id, { uid, name: actorName }, {
    type: "list_created",
    detail: "created this list",
  });
  return ref.id;
}

export async function updateListDetails(
  list: TodoList,
  actor: Actor,
  patch: { name?: string; accentColor?: string }
): Promise<void> {
  const next = {
    name: patch.name !== undefined ? patch.name.trim() : list.name,
    accentColor: patch.accentColor ?? list.accentColor,
  };
  await updateDoc(doc(db!, "lists", list.id), {
    ...next,
    updatedAt: serverTimestamp(),
  });
  // Keep every member's lookup doc in sync so the home screen stays correct.
  await Promise.all(
    Object.keys(list.members).map((memberId) =>
      setDoc(
        doc(db!, "users", memberId, "listRefs", list.id),
        {
          listId: list.id,
          name: next.name,
          ownerId: list.ownerId,
          role: list.members[memberId],
          accentColor: next.accentColor,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    )
  );

  const changes: string[] = [];
  if (next.name !== list.name) changes.push(`renamed the list to “${next.name}”`);
  if (next.accentColor !== list.accentColor) changes.push("changed the list color");
  if (changes.length > 0) {
    await safeLogActivity(list.id, actor, {
      type: "list_updated",
      detail: changes.join(" and "),
    });
  }
}

async function deleteTaskComments(listId: string, taskId: string): Promise<void> {
  const snap = await getDocs(collection(db!, "lists", listId, "tasks", taskId, "comments"));
  // Keep each batch under the 500-write limit.
  for (let i = 0; i < snap.docs.length; i += 450) {
    const batch = writeBatch(db!);
    snap.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export async function deleteList(list: TodoList): Promise<void> {
  const tasksSnap = await getDocs(collection(db!, "lists", list.id, "tasks"));
  // Firestore does not delete subcollections with the parent, so clear comments first.
  await Promise.all(tasksSnap.docs.map((d) => deleteTaskComments(list.id, d.id)));
  const batch = writeBatch(db!);
  tasksSnap.docs.forEach((d) => batch.delete(d.ref));
  Object.keys(list.members).forEach((memberId) =>
    batch.delete(doc(db!, "users", memberId, "listRefs", list.id))
  );
  batch.delete(doc(db!, "lists", list.id));
  await batch.commit();
}

/** Find a user by email and add or update them as a member of the list. */
export async function shareListByEmail(
  list: TodoList,
  actor: Actor,
  email: string,
  role: Role
): Promise<{ uid: string; name: string; role: Role }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) throw new Error("Enter an email address.");

  const snap = await getDocs(
    query(collection(db!, "users"), where("email", "==", normalized))
  );
  if (snap.empty) {
    throw new Error("No TaskForge user has that email. Ask them to sign up first.");
  }
  const target = snap.docs[0];
  const targetUid = target.id;
  if (targetUid === list.ownerId) {
    throw new Error("The list owner is already a member.");
  }
  const targetData = target.data();
  const targetName = targetData.name || normalized;
  const members = { ...list.members, [targetUid]: role };

  await updateDoc(doc(db!, "lists", list.id), {
    members,
    updatedAt: serverTimestamp(),
  });
  await setDoc(
    doc(db!, "users", targetUid, "listRefs", list.id),
    {
      listId: list.id,
      name: list.name,
      ownerId: list.ownerId,
      role,
      accentColor: list.accentColor,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  await safeLogActivity(list.id, actor, {
    type: "member_added",
    detail: `shared the list with ${targetName} as ${role === "editor" ? "an editor" : "a viewer"}`,
  });
  return { uid: targetUid, name: targetName, role };
}

export async function updateMemberRole(
  list: TodoList,
  actor: Actor,
  memberId: string,
  memberName: string,
  role: Role
): Promise<void> {
  if (memberId === list.ownerId) throw new Error("You cannot change the list owner's role.");
  const members = { ...list.members, [memberId]: role };
  await updateDoc(doc(db!, "lists", list.id), {
    members,
    updatedAt: serverTimestamp(),
  });
  await setDoc(
    doc(db!, "users", memberId, "listRefs", list.id),
    { role, updatedAt: serverTimestamp() },
    { merge: true }
  );
  await safeLogActivity(list.id, actor, {
    type: "member_role_changed",
    detail: `changed ${memberName}'s role to ${role === "editor" ? "editor" : "viewer"}`,
  });
}

export async function removeListMember(
  list: TodoList,
  actor: Actor,
  memberId: string,
  memberName: string
): Promise<void> {
  if (memberId === list.ownerId) throw new Error("You cannot remove the list owner.");
  const members = { ...list.members };
  delete members[memberId];
  await updateDoc(doc(db!, "lists", list.id), {
    members,
    updatedAt: serverTimestamp(),
  });
  await deleteDoc(doc(db!, "users", memberId, "listRefs", list.id));
  await safeLogActivity(list.id, actor, {
    type: "member_removed",
    detail: `removed ${memberName} from the list`,
  });
}

/* -------------------------------------------------------------------------- */
/* Tasks                                                                       */
/* -------------------------------------------------------------------------- */

export async function createTask(listId: string, actor: Actor, input: TaskInput): Promise<void> {
  const now = serverTimestamp();
  const title = input.title.trim();
  const ref = await addDoc(collection(db!, "lists", listId, "tasks"), {
    ...input,
    title,
    notes: input.notes.trim(),
    done: false,
    createdBy: actor.uid,
    createdAt: now,
    updatedAt: now,
  });
  await safeLogActivity(listId, actor, {
    type: "task_created",
    detail: `created task “${title}”`,
    taskId: ref.id,
    taskTitle: title,
  });
}

export async function updateTask(
  listId: string,
  actor: Actor,
  task: Task,
  patch: Partial<TaskInput> & { done?: boolean },
  activity: { type: ActivityType; detail: string }
): Promise<void> {
  await updateDoc(doc(db!, "lists", listId, "tasks", task.id), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
  await safeLogActivity(listId, actor, {
    type: activity.type,
    detail: activity.detail,
    taskId: task.id,
    taskTitle: task.title,
  });
}

export async function deleteTask(listId: string, actor: Actor, task: Task): Promise<void> {
  await deleteTaskComments(listId, task.id);
  await deleteDoc(doc(db!, "lists", listId, "tasks", task.id));
  await safeLogActivity(listId, actor, {
    type: "task_deleted",
    detail: `deleted task “${task.title}”`,
    taskId: task.id,
    taskTitle: task.title,
  });
}

/**
 * Mark a task done or not done. Completing a repeating task creates the next
 * task with the next due date. The new task keeps the same details and resets subtasks.
 */
export async function setTaskDone(
  listId: string,
  actor: Actor,
  task: Task,
  done: boolean
): Promise<void> {
  await updateDoc(doc(db!, "lists", listId, "tasks", task.id), {
    done,
    status: done ? "done" : "todo",
    updatedAt: serverTimestamp(),
  });
  await safeLogActivity(listId, actor, {
    type: done ? "task_completed" : "task_reopened",
    detail: `${done ? "completed" : "reopened"} task “${task.title}”`,
    taskId: task.id,
    taskTitle: task.title,
  });
  if (!done || task.recurrence === "none" || !task.dueDate) return;
  await createTask(listId, actor, {
    title: task.title,
    notes: task.notes,
    dueDate: nextDueDate(task.dueDate, task.recurrence),
    priority: task.priority,
    tags: task.tags,
    subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
    location: task.location,
    assignedTo: task.assignedTo,
    recurrence: task.recurrence,
    status: "todo",
  });
}

/* -------------------------------------------------------------------------- */
/* Comments                                                                    */
/* -------------------------------------------------------------------------- */

export async function addComment(
  listId: string,
  actor: Actor,
  task: Pick<Task, "id" | "title">,
  text: string
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Write a comment first.");
  if (trimmed.length > 1000) throw new Error("Comments can have at most 1000 characters.");
  await addDoc(collection(db!, "lists", listId, "tasks", task.id, "comments"), {
    text: trimmed,
    authorId: actor.uid,
    authorName: actor.name.trim().slice(0, 100) || "Someone",
    createdAt: serverTimestamp(),
  });
  await safeLogActivity(listId, actor, {
    type: "task_commented",
    detail: `commented on “${task.title}”`,
    taskId: task.id,
    taskTitle: task.title,
  });
}

export async function deleteComment(
  listId: string,
  taskId: string,
  commentId: string
): Promise<void> {
  await deleteDoc(doc(db!, "lists", listId, "tasks", taskId, "comments", commentId));
}

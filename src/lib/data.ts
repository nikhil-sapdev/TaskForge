import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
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
import type { ListRef, Role, Task, TaskInput, TodoList, UserProfile } from "./types";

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

export async function createList(uid: string, name: string, accentColor: string): Promise<string> {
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
  return ref.id;
}

export async function updateListDetails(
  list: TodoList,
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
}

export async function deleteList(list: TodoList): Promise<void> {
  const tasksSnap = await getDocs(collection(db!, "lists", list.id, "tasks"));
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
  return { uid: targetUid, name: targetData.name || normalized, role };
}

export async function updateMemberRole(
  list: TodoList,
  memberId: string,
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
}

export async function removeListMember(list: TodoList, memberId: string): Promise<void> {
  if (memberId === list.ownerId) throw new Error("You cannot remove the list owner.");
  const members = { ...list.members };
  delete members[memberId];
  await updateDoc(doc(db!, "lists", list.id), {
    members,
    updatedAt: serverTimestamp(),
  });
  await deleteDoc(doc(db!, "users", memberId, "listRefs", list.id));
}

export async function createTask(listId: string, uid: string, input: TaskInput): Promise<void> {
  const now = serverTimestamp();
  await addDoc(collection(db!, "lists", listId, "tasks"), {
    ...input,
    title: input.title.trim(),
    notes: input.notes.trim(),
    done: false,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateTask(
  listId: string,
  taskId: string,
  patch: Partial<TaskInput> & { done?: boolean }
): Promise<void> {
  await updateDoc(doc(db!, "lists", listId, "tasks", taskId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTask(listId: string, taskId: string): Promise<void> {
  await deleteDoc(doc(db!, "lists", listId, "tasks", taskId));
}

/**
 * Mark a task done or not done. Completing a repeating task creates the next
 * task with the next due date. The new task keeps the same details and resets subtasks.
 */
export async function setTaskDone(
  listId: string,
  uid: string,
  task: Task,
  done: boolean
): Promise<void> {
  await updateTask(listId, task.id, { done, status: done ? "done" : "todo" });
  if (!done || task.recurrence === "none" || !task.dueDate) return;
  await createTask(listId, uid, {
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


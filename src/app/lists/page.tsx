"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity as ActivityIcon,
  ArrowLeft,
  CalendarDays,
  Columns3,
  ListChecks,
  ListTodo,
  Loader2,
  Map as MapIcon,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Protected } from "@/components/protected";
import { AppHeader } from "@/components/app-header";
import { TaskItem } from "@/components/task-item";
import { TaskDialog } from "@/components/task-dialog";
import { CalendarView } from "@/components/calendar-view";
import { KanbanBoard } from "@/components/kanban-board";
import { ShareDialog } from "@/components/share-dialog";
import { EditListDialog } from "@/components/edit-list-dialog";
import { ActivityFeed } from "@/components/activity-feed";
import { TaskCommentsDialog } from "@/components/task-comments-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  deleteList,
  deleteTask,
  fetchProfiles,
  setTaskDone,
  subscribeList,
  subscribeTasks,
  updateTask,
} from "@/lib/data";
import { ACCENT_COLORS, TASK_STATUSES, cn, getActor, initials } from "@/lib/utils";
import type { Task, TaskStatus, TodoList, UserProfile } from "@/lib/types";

function accentHsl(value: string): string {
  return ACCENT_COLORS.find((c) => c.value === value)?.hsl ?? "262 83% 58%";
}

type Filter = "all" | "active" | "done";

// Leaflet needs the browser window, so the map loads on the client only.
const ListMap = dynamic(() => import("@/components/list-map").then((m) => m.ListMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-[55vh] min-h-[320px] w-full items-center justify-center rounded-xl border bg-muted text-sm text-muted-foreground">
      Loading map...
    </div>
  ),
});

const PRIORITY_ORDER: Record<Task["priority"], number> = { high: 0, medium: 1, low: 2 };

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (!a.done) {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      if (a.priority !== b.priority) return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    }
    return 0;
  });
}

function ListView() {
  const searchParams = useSearchParams();
  const listId = searchParams.get("id") ?? "";
  const router = useRouter();
  const { user, profile } = useAuth();

  const [list, setList] = useState<TodoList | null | undefined>(undefined);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});
  const [accessError, setAccessError] = useState(false);
  const [actionError, setActionError] = useState("");

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [newTaskDueDate, setNewTaskDueDate] = useState<string | null>(null);
  const [commentTaskId, setCommentTaskId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!listId) return;
    setList(undefined);
    setTasks(null);
    setAccessError(false);
    const unsubList = subscribeList(
      listId,
      (data) => setList(data),
      (err) => {
        console.error(err);
        setAccessError(true);
        setList(null);
      }
    );
    return unsubList;
  }, [listId]);

  useEffect(() => {
    if (!listId || !user) return;
    const unsubTasks = subscribeTasks(
      listId,
      (data) => setTasks(data),
      (err) => {
        console.error(err);
        // Permission errors are already reported by the list listener.
        if ((err as { code?: string }).code !== "permission-denied") {
          setActionError("Could not load tasks. Check your connection.");
        }
        setTasks([]);
      }
    );
    return unsubTasks;
  }, [listId, user]);

  const membersKey = list ? Object.keys(list.members).sort().join(",") : "";

  useEffect(() => {
    if (!list) return;
    let cancelled = false;
    fetchProfiles(Object.keys(list.members))
      .then((map) => {
        if (!cancelled) setProfiles((prev) => ({ ...prev, ...map }));
      })
      .catch((err) => console.error("Failed to load member profiles", err));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membersKey]);

  const canEdit = Boolean(
    list && user && (list.ownerId === user.uid || list.members[user.uid] === "editor")
  );
  const isOwner = Boolean(list && user && list.ownerId === user.uid);

  const visibleTasks = useMemo(() => {
    if (!tasks) return [];
    const needle = search.trim().toLowerCase();
    const filtered = tasks.filter((task) => {
      if (filter === "active" && task.done) return false;
      if (filter === "done" && !task.done) return false;
      if (!needle) return true;
      return (
        task.title.toLowerCase().includes(needle) ||
        task.notes.toLowerCase().includes(needle) ||
        task.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
    return sortTasks(filtered);
  }, [tasks, filter, search]);

  const counts = useMemo(() => {
    const all = tasks ?? [];
    const done = all.filter((t) => t.done).length;
    return { all: all.length, active: all.length - done, done };
  }, [tasks]);

  async function handleToggle(task: Task) {
    if (!list || !user) return;
    setActionError("");
    try {
      await setTaskDone(list.id, getActor(user, profile), task, !task.done);
    } catch (err) {
      console.error(err);
      setActionError("Could not update the task. Check your connection.");
    }
  }

  async function handleMove(task: Task, status: TaskStatus) {
    if (!list || !user) return;
    setActionError("");
    try {
      const actor = getActor(user, profile);
      if (status === "done" && !task.done) {
        await setTaskDone(list.id, actor, task, true);
      } else {
        const statusLabel = TASK_STATUSES.find((s) => s.value === status)?.label ?? status;
        await updateTask(
          list.id,
          actor,
          task,
          { status, done: status === "done" },
          { type: "task_moved", detail: `moved “${task.title}” to ${statusLabel}` }
        );
      }
    } catch (err) {
      console.error(err);
      setActionError("Could not move the task. Check your connection.");
    }
  }

  async function handleDeleteTask(task: Task) {
    if (!list || !user) return;
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setActionError("");
    try {
      await deleteTask(list.id, getActor(user, profile), task);
    } catch (err) {
      console.error(err);
      setActionError("Could not delete the task. Check your connection.");
    }
  }

  async function handleDeleteList() {
    if (!list) return;
    setDeleting(true);
    setActionError("");
    try {
      await deleteList(list);
      router.replace("/");
    } catch (err) {
      console.error(err);
      setActionError("Could not delete the list. Check your connection and permissions.");
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  function openCreateTask(dueDate: string | null = null) {
    setEditingTask(null);
    setNewTaskDueDate(dueDate);
    setTaskDialogOpen(true);
  }

  function openEditTask(task: Task) {
    setEditingTask(task);
    setNewTaskDueDate(null);
    setTaskDialogOpen(true);
  }

  // Loading list
  if (list === undefined && listId) {
    return (
      <div className="min-h-dvh bg-muted/30">
        <AppHeader />
        <main className="container max-w-4xl space-y-4 py-6">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-full max-w-sm" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </main>
      </div>
    );
  }

  // Not found or no permission
  if (!list) {
    return (
      <div className="min-h-dvh bg-muted/30">
        <AppHeader />
        <main className="container max-w-4xl py-10">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <ListTodo className="h-6 w-6 text-muted-foreground" />
              </span>
              <h1 className="text-lg font-semibold">
                {accessError ? "You do not have access to this list" : "List not found"}
              </h1>
              <p className="max-w-sm text-sm text-muted-foreground">
                {accessError
                  ? "Ask the owner to share it with your email, or sign in with the right account."
                  : "This list was deleted, or the link is wrong."}
              </p>
              <Button asChild variant="outline" className="mt-2">
                <Link href="/">
                  <ArrowLeft className="h-4 w-4" /> Back to your lists
                </Link>
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const memberIds = Object.keys(list.members);
  const accent = accentHsl(list.accentColor);
  const donePercent = counts.all > 0 ? Math.round((counts.done / counts.all) * 100) : 0;
  // Read the live task so the title and permissions stay current while comments are open.
  const commentTask = commentTaskId ? (tasks ?? []).find((t) => t.id === commentTaskId) ?? null : null;

  return (
    <div className="min-h-dvh bg-muted/30 pb-16">
      <AppHeader />
      <main className="container max-w-4xl py-5 sm:py-7">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> All lists
        </Link>

        {/* List header card */}
        <Card className="mb-5 overflow-hidden">
          <div className="h-1.5 w-full" style={{ backgroundColor: `hsl(${accent})` }} />
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: `hsl(${accent})` }}
                >
                  <ListTodo className="h-5 w-5" />
                </span>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
                      {list.name}
                    </h1>
                    {isOwner ? (
                      <Badge variant="secondary">Owner</Badge>
                    ) : canEdit ? (
                      <Badge variant="secondary">Can edit</Badge>
                    ) : (
                      <Badge variant="outline">View only</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{counts.all} tasks</span>
                    <span aria-hidden>·</span>
                    <span>
                      {counts.done} / {counts.all} done
                    </span>
                    <div className="ml-1 flex items-center -space-x-2">
                      {memberIds.slice(0, 5).map((id) => {
                        const name = profiles[id]?.name || profiles[id]?.email || "Member";
                        return (
                          <span
                            key={id}
                            title={name}
                            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[10px] font-semibold text-primary"
                          >
                            {initials(name, "U")}
                          </span>
                        );
                      })}
                      {memberIds.length > 5 && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold">
                          +{memberIds.length - 5}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <Button variant="outline" size="sm" onClick={() => setShareOpen(true)}>
                    <Share2 className="h-4 w-4" /> Share
                  </Button>
                )}
                {canEdit && (
                  <Button variant="outline" size="icon-sm" aria-label="Edit list" onClick={() => setEditOpen(true)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
                {isOwner && (
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label="Delete list"
                    onClick={() => setDeleteOpen(true)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {counts.all > 0 && (
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${donePercent}%`, backgroundColor: `hsl(${accent})` }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {actionError && (
          <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {actionError}
          </p>
        )}

        <Tabs defaultValue="list">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="h-auto flex-wrap justify-start sm:justify-center">
              <TabsTrigger value="list">
                <ListChecks className="h-4 w-4" /> Tasks
              </TabsTrigger>
              <TabsTrigger value="board">
                <Columns3 className="h-4 w-4" /> Board
              </TabsTrigger>
              <TabsTrigger value="calendar">
                <CalendarDays className="h-4 w-4" /> Calendar
              </TabsTrigger>
              <TabsTrigger value="map">
                <MapIcon className="h-4 w-4" /> Map
              </TabsTrigger>
              <TabsTrigger value="activity">
                <ActivityIcon className="h-4 w-4" /> Activity
              </TabsTrigger>
            </TabsList>
            {canEdit && (
              <Button onClick={() => openCreateTask()} className="sm:w-auto">
                <Plus className="h-4 w-4" /> Add task
              </Button>
            )}
          </div>

          <TabsContent value="list" className="space-y-4">
            {tasks === null ? (
              <div className="space-y-3">
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
                <Skeleton className="h-20 w-full rounded-xl" />
              </div>
            ) : tasks.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <ListChecks className="h-6 w-6" />
                  </span>
                  <div className="space-y-1">
                    <h2 className="font-semibold">This list is empty</h2>
                    <p className="max-w-sm text-sm text-muted-foreground">
                      {canEdit
                        ? "Add your first task with a due date, priority, subtasks or a map pin."
                        : "There are no tasks in this list yet. Editors can add tasks."}
                    </p>
                  </div>
                  {canEdit && (
                    <Button onClick={() => openCreateTask()} className="mt-1">
                      <Plus className="h-4 w-4" /> Add task
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
                    {(
                      [
                        { value: "all", label: `All (${counts.all})` },
                        { value: "active", label: `Active (${counts.active})` },
                        { value: "done", label: `Done (${counts.done})` },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setFilter(item.value)}
                        className={cn(
                          "rounded-md px-3 py-1 text-xs font-medium transition-colors sm:text-sm",
                          filter === item.value
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search tasks or tags"
                      className="pl-8"
                      aria-label="Search tasks"
                    />
                  </div>
                </div>

                {visibleTasks.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                      <Search className="h-5 w-5 text-muted-foreground" />
                      <p className="text-sm font-medium">No tasks match your filter</p>
                      <p className="text-xs text-muted-foreground">
                        Try a different filter, or clear the search.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <ul className="space-y-2.5">
                    {visibleTasks.map((task) => (
                      <TaskItem
                        key={task.id}
                        task={task}
                        canEdit={canEdit}
                        profiles={profiles}
                        onToggle={handleToggle}
                        onEdit={openEditTask}
                        onDelete={handleDeleteTask}
                        onComments={(t) => setCommentTaskId(t.id)}
                      />
                    ))}
                  </ul>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="board">
            {tasks === null ? (
              <div className="grid gap-4 md:grid-cols-3">
                <Skeleton className="h-48 w-full rounded-xl" />
                <Skeleton className="h-48 w-full rounded-xl" />
                <Skeleton className="h-48 w-full rounded-xl" />
              </div>
            ) : (
              <KanbanBoard
                tasks={tasks}
                canEdit={canEdit}
                profiles={profiles}
                onEdit={openEditTask}
                onMove={handleMove}
              />
            )}
          </TabsContent>

          <TabsContent value="calendar">
            {tasks === null ? (
              <Skeleton className="h-[420px] w-full rounded-xl" />
            ) : (
              <CalendarView
                tasks={tasks}
                canEdit={canEdit}
                onEdit={openEditTask}
                onCreate={(date) => openCreateTask(date)}
              />
            )}
          </TabsContent>

          <TabsContent value="map">
            <ListMap tasks={tasks ?? []} profiles={profiles} />
          </TabsContent>

          <TabsContent value="activity">
            <ActivityFeed listId={list.id} />
          </TabsContent>
        </Tabs>
      </main>

      {canEdit && (
        <TaskDialog
          open={taskDialogOpen}
          onOpenChange={(open) => {
            setTaskDialogOpen(open);
            if (!open) setNewTaskDueDate(null);
          }}
          list={list}
          task={editingTask}
          profiles={profiles}
          defaultDueDate={newTaskDueDate}
        />
      )}
      {commentTask && (
        <TaskCommentsDialog
          open
          onOpenChange={(open) => {
            if (!open) setCommentTaskId(null);
          }}
          listId={list.id}
          task={commentTask}
          canEdit={canEdit}
          canModerate={isOwner}
        />
      )}
      {canEdit && (
        <ShareDialog open={shareOpen} onOpenChange={setShareOpen} list={list} profiles={profiles} />
      )}
      {canEdit && <EditListDialog open={editOpen} onOpenChange={setEditOpen} list={list} />}

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this list?</DialogTitle>
            <DialogDescription>
              This deletes &quot;{list.name}&quot; and all its tasks for everyone. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteList} disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete list
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ListsPage() {
  return (
    <Protected>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <ListView />
      </Suspense>
    </Protected>
  );
}

"use client";

import { useState } from "react";
import { CalendarDays, ListChecks, Pencil, Repeat, User as UserIcon } from "lucide-react";
import type { Task, TaskStatus, UserProfile } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TASK_STATUSES, cn, formatDueDate, isOverdue } from "@/lib/utils";

interface KanbanBoardProps {
  tasks: Task[];
  canEdit: boolean;
  profiles: Record<string, UserProfile>;
  onEdit: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
}

const COLUMN_STYLE: Record<TaskStatus, { dot: string; hint: string }> = {
  todo: { dot: "bg-sky-500", hint: "Tasks not started yet." },
  doing: { dot: "bg-amber-500", hint: "Tasks in progress." },
  done: { dot: "bg-emerald-500", hint: "Finished tasks." },
};

export function KanbanBoard({ tasks, canEdit, profiles, onEdit, onMove }: KanbanBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null);

  function statusOf(task: Task): TaskStatus {
    return task.status ?? (task.done ? "done" : "todo");
  }

  function handleDrop(status: TaskStatus) {
    setOverStatus(null);
    if (!draggingId) return;
    const task = tasks.find((t) => t.id === draggingId);
    setDraggingId(null);
    if (!task || statusOf(task) === status) return;
    onMove(task, status);
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {TASK_STATUSES.map((column) => {
        const columnTasks = tasks.filter((task) => statusOf(task) === column.value);
        const style = COLUMN_STYLE[column.value];
        const isOver = overStatus === column.value;
        return (
          <section
            key={column.value}
            aria-label={column.label}
            onDragOver={(e) => {
              if (!canEdit || !draggingId) return;
              e.preventDefault();
              setOverStatus(column.value);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setOverStatus((prev) => (prev === column.value ? null : prev));
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (canEdit) handleDrop(column.value);
            }}
            className={cn(
              "flex min-h-[180px] flex-col rounded-xl border bg-muted/30 p-3 transition-colors",
              isOver && "border-primary bg-primary/5"
            )}
          >
            <header className="mb-3 flex items-center justify-between px-1">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <span className={cn("h-2.5 w-2.5 rounded-full", style.dot)} />
                {column.label}
              </h2>
              <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground shadow-sm">
                {columnTasks.length}
              </span>
            </header>

            <div className="flex flex-1 flex-col gap-2.5">
              {columnTasks.length === 0 ? (
                <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  {canEdit ? `Drop a task here. ${style.hint}` : style.hint}
                </p>
              ) : (
                columnTasks.map((task) => {
                  const overdue = isOverdue(task.dueDate, task.done);
                  const assignee = task.assignedTo ? profiles[task.assignedTo] : null;
                  const assigneeName = task.assignedTo
                    ? assignee?.name || assignee?.email || "Member"
                    : null;
                  const doneSubtasks = task.subtasks.filter((s) => s.done).length;
                  return (
                    <article
                      key={task.id}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        setDraggingId(task.id);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", task.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setOverStatus(null);
                      }}
                      className={cn(
                        "space-y-2 rounded-lg border bg-card p-3 text-sm shadow-sm",
                        canEdit && "cursor-grab active:cursor-grabbing",
                        draggingId === task.id && "opacity-50",
                        column.value === "done" && "bg-muted/40"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => canEdit && onEdit(task)}
                          disabled={!canEdit}
                          className={cn(
                            "min-w-0 flex-1 break-words text-left text-sm font-medium",
                            column.value === "done" && "text-muted-foreground line-through",
                            canEdit && "hover:text-primary"
                          )}
                        >
                          {task.title}
                        </button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${task.title}`}
                            onClick={() => onEdit(task)}
                            className="-mr-1 -mt-1 h-7 w-7 shrink-0 text-muted-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      {task.notes && (
                        <p className="line-clamp-2 whitespace-pre-line text-xs text-muted-foreground">
                          {task.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={task.priority} className="capitalize">
                          {task.priority}
                        </Badge>
                        {task.dueDate && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "gap-1 font-normal",
                              overdue && "border-destructive/40 text-destructive"
                            )}
                          >
                            <CalendarDays className="h-3 w-3" />
                            {formatDueDate(task.dueDate)}
                          </Badge>
                        )}
                        {task.recurrence !== "none" && (
                          <Badge variant="outline" className="gap-1 font-normal">
                            <Repeat className="h-3 w-3" />
                          </Badge>
                        )}
                        {task.subtasks.length > 0 && (
                          <Badge variant="outline" className="gap-1 font-normal">
                            <ListChecks className="h-3 w-3" />
                            {doneSubtasks}/{task.subtasks.length}
                          </Badge>
                        )}
                        {assigneeName && (
                          <Badge variant="outline" className="gap-1 font-normal">
                            <UserIcon className="h-3 w-3" /> {assigneeName}
                          </Badge>
                        )}
                      </div>

                      {canEdit && (
                        <Select
                          value={statusOf(task)}
                          onValueChange={(value) => {
                            const next = value as TaskStatus;
                            if (next !== statusOf(task)) onMove(task, next);
                          }}
                        >
                          <SelectTrigger
                            className="h-8 text-xs"
                            aria-label={`Move ${task.title}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TASK_STATUSES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                Move to: {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

"use client";

import { CalendarDays, ListChecks, MapPin, MessageSquare, Pencil, Repeat, Trash2, User as UserIcon } from "lucide-react";
import type { Task, UserProfile } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn, formatDueDate, isOverdue, recurrenceLabel } from "@/lib/utils";

interface TaskItemProps {
  task: Task;
  canEdit: boolean;
  profiles: Record<string, UserProfile>;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onComments: (task: Task) => void;
}

export function TaskItem({ task, canEdit, profiles, onToggle, onEdit, onDelete, onComments }: TaskItemProps) {
  const overdue = isOverdue(task.dueDate, task.done);
  const doneSubtasks = task.subtasks.filter((s) => s.done).length;
  const assignee = task.assignedTo ? profiles[task.assignedTo] : null;
  const assigneeName = task.assignedTo
    ? assignee?.name || assignee?.email || "Member"
    : null;

  return (
    <li
      className={cn(
        "group flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-sm transition-colors sm:p-4",
        task.done && "bg-muted/40"
      )}
    >
      {canEdit ? (
        <Checkbox
          checked={task.done}
          onCheckedChange={() => onToggle(task)}
          className="mt-0.5"
          aria-label={task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[11px]",
            task.done ? "border-primary bg-primary text-primary-foreground" : ""
          )}
        >
          {task.done ? "✓" : ""}
        </span>
      )}

      <div className="min-w-0 flex-1 space-y-1.5">
        <button
          type="button"
          onClick={() => canEdit && onEdit(task)}
          disabled={!canEdit}
          className={cn(
            "block max-w-full break-words text-left text-sm font-medium sm:text-[15px]",
            task.done && "text-muted-foreground line-through",
            canEdit && "hover:text-primary"
          )}
        >
          {task.title}
        </button>

        {task.notes && (
          <p className="line-clamp-2 whitespace-pre-line text-xs text-muted-foreground sm:text-sm">
            {task.notes}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <Badge variant={task.priority} className="capitalize">
            {task.priority}
          </Badge>
          {task.dueDate && (
            <Badge
              variant="outline"
              className={cn("gap-1 font-normal", overdue && "border-destructive/40 text-destructive")}
            >
              <CalendarDays className="h-3 w-3" />
              {formatDueDate(task.dueDate)}
              {overdue && " · Overdue"}
            </Badge>
          )}
          {task.recurrence !== "none" && (
            <Badge variant="outline" className="gap-1 font-normal">
              <Repeat className="h-3 w-3" />
              {recurrenceLabel(task.recurrence)}
            </Badge>
          )}
          {task.subtasks.length > 0 && (
            <Badge variant="outline" className="gap-1 font-normal">
              <ListChecks className="h-3 w-3" />
              {doneSubtasks}/{task.subtasks.length}
            </Badge>
          )}
          {task.location && (
            <Badge variant="outline" className="gap-1 font-normal">
              <MapPin className="h-3 w-3" /> Map
            </Badge>
          )}
          {task.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="font-normal">
              #{tag}
            </Badge>
          ))}
          {assigneeName && (
            <Badge variant="outline" className="gap-1 font-normal">
              <UserIcon className="h-3 w-3" /> {assigneeName}
            </Badge>
          )}
        </div>

        {task.subtasks.length > 0 && (
          <ul className="mt-1 space-y-1 pl-0.5">
            {task.subtasks.map((subtask) => (
              <li key={subtask.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  aria-hidden
                  className={cn(
                    "flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border text-[9px]",
                    subtask.done && "border-primary bg-primary text-primary-foreground"
                  )}
                >
                  {subtask.done ? "✓" : ""}
                </span>
                <span className={cn(subtask.done && "line-through")}>{subtask.title}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Comments for ${task.title}`}
          title="Comments"
          onClick={() => onComments(task)}
          className="text-muted-foreground"
        >
          <MessageSquare className="h-3.5 w-3.5" />
        </Button>
        {canEdit && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${task.title}`}
              onClick={() => onEdit(task)}
              className="text-muted-foreground"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${task.title}`}
              onClick={() => onDelete(task)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

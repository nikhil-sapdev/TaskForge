"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import type { Task } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn, dateValue, formatDueDate, todayValue } from "@/lib/utils";

interface CalendarViewProps {
  tasks: Task[];
  canEdit: boolean;
  onEdit: (task: Task) => void;
  onCreate: (date: string) => void;
}

const PRIORITY_DOT: Record<Task["priority"], string> = {
  high: "bg-rose-500",
  medium: "bg-amber-500",
  low: "bg-sky-500",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarView({ tasks, canEdit, onEdit, onCreate }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const today = todayValue();

  const byDate = useMemo(() => {
    const map: Record<string, Task[]> = {};
    tasks.forEach((task) => {
      if (!task.dueDate) return;
      (map[task.dueDate] ??= []).push(task);
    });
    return map;
  }, [tasks]);

  const undatedCount = useMemo(() => tasks.filter((t) => !t.dueDate).length, [tasks]);

  const cells = useMemo(() => {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const gridStart = new Date(start);
    gridStart.setDate(1 - start.getDay());
    const total = Math.ceil((start.getDay() + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursor]);

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  function moveMonth(delta: number) {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  function goToday() {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <CalendarDays className="h-4 w-4 text-primary" />
          {monthLabel}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToday}>
            Today
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2">
              <span className="hidden sm:inline">{day}</span>
              <span className="sm:hidden">{day[0]}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((date) => {
            const key = dateValue(date);
            const inMonth = date.getMonth() === cursor.getMonth();
            const isToday = key === today;
            const dayTasks = byDate[key] ?? [];
            const shown = dayTasks.slice(0, 3);
            return (
              <div
                key={key}
                className={cn(
                  "group relative min-h-[84px] border-b border-r p-1 last:border-r-0 sm:min-h-[112px] sm:p-1.5 [&:nth-child(7n)]:border-r-0",
                  !inMonth && "bg-muted/30"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => canEdit && onCreate(key)}
                    disabled={!canEdit}
                    aria-label={`Add task on ${formatDueDate(key)}`}
                    className={cn(
                      "flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-medium transition-colors",
                      isToday && "bg-primary text-primary-foreground",
                      !isToday && inMonth && "hover:bg-muted",
                      !inMonth && "text-muted-foreground",
                      canEdit && "cursor-pointer"
                    )}
                  >
                    {date.getDate()}
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onCreate(key)}
                      aria-label={`Add task on ${formatDueDate(key)}`}
                      className="hidden h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground group-hover:flex focus-visible:flex"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <ul className="mt-1 space-y-1">
                  {shown.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => canEdit && onEdit(task)}
                        disabled={!canEdit}
                        title={task.title}
                        className={cn(
                          "flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] leading-tight transition-colors sm:text-xs",
                          task.done
                            ? "bg-muted text-muted-foreground line-through"
                            : "bg-primary/10 text-foreground hover:bg-primary/20"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            task.done ? "bg-muted-foreground/50" : PRIORITY_DOT[task.priority]
                          )}
                        />
                        <span className="truncate">{task.title}</span>
                        {task.recurrence !== "none" && (
                          <Repeat className="ml-auto h-2.5 w-2.5 shrink-0 opacity-70" />
                        )}
                      </button>
                    </li>
                  ))}
                  {dayTasks.length > shown.length && (
                    <li className="px-1 text-[10px] font-medium text-muted-foreground">
                      +{dayTasks.length - shown.length} more
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {canEdit
          ? "Tap a day number or + to add a task on that day. Tap a task to edit it."
          : "You can view tasks in the calendar. Editors can add tasks."}
        {undatedCount > 0 && ` ${undatedCount} ${undatedCount === 1 ? "task has" : "tasks have"} no due date and do not show here.`}
      </p>
    </div>
  );
}

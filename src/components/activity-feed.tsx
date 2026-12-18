"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  History,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { subscribeActivities } from "@/lib/data";
import { formatLogTime } from "@/lib/utils";
import type { Activity, ActivityType } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const ACTIVITY_ICONS: Record<ActivityType, LucideIcon> = {
  list_created: Plus,
  list_updated: Pencil,
  member_added: UserPlus,
  member_role_changed: UserPlus,
  member_removed: UserMinus,
  task_created: Plus,
  task_updated: Pencil,
  task_moved: CheckCircle2,
  task_completed: CheckCircle2,
  task_reopened: RotateCcw,
  task_deleted: Trash2,
  task_commented: MessageSquare,
};

function iconTone(type: ActivityType): string {
  if (type === "task_completed") return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  if (type === "task_deleted" || type === "member_removed") {
    return "bg-destructive/10 text-destructive";
  }
  if (type === "task_commented") return "bg-primary/10 text-primary";
  if (type === "member_added" || type === "member_role_changed") {
    return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
  }
  return "bg-muted text-muted-foreground";
}

export function ActivityFeed({ listId }: { listId: string }) {
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setActivities(null);
    setError("");
    const unsub = subscribeActivities(
      listId,
      (data) => setActivities(data),
      (err) => {
        console.error(err);
        setError("Could not load activity. Check your connection and try again.");
        setActivities([]);
      }
    );
    return unsub;
  }, [listId]);

  if (activities === null) {
    return (
      <div className="space-y-2.5">
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <History className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <h2 className="font-semibold">No activity yet</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              {error || "Changes to tasks, sharing and comments will appear here."}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Recent changes from everyone who can edit this list. Newest first.
      </p>
      <ol className="space-y-2.5">
        {activities.map((activity) => {
          const Icon = ACTIVITY_ICONS[activity.type] ?? History;
          const when = formatLogTime(activity.createdAt);
          const actor = activity.actorName || "Someone";
          return (
            <li key={activity.id} className="flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconTone(activity.type)}`}
                aria-hidden
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words text-sm leading-snug">
                  <span className="font-semibold">{actor}</span>{" "}
                  <span className="text-muted-foreground">{activity.detail}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={when.iso || undefined}>{when.label}</time>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

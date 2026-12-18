"use client";

import { useEffect, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { Loader2, LocateFixed, MapPin, Plus, Repeat, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { createTask, updateTask } from "@/lib/data";
import { PRIORITIES, RECURRENCES, getActor, type Priority } from "@/lib/utils";
import type { Recurrence, Subtask, Task, TaskLocation, TodoList, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const MapPicker = dynamic(() => import("@/components/map-picker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[220px] w-full items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
      Loading map...
    </div>
  ),
});

interface TaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: TodoList;
  task: Task | null;
  profiles: Record<string, UserProfile>;
  /** Prefilled due date when a new task is started from the calendar. */
  defaultDueDate?: string | null;
}

function newSubtaskId() {
  return Math.random().toString(36).slice(2, 10);
}

export function TaskDialog({ open, onOpenChange, list, task, profiles, defaultDueDate }: TaskDialogProps) {
  const { user, profile } = useAuth();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [recurrence, setRecurrence] = useState<Recurrence>("none");
  const [tags, setTags] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [assignedTo, setAssignedTo] = useState("none");
  const [location, setLocation] = useState<TaskLocation | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setNotes(task?.notes ?? "");
    setDueDate(task?.dueDate ?? defaultDueDate ?? "");
    setPriority(task?.priority ?? "medium");
    setRecurrence(task?.recurrence ?? "none");
    setTags(task?.tags?.join(", ") ?? "");
    setSubtasks(task?.subtasks ? task.subtasks.map((s) => ({ ...s })) : []);
    setNewSubtask("");
    setAssignedTo(task?.assignedTo ?? "none");
    setLocation(task?.location ?? null);
    setShowMap(false);
    setLocationError("");
    setError("");
  }, [open, task, defaultDueDate]);

  const memberIds = Object.keys(list.members);

  function addSubtask() {
    const value = newSubtask.trim();
    if (!value) return;
    setSubtasks((prev) => [...prev, { id: newSubtaskId(), title: value, done: false }]);
    setNewSubtask("");
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setLocationError("Location is not available in this browser.");
      return;
    }
    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setShowMap(true);
        setLocating(false);
      },
      (err) => {
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Allow location access or pick a point on the map."
            : "Could not get your location. Pick a point on the map instead."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    if (!title.trim()) {
      setError("Enter a task title.");
      return;
    }
    if (recurrence !== "none" && !dueDate) {
      setError("Set a due date for a repeating task.");
      return;
    }
    setError("");
    setSaving(true);
    const input = {
      title: title.trim(),
      notes: notes.trim(),
      dueDate: dueDate || null,
      priority,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
      subtasks: subtasks
        .map((s) => ({ ...s, title: s.title.trim() }))
        .filter((s) => s.title.length > 0),
      location,
      assignedTo: assignedTo === "none" ? null : assignedTo,
      recurrence,
      status: task?.status ?? "todo",
    };
    try {
      const actor = getActor(user, profile);
      if (task) {
        await updateTask(list.id, actor, task, input, {
          type: "task_updated",
          detail: `updated task “${input.title}”`,
        });
      } else {
        await createTask(list.id, actor, input);
      }
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setError("Could not save the task. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            {task ? "Update the details for this task." : "Add a task to this list."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              maxLength={140}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-notes">Notes</Label>
            <Textarea
              id="task-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Details, links, steps..."
              rows={3}
              maxLength={2000}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-1.5">
              <Repeat className="h-3.5 w-3.5" /> Repeat
            </Label>
            <Select value={recurrence} onValueChange={(v) => setRecurrence(v as Recurrence)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECURRENCES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {recurrence !== "none" && (
              <p className="text-xs text-muted-foreground">
                When you mark this task done, the next one is added with the next due date.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="task-tags">Tags</Label>
              <Input
                id="task-tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="work, urgent (comma separated)"
              />
            </div>
            <div className="space-y-2">
              <Label>Assigned to</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {memberIds.map((memberId) => (
                    <SelectItem key={memberId} value={memberId}>
                      {profiles[memberId]?.name || profiles[memberId]?.email || "Member"}
                      {memberId === user?.uid ? " (you)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Subtasks */}
          <div className="space-y-2">
            <Label>Subtasks</Label>
            {subtasks.length > 0 && (
              <ul className="space-y-1.5">
                {subtasks.map((subtask, index) => (
                  <li key={subtask.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={subtask.done}
                      onChange={(e) =>
                        setSubtasks((prev) =>
                          prev.map((s, i) => (i === index ? { ...s, done: e.target.checked } : s))
                        )
                      }
                      className="h-4 w-4 accent-[hsl(var(--primary))]"
                      aria-label={`Mark subtask ${subtask.title} as done`}
                    />
                    <span
                      className={
                        subtask.done ? "flex-1 truncate text-sm line-through text-muted-foreground" : "flex-1 truncate text-sm"
                      }
                    >
                      {subtask.title}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove subtask"
                      onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== index))}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <Input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder="Add a subtask"
                maxLength={140}
              />
              <Button type="button" variant="outline" onClick={addSubtask} aria-label="Add subtask">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Location (optional)</Label>
              {location && (
                <button
                  type="button"
                  onClick={() => setLocation(null)}
                  className="text-xs text-muted-foreground underline-offset-2 hover:text-destructive hover:underline"
                >
                  Remove location
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowMap((v) => !v)}
              >
                <MapPin className="h-3.5 w-3.5" /> {showMap ? "Hide map" : "Pick on map"}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={useMyLocation} disabled={locating}>
                {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
                Use my location
              </Button>
            </div>
            {location && (
              <p className="text-xs text-muted-foreground">
                Pin set at {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
              </p>
            )}
            {locationError && <p className="text-xs text-destructive">{locationError}</p>}
            {showMap && (
              <div className="space-y-1">
                <MapPicker value={location} onChange={setLocation} />
                <p className="text-xs text-muted-foreground">Tap the map to place the pin.</p>
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {task ? "Save changes" : "Add task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}


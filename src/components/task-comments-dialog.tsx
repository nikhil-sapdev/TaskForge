"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, MessageSquare, Send, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { addComment, deleteComment, subscribeComments } from "@/lib/data";
import { formatLogTime, getActor, initials } from "@/lib/utils";
import type { Task, TaskComment } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

interface TaskCommentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listId: string;
  task: Pick<Task, "id" | "title">;
  canEdit: boolean;
  /** The list owner can remove any comment. Other editors can remove their own. */
  canModerate: boolean;
}

export function TaskCommentsDialog({
  open,
  onOpenChange,
  listId,
  task,
  canEdit,
  canModerate,
}: TaskCommentsDialogProps) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<TaskComment[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setComments(null);
    setLoadError("");
    setFormError("");
    setDraft("");
    const unsub = subscribeComments(
      listId,
      task.id,
      (data) => setComments(data),
      (err) => {
        console.error(err);
        setLoadError("Could not load comments. Check your connection and try again.");
        setComments([]);
      }
    );
    return unsub;
  }, [open, listId, task.id]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user || !canEdit) return;
    if (!draft.trim()) {
      setFormError("Write a comment first.");
      return;
    }
    setFormError("");
    setPosting(true);
    try {
      await addComment(listId, getActor(user, profile), task, draft);
      setDraft("");
    } catch (err) {
      console.error(err);
      setFormError("Could not post the comment. Check your connection and try again.");
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(comment: TaskComment) {
    if (!window.confirm("Delete this comment? This cannot be undone.")) return;
    setFormError("");
    setDeletingId(comment.id);
    try {
      await deleteComment(listId, task.id, comment.id);
    } catch (err) {
      console.error(err);
      setFormError("Could not delete the comment. Check your connection and try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-6">
            <MessageSquare className="h-5 w-5 shrink-0 text-primary" />
            <span className="break-words">Comments</span>
          </DialogTitle>
          <DialogDescription className="break-words">
            On task “{task.title}”. Everyone with access to this list can read the comments.
          </DialogDescription>
        </DialogHeader>

        {loadError && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {loadError}
          </p>
        )}

        {comments === null ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        ) : comments.length === 0 && !loadError ? (
          <div className="rounded-lg border border-dashed px-4 py-8 text-center">
            <p className="text-sm font-medium">No comments yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {canEdit
                ? "Add a note, a question or an update for the people on this list."
                : "Editors can add comments to this task."}
            </p>
          </div>
        ) : (
          <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {comments.map((comment) => {
              const when = formatLogTime(comment.createdAt);
              const mine = comment.authorId === user?.uid;
              const canDelete = mine || canModerate;
              return (
                <li key={comment.id} className="flex items-start gap-2.5 rounded-lg border bg-card p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                    {initials(comment.authorName, "U")}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold">
                        {comment.authorName || "Someone"}
                        {mine && <span className="font-normal text-muted-foreground"> (you)</span>}
                      </span>
                      <time
                        dateTime={when.iso || undefined}
                        className="text-[11px] text-muted-foreground"
                      >
                        {when.label}
                      </time>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {comment.text}
                    </p>
                  </div>
                  {canDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete comment"
                      disabled={deletingId === comment.id}
                      onClick={() => handleDelete(comment)}
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      {deletingId === comment.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {formError && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        )}

        {canEdit ? (
          <form onSubmit={handleSubmit} className="space-y-2">
            <label htmlFor="task-comment" className="text-sm font-medium">
              Add a comment
            </label>
            <Textarea
              id="task-comment"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write an update or ask a question..."
              rows={3}
              maxLength={1000}
              disabled={posting}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">{draft.length}/1000</span>
              <Button type="submit" size="sm" disabled={posting || !draft.trim()}>
                {posting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Post comment
              </Button>
            </div>
          </form>
        ) : (
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            You have view-only access. Only the list owner and editors can add comments.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

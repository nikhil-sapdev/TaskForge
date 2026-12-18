"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, Loader2, Send, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { removeListMember, shareListByEmail, updateMemberRole } from "@/lib/data";
import { getActor, initials } from "@/lib/utils";
import type { Role, TodoList, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: TodoList;
  profiles: Record<string, UserProfile>;
}

export function ShareDialog({ open, onOpenChange, list, profiles }: ShareDialogProps) {
  const { user, profile } = useAuth();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyMember, setBusyMember] = useState<string | null>(null);

  const isOwner = list.ownerId === user?.uid;
  const memberIds = Object.keys(list.members);

  useEffect(() => {
    if (open) {
      setError("");
      setNotice("");
      setEmail("");
      setRole("viewer");
    }
  }, [open]);

  async function handleInvite(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    if (!email.trim()) {
      setError("Enter the email address of the person you want to invite.");
      return;
    }
    setError("");
    setNotice("");
    setInviting(true);
    try {
      const result = await shareListByEmail(list, getActor(user, profile), email, role);
      setNotice(`${result.name} now has ${role === "editor" ? "edit" : "view"} access.`);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share the list.");
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId: string, nextRole: Role) {
    if (!user) return;
    setBusyMember(memberId);
    setError("");
    setNotice("");
    try {
      const memberName = profiles[memberId]?.name || profiles[memberId]?.email || "Member";
      await updateMemberRole(list, getActor(user, profile), memberId, memberName, nextRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the role.");
    } finally {
      setBusyMember(null);
    }
  }

  async function handleRemove(memberId: string, name: string) {
    if (!user) return;
    if (!window.confirm(`Remove ${name} from this list?`)) return;
    setBusyMember(memberId);
    setError("");
    setNotice("");
    try {
      await removeListMember(list, getActor(user, profile), memberId, name);
      setNotice(`${name} no longer has access.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the member.");
    } finally {
      setBusyMember(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Share this list</DialogTitle>
          <DialogDescription>
            Invite people by email. Viewers can read the list. Editors can change lists and tasks.
            Changes appear for everyone at once.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleInvite} className="space-y-3 rounded-lg border p-3">
          <Label htmlFor="share-email" className="text-sm font-semibold">
            <UserPlus className="mr-1 inline h-4 w-4" /> Invite a TaskForge user
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="share-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              className="sm:flex-1"
            />
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger className="sm:w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="viewer">Viewer</SelectItem>
                <SelectItem value="editor">Editor</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" disabled={inviting}>
              {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Invite
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            The person must already have a TaskForge account with this email. Access starts right
            away.
          </p>
        </form>

        {error && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4" /> {notice}
          </p>
        )}

        <div className="space-y-2">
          <Label>People with access ({memberIds.length})</Label>
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {memberIds.map((memberId) => {
              const member = profiles[memberId];
              const name =
                member?.name || member?.email || (memberId === user?.uid ? "You" : "Member");
              const isListOwner = memberId === list.ownerId;
              const memberRole = list.members[memberId];
              return (
                <li key={memberId} className="flex items-center gap-3 rounded-lg border p-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                    {initials(name, "U")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {name}
                      {memberId === user?.uid && " (you)"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{member?.email}</p>
                  </div>
                  {isListOwner ? (
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">Owner</span>
                  ) : isOwner ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Select
                        value={memberRole}
                        onValueChange={(v) => handleRoleChange(memberId, v as Role)}
                        disabled={busyMember === memberId}
                      >
                        <SelectTrigger className="h-8 w-24 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="viewer">Viewer</SelectItem>
                          <SelectItem value="editor">Editor</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${name}`}
                        disabled={busyMember === memberId}
                        onClick={() => handleRemove(memberId, name)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        {busyMember === memberId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  ) : (
                    <span className="shrink-0 text-xs capitalize text-muted-foreground">
                      {memberRole === "editor" ? "Editor" : "Viewer"}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { updateListDetails } from "@/lib/data";
import { ACCENT_COLORS, cn, getActor } from "@/lib/utils";
import type { TodoList } from "@/lib/types";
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

export function EditListDialog({
  open,
  onOpenChange,
  list,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: TodoList;
}) {
  const { user, profile } = useAuth();
  const [name, setName] = useState(list.name);
  const [accentColor, setAccentColor] = useState(list.accentColor);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(list.name);
      setAccentColor(list.accentColor);
      setError("");
    }
  }, [open, list.name, list.accentColor]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter a name for the list.");
      return;
    }
    if (!user) return;
    setSaving(true);
    setError("");
    try {
      await updateListDetails(list, getActor(user, profile), { name, accentColor });
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      setError("Could not save the list. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit list</DialogTitle>
          <DialogDescription>Change the list name or color. Everyone who has access sees it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-list-name">Name</Label>
            <Input
              id="edit-list-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
            />
          </div>
          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {ACCENT_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  aria-label={color.label}
                  aria-pressed={accentColor === color.value}
                  onClick={() => setAccentColor(color.value)}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform",
                    accentColor === color.value ? "scale-110 border-foreground" : "border-transparent"
                  )}
                  style={{ backgroundColor: `hsl(${color.hsl})` }}
                />
              ))}
            </div>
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
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

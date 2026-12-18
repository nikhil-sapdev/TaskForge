"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderPlus, ListTodo, Plus, Users } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Protected } from "@/components/protected";
import { AppHeader } from "@/components/app-header";
import { CreateListDialog } from "@/components/create-list-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { subscribeListRefs } from "@/lib/data";
import { ACCENT_COLORS, cn } from "@/lib/utils";
import type { ListRef } from "@/lib/types";

function accentHsl(value: string): string {
  return ACCENT_COLORS.find((c) => c.value === value)?.hsl ?? "262 83% 58%";
}

function ListCard({ listRef, currentUid }: { listRef: ListRef; currentUid: string }) {
  const isOwner = listRef.ownerId === currentUid;
  return (
    <Link href={`/lists?id=${listRef.listId}`} className="group block">
      <Card className="h-full overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
        <div className="h-1.5 w-full" style={{ backgroundColor: `hsl(${accentHsl(listRef.accentColor)})` }} />
        <CardContent className="flex h-full flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: `hsl(${accentHsl(listRef.accentColor)})` }}
              >
                <ListTodo className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{listRef.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {isOwner ? "Owned by you" : "Shared with you"}
                </p>
              </div>
            </div>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-auto flex items-center gap-2">
            {listRef.role === "editor" ? (
              <Badge variant="secondary">{isOwner ? "Owner" : "Can edit"}</Badge>
            ) : (
              <Badge variant="outline" className="gap-1">
                <Users className="h-3 w-3" /> View only
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function HomeContent() {
  const { user } = useAuth();
  const [refs, setRefs] = useState<ListRef[] | null>(null);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    setError("");
    const unsub = subscribeListRefs(
      user.uid,
      (data) => setRefs(data),
      (err) => {
        console.error(err);
        setError("Could not load your lists. Check your connection and Firestore rules.");
        setRefs([]);
      }
    );
    return unsub;
  }, [user]);

  const owned = refs?.filter((r) => r.ownerId === user?.uid) ?? [];
  const shared = refs?.filter((r) => r.ownerId !== user?.uid) ?? [];
  const loading = refs === null;

  return (
    <div className="min-h-dvh bg-muted/30">
      <AppHeader />
      <main className="container py-6 sm:py-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your lists</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Keep tasks in lists. Share a list to plan together in real time.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="sm:w-auto">
            <Plus className="h-4 w-4" /> New list
          </Button>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : refs && refs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                <FolderPlus className="h-7 w-7" />
              </span>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold">No lists yet</h2>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Create your first list. Add tasks, set due dates and priorities, or share it with a
                  friend.
                </p>
              </div>
              <Button onClick={() => setCreateOpen(true)} className="mt-2">
                <Plus className="h-4 w-4" /> Create your first list
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {owned.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  My lists
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {owned.map((listRef) => (
                    <ListCard key={listRef.listId} listRef={listRef} currentUid={user!.uid} />
                  ))}
                </div>
              </section>
            )}
            {shared.length > 0 && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> Shared with me
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {shared.map((listRef) => (
                    <ListCard key={listRef.listId} listRef={listRef} currentUid={user!.uid} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
      <CreateListDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

export default function HomePage() {
  return (
    <Protected>
      <HomeContent />
    </Protected>
  );
}

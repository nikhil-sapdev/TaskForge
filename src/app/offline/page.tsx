import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
      <Logo />
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <WifiOff className="h-6 w-6 text-muted-foreground" />
      </span>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">You are offline</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          This page is not saved yet. Pages you opened before are still available. Reconnect to load
          new data. Changes you make are saved and sync later.
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href="/">Try again</Link>
      </Button>
    </main>
  );
}

import { CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <CheckSquare className="h-4.5 w-4.5 h-[18px] w-[18px]" strokeWidth={2.5} />
      </span>
      <span className="text-lg">TaskForge</span>
    </span>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Monitor, Moon, Palette, Sun, User as UserIcon } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { InstallButton } from "@/components/install-button";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ACCENT_COLORS, initials } from "@/lib/utils";

export function AppHeader() {
  const { user, profile, signOutUser } = useAuth();
  const { mode, accent, setMode, setAccent } = useTheme();
  const router = useRouter();

  async function handleSignOut() {
    await signOutUser();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="container flex h-14 items-center justify-between gap-2">
        <Link href="/" aria-label="TaskForge home" className="shrink-0">
          <Logo />
        </Link>

        <div className="flex items-center gap-1">
          <InstallButton />

          {/* Accent color picker */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Accent color">
                <Palette className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Accent color</DropdownMenuLabel>
              {ACCENT_COLORS.map((color) => (
                <DropdownMenuItem
                  key={color.value}
                  onSelect={() => setAccent(color.value)}
                  className="justify-between"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded-full border"
                      style={{ backgroundColor: `hsl(${color.hsl})` }}
                    />
                    {color.label}
                  </span>
                  {accent === color.value && <span className="text-xs text-muted-foreground">On</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Theme mode */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Theme">
                {mode === "dark" ? (
                  <Moon className="h-4 w-4" />
                ) : mode === "light" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Monitor className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Theme</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setMode("light")}>
                <Sun className="h-4 w-4" /> Light {mode === "light" && <span className="ml-auto text-xs text-muted-foreground">On</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setMode("dark")}>
                <Moon className="h-4 w-4" /> Dark {mode === "dark" && <span className="ml-auto text-xs text-muted-foreground">On</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setMode("system")}>
                <Monitor className="h-4 w-4" /> System {mode === "system" && <span className="ml-auto text-xs text-muted-foreground">On</span>}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User menu */}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Account" className="rounded-full">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                    {initials(profile?.name || user.email, "U")}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <UserIcon className="h-3.5 w-3.5" />
                    <span className="truncate">{profile?.name || "User"}</span>
                  </div>
                  <div className="truncate font-normal">{profile?.email || user.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleSignOut} className="text-destructive focus:text-destructive">
                  <LogOut className="h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}

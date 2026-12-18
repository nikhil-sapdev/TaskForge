import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Actor, Recurrence } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDueDate(value: string | null | undefined): string {
  if (!value) return "";
  // dueDate is stored as "YYYY-MM-DD" (date only).
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function isOverdue(dueDate: string | null | undefined, done: boolean): boolean {
  if (!dueDate || done) return false;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dueDate.split("-").map(Number);
  const due = new Date(y, m - 1, d);
  return due.getTime() < start.getTime();
}

export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export function initials(name: string | null | undefined, fallback = "?"): string {
  const value = (name || "").trim();
  if (!value) return fallback;
  const parts = value.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const ACCENT_COLORS = [
  { value: "violet", label: "Violet", hsl: "262 83% 58%" },
  { value: "blue", label: "Blue", hsl: "221 83% 53%" },
  { value: "emerald", label: "Emerald", hsl: "160 84% 32%" },
  { value: "rose", label: "Rose", hsl: "346 77% 50%" },
  { value: "orange", label: "Orange", hsl: "24 95% 48%" },
  { value: "teal", label: "Teal", hsl: "175 77% 32%" },
] as const;

export type AccentColor = (typeof ACCENT_COLORS)[number]["value"];

export const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
] as const;

export type Priority = (typeof PRIORITIES)[number]["value"];

export const RECURRENCES = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "monthly", label: "Every month" },
] as const;

export const TASK_STATUSES = [
  { value: "todo", label: "To do" },
  { value: "doing", label: "In progress" },
  { value: "done", label: "Done" },
] as const;

/** Format a Date as YYYY-MM-DD in the local time zone. */
export function dateValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayValue(): string {
  return dateValue(new Date());
}

export function parseDateValue(value: string): Date | null {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function addMonths(date: Date, months: number): Date {
  const y = date.getFullYear();
  const m = date.getMonth() + months;
  const lastDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(date.getDate(), lastDay));
}

function stepDate(date: Date, recurrence: Exclude<Recurrence, "none">): Date {
  if (recurrence === "daily") {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  }
  if (recurrence === "weekly") {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7);
  }
  return addMonths(date, 1);
}

/** Next due date for a repeating task. Skips past dates so the new task is not overdue. */
export function nextDueDate(dueDate: string, recurrence: Exclude<Recurrence, "none">): string {
  const base = parseDateValue(dueDate);
  if (!base) return dueDate;
  const today = parseDateValue(todayValue())!;
  let next = stepDate(base, recurrence);
  let guard = 0;
  while (next.getTime() <= today.getTime() && guard < 5000) {
    next = stepDate(next, recurrence);
    guard += 1;
  }
  return dateValue(next);
}

export function recurrenceLabel(value: Recurrence): string {
  if (value === "daily") return "Daily";
  if (value === "weekly") return "Weekly";
  if (value === "monthly") return "Monthly";
  return "";
}

/** Short local date label for activity and comments, with an ISO value for <time>. */
export function formatLogTime(value: { toDate(): Date } | null | undefined): {
  label: string;
  iso: string;
} {
  if (!value) return { label: "Just now", iso: "" };
  const date = value.toDate();
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86400000);
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  let day: string;
  if (dayDiff === 0) day = "Today";
  else if (dayDiff === 1) day = "Yesterday";
  else {
    day = date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
    });
  }
  return { label: `${day}, ${time}`, iso: date.toISOString() };
}

/** Build the actor record used by the activity log from the auth user and profile. */
export function getActor(
  user: { uid: string; displayName?: string | null; email?: string | null },
  profile?: { name?: string | null } | null
): Actor {
  const name =
    profile?.name?.trim() ||
    user.displayName?.trim() ||
    user.email?.split("@")[0]?.trim() ||
    "Someone";
  return { uid: user.uid, name: name.slice(0, 100) };
}

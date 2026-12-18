import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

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

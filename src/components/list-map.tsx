"use client";

import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Loader2, MapPin } from "lucide-react";
import type { Task, UserProfile } from "@/lib/types";
import { distanceKm, formatDistance, formatDueDate, isOverdue } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function pinIcon() {
  return L.divIcon({
    className: "",
    html: '<div class="tf-pin"><span>✓</span></div>',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function userIcon() {
  return L.divIcon({
    className: "",
    html: '<div style="width:18px;height:18px;border-radius:9999px;background:hsl(var(--ring));border:3px solid white;box-shadow:0 0 0 3px hsl(var(--ring) / 0.3);"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function FitPoints({ pointsKey, points }: { pointsKey: string; points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey, map]);
  return null;
}

function FlyTo({ target }: { target: [number, number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target[0], target[1]], target[2], { duration: 0.8 });
  }, [target, map]);
  return null;
}

export function ListMap({ tasks, profiles }: { tasks: Task[]; profiles: Record<string, UserProfile> }) {
  const icon = useMemo(() => pinIcon(), []);
  const meIcon = useMemo(() => userIcon(), []);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState("");
  const [locating, setLocating] = useState(false);
  const [focus, setFocus] = useState<[number, number, number] | null>(null);

  const located = useMemo(() => tasks.filter((t) => t.location), [tasks]);
  const points = useMemo(
    () => located.map((t) => [t.location!.lat, t.location!.lng] as [number, number]),
    [located]
  );
  const pointsKey = points.map((p) => p.join(",")).join("|");

  const nearby = useMemo(() => {
    if (!userPos) return [];
    return located
      .map((task) => ({ task, km: distanceKm(userPos, task.location!) }))
      .sort((a, b) => a.km - b.km);
  }, [located, userPos]);

  function findNearMe() {
    if (!("geolocation" in navigator)) {
      setGeoError("Location is not available in this browser.");
      return;
    }
    setLocating(true);
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(next);
        setFocus([next.lat, next.lng, 12]);
        setLocating(false);
      },
      (err) => {
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Allow location access in your browser to use this."
            : "Could not get your location. Try again."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  if (located.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MapPin className="h-6 w-6" />
        </span>
        <div className="space-y-1">
          <h3 className="font-semibold">No tasks on the map yet</h3>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            Edit a task and pick a location on the map, or use your current location. Tasks with a
            location appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {located.length} {located.length === 1 ? "task has" : "tasks have"} a location. Tap a pin to
          see the task.
        </p>
        <Button variant="outline" size="sm" onClick={findNearMe} disabled={locating} className="shrink-0">
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          Tasks near me
        </Button>
      </div>

      {geoError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {geoError}
        </p>
      )}

      <div className="h-[55vh] min-h-[320px] w-full overflow-hidden rounded-xl border shadow-sm">
        <MapContainer
          center={points[0]}
          zoom={points.length === 1 ? 13 : 4}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitPoints pointsKey={pointsKey} points={points} />
          <FlyTo target={focus} />
          {userPos && <Marker position={[userPos.lat, userPos.lng]} icon={meIcon}><Popup>You are here</Popup></Marker>}
          {located.map((task) => (
            <Marker
              key={task.id}
              position={[task.location!.lat, task.location!.lng]}
              icon={icon}
              eventHandlers={{ click: () => setFocus(null) }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1.5">
                  <p className={task.done ? "font-semibold line-through opacity-70" : "font-semibold"}>
                    {task.title}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={task.priority} className="capitalize">
                      {task.priority}
                    </Badge>
                    {task.dueDate && (
                      <Badge
                        variant="outline"
                        className={isOverdue(task.dueDate, task.done) ? "border-destructive/40 text-destructive" : ""}
                      >
                        {formatDueDate(task.dueDate)}
                      </Badge>
                    )}
                  </div>
                  {task.assignedTo && (
                    <p className="text-xs opacity-80">
                      Assigned to: {profiles[task.assignedTo]?.name || profiles[task.assignedTo]?.email || "Member"}
                    </p>
                  )}
                  {task.notes && <p className="text-xs opacity-80">{task.notes}</p>}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {userPos && nearby.length > 0 && (
        <div className="space-y-2 rounded-xl border bg-card p-4 shadow-sm">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <LocateFixed className="h-4 w-4 text-primary" /> Sorted by distance from you
          </h3>
          <ul className="divide-y">
            {nearby.slice(0, 8).map(({ task, km }) => (
              <li key={task.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <button
                  type="button"
                  className="min-w-0 truncate text-left hover:text-primary"
                  onClick={() => setFocus([task.location!.lat, task.location!.lng, 15])}
                >
                  {task.done ? <s className="text-muted-foreground">{task.title}</s> : task.title}
                </button>
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  {formatDistance(km)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

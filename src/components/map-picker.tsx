"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { TaskLocation } from "@/lib/types";

function pinIcon() {
  return L.divIcon({
    className: "",
    html: '<div class="tf-pin"><span>✓</span></div>',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function ClickHandler({ onChange }: { onChange: (loc: TaskLocation) => void }) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

function Recenter({ value }: { value: TaskLocation | null | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 13));
  }, [value?.lat, value?.lng, map]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function MapPicker({
  value,
  onChange,
}: {
  value: TaskLocation | null;
  onChange: (loc: TaskLocation | null) => void;
}) {
  const icon = useMemo(() => pinIcon(), []);
  const center: [number, number] = value ? [value.lat, value.lng] : [20, 0];
  const zoom = value ? 13 : 2;

  return (
    <div className="h-[220px] w-full overflow-hidden rounded-md border">
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onChange={onChange} />
        <Recenter value={value} />
        {value && <Marker position={[value.lat, value.lng]} icon={icon} />}
      </MapContainer>
    </div>
  );
}

import { MapContainer, TileLayer, Polyline, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Congestion, CorridorResponse } from "../api";

const icon = new L.DivIcon({
  className: "map-pin",
  html: '<span class="map-pin__dot"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function congestionColor(level: Congestion | undefined): string {
  if (level === "intenso") return "#b42318";
  if (level === "moderado") return "#c47e00";
  return "#2f6f4e";
}

export function CorridorMap({ data }: { data: CorridorResponse }) {
  const { pampulha, centro } = data.points;
  const worst =
    data.legs
      .map((l) => l.drive?.congestion)
      .filter(Boolean)
      .sort((a, b) => {
        const rank = { livre: 0, moderado: 1, intenso: 2 } as const;
        return rank[b as Congestion] - rank[a as Congestion];
      })[0] ?? "livre";

  const positions: [number, number][] = [
    [pampulha.lat, pampulha.lng],
    [-19.89, -43.955],
    [centro.lat, centro.lng],
  ];

  const center: [number, number] = [
    (pampulha.lat + centro.lat) / 2,
    (pampulha.lng + centro.lng) / 2,
  ];

  return (
    <div className="map-shell">
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom={false}
        className="map-canvas"
        attributionControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap &copy; CARTO'
        />
        <Polyline
          positions={positions}
          pathOptions={{
            color: congestionColor(worst as Congestion),
            weight: 5,
            opacity: 0.9,
          }}
        />
        <Marker position={[pampulha.lat, pampulha.lng]} icon={icon}>
          <Popup>{pampulha.label}</Popup>
        </Marker>
        <Marker position={[centro.lat, centro.lng]} icon={icon}>
          <Popup>{centro.label}</Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

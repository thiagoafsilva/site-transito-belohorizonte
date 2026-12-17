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

/** Decode Google encoded polyline → [lat, lng][] */
function decodePolyline(encoded: string): [number, number][] {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates: [number, number][] = [];

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    coordinates.push([lat / 1e5, lng / 1e5]);
  }
  return coordinates;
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

  const encoded =
    data.legs.find((l) => l.direction === "pampulha_centro")?.drive?.polyline ||
    data.legs.find((l) => l.drive?.polyline)?.drive?.polyline;

  const positions: [number, number][] =
    encoded && encoded.length > 0
      ? decodePolyline(encoded)
      : [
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
      >
        {/* OpenStreetMap — sem API key (Carto passou a exigir) */}
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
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

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateControl } from 'leaflet.locatecontrol';
import 'leaflet.locatecontrol/dist/L.Control.Locate.min.css';
import { useEffect, useRef } from 'react';
import type { NearbyPlace } from '../types';

interface NearbyMapProps {
  center: { lat: number; lng: number };
  radiusMeters: number;
  places: NearbyPlace[];
  selectedPlaceId: string | null;
  onSelectPlace: (place: NearbyPlace) => void;
  onChangePin: (lat: number, lng: number, label?: string) => void;
}

const centerIcon = L.divIcon({
  className: 'custom-center-pin',
  html: `<div style="width:20px;height:20px;border-radius:50%;background:#2D241E;border:3px solid #FFFDF9;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function createPlaceIcon(isSelected: boolean) {
  const size = isSelected ? 22 : 15;
  const bg = isSelected ? '#C93B32' : '#D95B32';
  const border = isSelected ? '3px solid #FFFDF9' : '2px solid #FFFDF9';
  return L.divIcon({
    className: 'custom-place-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};border:${border};box-shadow:0 2px 6px rgba(45,36,30,0.32);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function NearbyMap({
  center,
  radiusMeters,
  places,
  selectedPlaceId,
  onSelectPlace,
  onChangePin,
}: NearbyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const placesLayerRef = useRef<L.LayerGroup | null>(null);

  const onChangePinRef = useRef(onChangePin);
  onChangePinRef.current = onChangePin;
  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const locateControl = new LocateControl({
      position: 'topleft',
      setView: 'once',
      flyTo: true,
      showPopup: false,
      drawCircle: true,
      strings: {
        title: '定位到我的目前位置',
      },
      locateOptions: {
        enableHighAccuracy: false,
        maxZoom: 16,
        timeout: 6000,
      },
      onLocationError: () => {
        locateControl.stop();
      },
    }).addTo(map);

    map.on('locationfound', (e: L.LocationEvent) => {
      onChangePinRef.current(
        e.latlng.lat,
        e.latlng.lng,
        '已透過地圖定位至目前位置'
      );
      locateControl.stop();
    });

    const circle = L.circle([center.lat, center.lng], {
      radius: radiusMeters,
      color: '#D95B32',
      weight: 1.5,
      fillColor: '#D95B32',
      fillOpacity: 0.08,
    }).addTo(map);

    const marker = L.marker([center.lat, center.lng], {
      icon: centerIcon,
      draggable: true,
      title: '拖曳圖釘切換搜尋中心',
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangePinRef.current(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChangePinRef.current(e.latlng.lat, e.latlng.lng);
    });

    const placesLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    centerMarkerRef.current = marker;
    radiusCircleRef.current = circle;
    placesLayerRef.current = placesLayer;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update center & radius
  useEffect(() => {
    const map = mapRef.current;
    const marker = centerMarkerRef.current;
    const circle = radiusCircleRef.current;
    if (!map || !marker || !circle) return;

    marker.setLatLng([center.lat, center.lng]);
    circle.setLatLng([center.lat, center.lng]);
    circle.setRadius(radiusMeters);

    const zoom =
      radiusMeters <= 300
        ? 17
        : radiusMeters <= 500
          ? 16
          : radiusMeters <= 1000
            ? 15
            : 14;
    map.setView([center.lat, center.lng], zoom, { animate: true });
  }, [center.lat, center.lng, radiusMeters]);

  // Render place markers
  useEffect(() => {
    const layer = placesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const place of places) {
      const isSelected = place.id === selectedPlaceId;
      const m = L.marker([place.lat, place.lng], {
        icon: createPlaceIcon(isSelected),
        zIndexOffset: isSelected ? 500 : 0,
      });

      m.bindTooltip(place.name, {
        direction: 'top',
        offset: [0, -8],
      });

      m.on('click', () => {
        onSelectPlaceRef.current(place);
      });

      m.addTo(layer);
    }
  }, [places, selectedPlaceId]);

  return (
    <div className="map-wrapper">
      <div ref={containerRef} style={{ height: '100%', width: '100%' }} />
    </div>
  );
}

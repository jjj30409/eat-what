import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_MAP_CENTER } from '../data/constants';
import type { NearbyPlace } from '../types';
import { fetchNearbyPlaces } from '../utils/maps';

export type LocationStatus =
  | 'idle'
  | 'locating'
  | 'ready'
  | 'denied'
  | 'unavailable';

export function useNearbyPlaces(defaultRadiusMeters: number) {
  const [center, setCenter] = useState<{ lat: number; lng: number }>(
    DEFAULT_MAP_CENTER
  );
  const [hasUserLocation, setHasUserLocation] = useState(false);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [locationNote, setLocationNote] = useState<string>(
    '尚未定位，預設顯示台北車站周邊，可點「重新定位」或直接點擊地圖選點'
  );
  const [radiusMeters, setRadiusMeters] = useState<number>(defaultRadiusMeters);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const searchAt = useCallback(
    async (lat: number, lng: number, radius: number) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setLoadingPlaces(true);
      setError(null);
      try {
        const result = await fetchNearbyPlaces(
          lat,
          lng,
          radius,
          controller.signal
        );
        if (!controller.signal.aborted) {
          setPlaces(result);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : '無法載入附近餐廳，請稍後再試'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingPlaces(false);
        }
      }
    },
    []
  );

  const requestLocation = useCallback(
    (overrideRadius?: number) => {
      const targetRadius = overrideRadius ?? radiusMeters;
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setLocationStatus('unavailable');
        setLocationNote('此瀏覽器不支援 GPS 定位，請直接點擊地圖選點搜尋');
        void searchAt(center.lat, center.lng, targetRadius);
        return;
      }

      setLocationStatus('locating');
      setLocationNote('正在取得你的目前位置…');

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setCenter(next);
          setHasUserLocation(true);
          setLocationStatus('ready');
          setLocationNote('已定位至你目前的位置');
          void searchAt(next.lat, next.lng, targetRadius);
        },
        (err) => {
          const denied = err.code === err.PERMISSION_DENIED;
          setLocationStatus(denied ? 'denied' : 'unavailable');
          setLocationNote(
            denied
              ? '未授權定位權限，已顯示預設區域（可點擊或拖曳地圖圖釘切換地點）'
              : '暫時無法取得 GPS 訊號，可點擊地圖任意位置搜尋周邊餐廳'
          );
          void searchAt(center.lat, center.lng, targetRadius);
        },
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 60000,
        }
      );
    },
    [center.lat, center.lng, radiusMeters, searchAt]
  );

  const selectPinLocation = useCallback(
    (lat: number, lng: number, label = '已切換至你選擇的地圖位置') => {
      setCenter({ lat, lng });
      setLocationStatus('ready');
      setLocationNote(label);
      void searchAt(lat, lng, radiusMeters);
    },
    [radiusMeters, searchAt]
  );

  const changeRadius = useCallback(
    (nextRadius: number) => {
      setRadiusMeters(nextRadius);
      void searchAt(center.lat, center.lng, nextRadius);
    },
    [center.lat, center.lng, searchAt]
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return {
    center,
    hasUserLocation,
    locationStatus,
    locationNote,
    radiusMeters,
    places,
    loadingPlaces,
    error,
    requestLocation,
    selectPinLocation,
    changeRadius,
    refreshNearby: () => searchAt(center.lat, center.lng, radiusMeters),
  };
}

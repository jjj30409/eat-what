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

const LAST_LOCATION_KEY = 'eat-what:v1:lastLocation';

interface SavedLocation {
  lat: number;
  lng: number;
  label: string;
}

function loadSavedLocation(): SavedLocation | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedLocation>;
    if (
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      !Number.isNaN(parsed.lat) &&
      !Number.isNaN(parsed.lng)
    ) {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        label:
          typeof parsed.label === 'string' && parsed.label
            ? parsed.label
            : '上次使用的位置',
      };
    }
  } catch {
    // ignore corrupted saved location
  }
  return null;
}

function saveLastLocation(loc: SavedLocation): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(loc));
  } catch {
    // ignore storage errors
  }
}

function getGeolocationPosition(
  options: PositionOptions
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function useNearbyPlaces(defaultRadiusMeters: number) {
  const initialSaved = useRef<SavedLocation | null>(loadSavedLocation());

  const [center, setCenter] = useState<{ lat: number; lng: number }>(() =>
    initialSaved.current
      ? { lat: initialSaved.current.lat, lng: initialSaved.current.lng }
      : DEFAULT_MAP_CENTER
  );
  const [hasUserLocation, setHasUserLocation] = useState(
    Boolean(initialSaved.current)
  );
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [locationNote, setLocationNote] = useState<string>(() =>
    initialSaved.current
      ? `${initialSaved.current.label}（可點「定位我的位置」更新）`
      : '尚未定位，預設顯示台北車站周邊；點「定位我的位置」或輸入地名切換'
  );
  const [locationHelp, setLocationHelp] = useState<string | null>(null);
  const [radiusMeters, setRadiusMeters] = useState<number>(defaultRadiusMeters);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const locatingRef = useRef(false);
  const hasAutoInitializedRef = useRef(false);
  const centerRef = useRef(center);
  centerRef.current = center;
  const radiusRef = useRef(radiusMeters);
  radiusRef.current = radiusMeters;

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
    async (overrideRadius?: number) => {
      if (locatingRef.current) return;
      const targetRadius = overrideRadius ?? radiusRef.current;

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setLocationStatus('unavailable');
        setLocationNote('需要 HTTPS 安全連線才能使用 GPS 定位');
        setLocationHelp('請使用 https:// 網址開啟，或直接輸入地名／點擊地圖選點。');
        void searchAt(centerRef.current.lat, centerRef.current.lng, targetRadius);
        return;
      }

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setLocationStatus('unavailable');
        setLocationNote('此瀏覽器不支援 GPS 定位，請改用搜尋地名或點擊地圖選點');
        setLocationHelp(null);
        void searchAt(centerRef.current.lat, centerRef.current.lng, targetRadius);
        return;
      }

      locatingRef.current = true;
      setLocationStatus('locating');
      setLocationNote('正在取得你的目前位置…');
      setLocationHelp(null);

      try {
        let pos: GeolocationPosition;
        try {
          // Stage 1: Fast network/cached or standard GPS fix
          pos = await getGeolocationPosition({
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 60000,
          });
        } catch (firstErr) {
          const code = (firstErr as GeolocationPositionError | undefined)?.code;
          if (code === 1) {
            // PERMISSION_DENIED — no point retrying
            throw firstErr;
          }
          // Stage 2: Indoor Wi-Fi / cell-tower fallback (more forgiving)
          pos = await getGeolocationPosition({
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 300000,
          });
        }

        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const accuracyM = Math.round(pos.coords.accuracy || 0);
        const label =
          accuracyM > 0 && accuracyM <= 2000
            ? `已定位至目前位置（精準度約 ${accuracyM}m）`
            : '已定位至目前位置';

        setCenter(next);
        setHasUserLocation(true);
        setLocationStatus('ready');
        setLocationNote(label);
        setLocationHelp(null);
        saveLastLocation({ ...next, label: '上次定位位置' });
        void searchAt(next.lat, next.lng, targetRadius);
      } catch (err) {
        const geoErr = err as GeolocationPositionError | undefined;
        const code = geoErr?.code;
        if (code === 1) {
          setLocationStatus('denied');
          setLocationNote('定位權限未開啟，目前改顯示預設／上次位置');
          setLocationHelp(
            '若使用 iPhone Safari，請至「設定 → 隱私權與安全性 → 定位服務 → Safari 網站」改為「使用 App 期間」，並避免在 LINE／IG 內建瀏覽器開啟；你也可以直接輸入地名或點擊地圖選點！'
          );
        } else if (code === 3) {
          setLocationStatus('unavailable');
          setLocationNote('取得 GPS 訊號逾時，可改用輸入地名或點擊地圖選點');
          setLocationHelp(
            '在室內或高樓區 GPS 容易逾時，建議直接輸入附近捷運站／商圈名稱，或點地圖任意位置。'
          );
        } else {
          setLocationStatus('unavailable');
          setLocationNote('裝置暫時回傳不到位置訊號，請改輸入地名或點擊地圖選點');
          setLocationHelp(
            '若使用電腦瀏覽器，請確認系統定位服務已開啟；或直接輸入地名（如「信義區」、「台中車站」）立即搜尋。'
          );
        }
        void searchAt(centerRef.current.lat, centerRef.current.lng, targetRadius);
      } finally {
        locatingRef.current = false;
      }
    },
    [searchAt]
  );

  // Triggered at most ONCE when entering nearby/map tab; avoids re-render loops
  const ensureInitialLoaded = useCallback(() => {
    if (hasAutoInitializedRef.current) return;
    hasAutoInitializedRef.current = true;
    void searchAt(centerRef.current.lat, centerRef.current.lng, radiusRef.current);
  }, [searchAt]);

  const selectPinLocation = useCallback(
    (lat: number, lng: number, label = '已切換至你選擇的地圖位置') => {
      setCenter({ lat, lng });
      setHasUserLocation(true);
      setLocationStatus('ready');
      setLocationNote(label);
      setLocationHelp(null);
      saveLastLocation({ lat, lng, label });
      void searchAt(lat, lng, radiusRef.current);
    },
    [searchAt]
  );

  const changeRadius = useCallback(
    (nextRadius: number) => {
      setRadiusMeters(nextRadius);
      radiusRef.current = nextRadius;
      void searchAt(centerRef.current.lat, centerRef.current.lng, nextRadius);
    },
    [searchAt]
  );

  const refreshNearby = useCallback(() => {
    void searchAt(centerRef.current.lat, centerRef.current.lng, radiusRef.current);
  }, [searchAt]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return {
    center,
    hasUserLocation,
    locationStatus,
    isLocating: locationStatus === 'locating',
    locationNote,
    locationHelp,
    radiusMeters,
    places,
    loadingPlaces,
    error,
    ensureInitialLoaded,
    requestLocation,
    selectPinLocation,
    changeRadius,
    refreshNearby,
  };
}

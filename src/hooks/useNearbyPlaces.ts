import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_MAP_CENTER } from '../data/constants';
import type { NearbyPlace } from '../types';
import {
  fetchApproximateIpLocation,
  fetchNearbyPlaces,
} from '../utils/maps';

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

/**
 * Chrome-safe geolocation wrapper:
 * Uses watchPosition + a hard JS setTimeout guard so browsers whose native
 * geolocation callback silently hangs (e.g. Chrome on macOS/iOS when system
 * Location Services are off) can NEVER leave the UI stuck on "定位中…".
 */
function getPositionWithHardTimeout(
  options: PositionOptions,
  hardTimeoutMs: number
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let watchId: number | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          // ignore
        }
        watchId = null;
      }
      window.clearTimeout(timer);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject({ code: 3, message: '定位等待逾時' });
    }, hardTimeoutMs);

    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(pos);
        },
        (err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        },
        options
      );
    } catch (err) {
      if (!settled) {
        settled = true;
        cleanup();
        reject(err);
      }
    }
  });
}

async function checkPermissionState(): Promise<PermissionState | null> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return null;
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    return status.state;
  } catch {
    return null;
  }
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

      locatingRef.current = true;
      setLocationStatus('locating');
      setLocationNote('正在取得你的目前位置…');
      setLocationHelp(null);

      try {
        const hasGeo =
          typeof navigator !== 'undefined' && 'geolocation' in navigator;
        const permState = await checkPermissionState();

        if (hasGeo && permState !== 'denied') {
          // Use fast network/coarse location FIRST (fixes Chrome hanging on enableHighAccuracy: true)
          const pos = await getPositionWithHardTimeout(
            {
              enableHighAccuracy: false,
              timeout: 5000,
              maximumAge: 180000,
            },
            5500
          );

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
          return;
        }

        // Permission was explicitly denied -> throw code 1 to trigger IP fallback + clear guidance
        throw { code: permState === 'denied' ? 1 : 2 };
      } catch (err) {
        const code = (err as { code?: number } | undefined)?.code;
        const isDenied = code === 1;

        // Automatic free IP geolocation fallback so Chrome / blocked GPS never leaves user stuck!
        setLocationNote('GPS 無法取得，正在改用網路位置估計附近區域…');
        const ipLoc = await fetchApproximateIpLocation();

        if (ipLoc) {
          setCenter({ lat: ipLoc.lat, lng: ipLoc.lng });
          setHasUserLocation(true);
          setLocationStatus(isDenied ? 'denied' : 'ready');
          setLocationNote(`${ipLoc.label}（誤差較大，建議微調）`);
          setLocationHelp(
            isDenied
              ? 'Chrome 定位權限未開啟：請點網址列左側圖示 → 開啟「位置」權限（iPhone 亦需在「設定 → Chrome → 位置」開啟）；已先以網路位置顯示附近區域，也可直接輸入地名或點地圖精準選點。'
              : 'Chrome 瀏覽器暫時無法取得 GPS（常見於電腦或 iOS Chrome 系統定位未開），已先改用網路 IP 定位至你的區域；請輸入附近地名或點擊地圖圖釘以獲得最準確的 500m 推薦！'
          );
          saveLastLocation({ lat: ipLoc.lat, lng: ipLoc.lng, label: ipLoc.label });
          void searchAt(ipLoc.lat, ipLoc.lng, targetRadius);
        } else {
          setLocationStatus(isDenied ? 'denied' : 'unavailable');
          setLocationNote(
            isDenied
              ? '瀏覽器定位權限被拒絕，已顯示預設／上次位置'
              : '瀏覽器定位逾時，請直接輸入地名或點擊地圖選點'
          );
          setLocationHelp(
            '若使用 Chrome：請確認手機「設定 → Chrome → 位置」與網址列「位置權限」已允許；或直接在下方輸入附近捷運站／行政區名稱即可立刻搜尋。'
          );
          void searchAt(centerRef.current.lat, centerRef.current.lng, targetRadius);
        }
      } finally {
        locatingRef.current = false;
      }
    },
    [searchAt]
  );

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

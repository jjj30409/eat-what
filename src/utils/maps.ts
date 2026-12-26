import type { NearbyPlace } from '../types';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

interface CacheEntry {
  timestamp: number;
  places: NearbyPlace[];
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const nearbyCache = new Map<string, CacheEntry>();

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${meters}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
}

export function buildGoogleMapsSearchUrl(
  name: string,
  options?: { area?: string; lat?: number; lng?: number; mapsUrl?: string }
): string {
  if (options?.mapsUrl && options.mapsUrl.trim().length > 0) {
    return options.mapsUrl.trim();
  }
  const queryParts = [name.trim()];
  if (options?.area && options.area.trim().length > 0) {
    queryParts.push(options.area.trim());
  }
  if (
    typeof options?.lat === 'number' &&
    typeof options?.lng === 'number' &&
    !options.area
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${name.trim()} ${options.lat.toFixed(5)},${options.lng.toFixed(5)}`
    )}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    queryParts.join(' ')
  )}`;
}

export function buildGoogleMapsNearbyFallbackUrl(
  lat: number,
  lng: number,
  keyword = '餐廳 美食'
): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(
    keyword
  )}/@${lat.toFixed(5)},${lng.toFixed(5)},16z`;
}

export function mapOsmTagsToCategory(tags: Record<string, string>): string {
  const cuisine = (tags.cuisine || '').toLowerCase();
  const amenity = (tags.amenity || '').toLowerCase();
  const name = (tags.name || '').toLowerCase();

  if (
    cuisine.includes('ramen') ||
    cuisine.includes('noodle') ||
    name.includes('拉麵') ||
    name.includes('麵')
  ) {
    return '麵食拉麵';
  }
  if (
    cuisine.includes('hotpot') ||
    cuisine.includes('bbq') ||
    cuisine.includes('barbecue') ||
    name.includes('火鍋') ||
    name.includes('鍋') ||
    name.includes('燒肉') ||
    name.includes('燒烤')
  ) {
    return '火鍋燒烤';
  }
  if (
    cuisine.includes('japanese') ||
    cuisine.includes('sushi') ||
    cuisine.includes('korean') ||
    name.includes('壽司') ||
    name.includes('丼') ||
    name.includes('韓式')
  ) {
    return '日韓料理';
  }
  if (
    cuisine.includes('italian') ||
    cuisine.includes('pasta') ||
    cuisine.includes('pizza') ||
    cuisine.includes('steak') ||
    cuisine.includes('burger') ||
    cuisine.includes('western')
  ) {
    return '義式西餐';
  }
  if (
    cuisine.includes('thai') ||
    cuisine.includes('vietnamese') ||
    cuisine.includes('indian') ||
    cuisine.includes('malaysian')
  ) {
    return '泰式南洋';
  }
  if (
    cuisine.includes('breakfast') ||
    cuisine.includes('brunch') ||
    name.includes('早午餐') ||
    name.includes('早餐')
  ) {
    return '早午餐';
  }
  if (
    amenity === 'cafe' ||
    cuisine.includes('coffee') ||
    cuisine.includes('tea') ||
    cuisine.includes('dessert') ||
    cuisine.includes('cake')
  ) {
    return '咖啡甜點';
  }
  if (
    amenity === 'bar' ||
    amenity === 'pub' ||
    amenity === 'izakaya' ||
    name.includes('鹽酥雞') ||
    name.includes('鹹酥雞') ||
    name.includes('串燒') ||
    name.includes('居酒屋')
  ) {
    return '宵夜炸物';
  }
  if (
    amenity === 'fast_food' ||
    name.includes('便當') ||
    name.includes('排骨') ||
    name.includes('雞腿')
  ) {
    return '便當快餐';
  }
  return '台式小吃';
}

export function parseOverpassElements(
  elements: OverpassElement[],
  originLat: number,
  originLng: number
): NearbyPlace[] {
  const seen = new Set<string>();
  const results: NearbyPlace[] = [];

  for (const el of elements) {
    const tags = el.tags;
    if (!tags) continue;
    const rawName = (tags['name:zh-Hant'] || tags['name:zh'] || tags.name || '').trim();
    if (!rawName) continue;

    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;

    // Deduplicate by normalized name + rough grid
    const dedupeKey = `${rawName.toLowerCase()}-${lat.toFixed(4)}-${lng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const distanceMeters = calculateDistanceMeters(originLat, originLng, lat, lng);
    const category = mapOsmTagsToCategory(tags);
    const addressParts = [
      tags['addr:district'] || tags['addr:suburb'],
      tags['addr:street'],
      tags['addr:housenumber'],
    ].filter(Boolean);
    const address = tags['addr:full'] || addressParts.join('') || undefined;

    results.push({
      id: `osm-${el.type}-${el.id}`,
      name: rawName,
      category,
      amenity: tags.amenity || 'restaurant',
      cuisine: tags.cuisine,
      lat,
      lng,
      distanceMeters,
      address,
      openingHours: tags.opening_hours,
      mapsUrl: buildGoogleMapsSearchUrl(rawName, { lat, lng }),
    });
  }

  return results.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function normalizeCoordinates(lat: number, lng: number): {
  lat: number;
  lng: number;
} {
  const safeLat = Math.max(-90, Math.min(90, Number.isFinite(lat) ? lat : 25.0478));
  const rawLng = Number.isFinite(lng) ? lng : 121.517;
  const safeLng = ((((rawLng + 180) % 360) + 360) % 360) - 180;
  return { lat: safeLat, lng: safeLng };
}

export function buildOverpassQuery(
  lat: number,
  lng: number,
  radiusMeters: number
): string {
  const coords = normalizeCoordinates(lat, lng);
  const parsedRadius = Number(radiusMeters);
  const safeRadius = Number.isFinite(parsedRadius)
    ? Math.max(100, Math.min(5000, Math.round(parsedRadius)))
    : 500;
  const latStr = coords.lat.toFixed(6);
  const lngStr = coords.lng.toFixed(6);

  return `
[out:json][timeout:12];
(
  node["amenity"~"^(restaurant|fast_food|cafe|food_court|bar|pub|biergarten)$"]["name"](around:${safeRadius},${latStr},${lngStr});
  way["amenity"~"^(restaurant|fast_food|cafe|food_court|bar|pub|biergarten)$"]["name"](around:${safeRadius},${latStr},${lngStr});
);
out center 80;
`.trim();
}

export async function fetchNearbyPlaces(
  lat: number,
  lng: number,
  radiusMeters: number,
  signal?: AbortSignal
): Promise<NearbyPlace[]> {
  const coords = normalizeCoordinates(lat, lng);
  const parsedRadius = Number(radiusMeters);
  const safeRadius = Number.isFinite(parsedRadius)
    ? Math.max(100, Math.min(5000, Math.round(parsedRadius)))
    : 500;

  const cacheKey = `${coords.lat.toFixed(3)},${coords.lng.toFixed(3)},${safeRadius}`;
  const cached = nearbyCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.places;
  }

  const query = buildOverpassQuery(coords.lat, coords.lng, safeRadius);

  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      });

      if (!response.ok) {
        lastError = new Error(`Overpass HTTP ${response.status}`);
        continue;
      }

      const data = (await response.json()) as OverpassResponse;
      const places = parseOverpassElements(
        data.elements ?? [],
        coords.lat,
        coords.lng
      );
      nearbyCache.set(cacheKey, { timestamp: Date.now(), places });
      return places;
    } catch (err) {
      if (signal?.aborted) {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('無法取得附近店家資料，請稍後再試或改用 Google Maps 搜尋');
}

export interface SearchLocationResult {
  id: string;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

export async function searchLocationByQuery(
  query: string,
  signal?: AbortSignal
): Promise<SearchLocationResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const fetchNominatim = async (restrictTaiwan: boolean) => {
    const params = new URLSearchParams({
      format: 'json',
      q: trimmed,
      limit: '5',
      'accept-language': 'zh-TW,zh,en',
    });
    if (restrictTaiwan) {
      params.set('countrycodes', 'tw');
    }
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      { signal }
    );
    if (!res.ok) {
      throw new Error(`地點搜尋服務暫時無法使用 (HTTP ${res.status})`);
    }
    return (await res.json()) as NominatimItem[];
  };

  let items = await fetchNominatim(true);
  if (items.length === 0) {
    items = await fetchNominatim(false);
  }

  return items
    .map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
      const shortName =
        item.name?.trim() || item.display_name.split(',')[0]?.trim() || trimmed;
      return {
        id: `nom-${item.place_id}`,
        name: shortName,
        displayName: item.display_name,
        lat,
        lng,
      };
    })
    .filter((v): v is SearchLocationResult => v !== null);
}

export interface IpLocationResult {
  lat: number;
  lng: number;
  label: string;
}

export async function fetchApproximateIpLocation(): Promise<IpLocationResult | null> {
  const fetchWithTimeout = async (url: string, ms = 4000) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      return (await res.json()) as Record<string, unknown>;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  };

  // Provider 1: GeoJS (free, HTTPS, CORS enabled, no API key)
  const geojs = await fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json');
  if (geojs) {
    const lat = Number(geojs.latitude);
    const lng = Number(geojs.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
      const city = [geojs.region, geojs.city].filter(Boolean).join(' ');
      return {
        lat,
        lng,
        label: city ? `網路 IP 粗略定位：${city}` : '網路 IP 粗略定位',
      };
    }
  }

  // Provider 2: ipwho.is (free, HTTPS, CORS enabled, no API key)
  const ipwho = await fetchWithTimeout('https://ipwho.is/');
  if (ipwho && ipwho.success !== false) {
    const lat = Number(ipwho.latitude);
    const lng = Number(ipwho.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
      const city = [ipwho.region, ipwho.city].filter(Boolean).join(' ');
      return {
        lat,
        lng,
        label: city ? `網路 IP 粗略定位：${city}` : '網路 IP 粗略定位',
      };
    }
  }

  return null;
}



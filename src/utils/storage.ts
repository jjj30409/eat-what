import { DEFAULT_SETTINGS } from '../data/constants';
import type {
  AppSettings,
  BackupPayload,
  CheckInRecord,
  PriceTier,
  Restaurant,
} from '../types';

const STORAGE_KEYS = {
  restaurants: 'eat-what:v1:restaurants',
  checkIns: 'eat-what:v1:checkIns',
  settings: 'eat-what:v1:settings',
} as const;

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadRestaurants(): Restaurant[] {
  if (typeof localStorage === 'undefined') return [];
  const data = safeParseJson<unknown>(
    localStorage.getItem(STORAGE_KEYS.restaurants),
    []
  );
  if (!Array.isArray(data)) return [];
  return data.filter(isValidRestaurant);
}

export function saveRestaurants(restaurants: Restaurant[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.restaurants, JSON.stringify(restaurants));
}

export function loadCheckIns(): CheckInRecord[] {
  if (typeof localStorage === 'undefined') return [];
  const data = safeParseJson<unknown>(
    localStorage.getItem(STORAGE_KEYS.checkIns),
    []
  );
  if (!Array.isArray(data)) return [];
  return data.filter(isValidCheckIn);
}

export function saveCheckIns(checkIns: CheckInRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.checkIns, JSON.stringify(checkIns));
}

export function loadSettings(): AppSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
  const raw = safeParseJson<Partial<AppSettings>>(
    localStorage.getItem(STORAGE_KEYS.settings),
    {}
  );
  return sanitizeSettings(raw);
}

export function saveSettings(settings: AppSettings): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function sanitizeSettings(
  raw: (Partial<AppSettings> & { avoidClosedToday?: boolean }) | undefined
): AppSettings {
  const avoidRecentDays =
    typeof raw?.avoidRecentDays === 'number' &&
    raw.avoidRecentDays >= 0 &&
    raw.avoidRecentDays <= 30
      ? raw.avoidRecentDays
      : DEFAULT_SETTINGS.avoidRecentDays;

  let openFilterMode = DEFAULT_SETTINGS.openFilterMode;
  if (
    raw?.openFilterMode === 'exclude_closed' ||
    raw?.openFilterMode === 'open_only' ||
    raw?.openFilterMode === 'all'
  ) {
    openFilterMode = raw.openFilterMode;
  } else if (raw?.avoidClosedToday === false) {
    openFilterMode = 'all';
  }

  const defaultRadiusMeters =
    typeof raw?.defaultRadiusMeters === 'number' &&
    raw.defaultRadiusMeters >= 100 &&
    raw.defaultRadiusMeters <= 5000
      ? raw.defaultRadiusMeters
      : DEFAULT_SETTINGS.defaultRadiusMeters;

  return { avoidRecentDays, openFilterMode, defaultRadiusMeters };
}

export function isValidRestaurant(item: unknown): item is Restaurant {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  const validPrice: PriceTier[] = [1, 2, 3];
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    typeof r.name === 'string' &&
    r.name.trim().length > 0 &&
    Array.isArray(r.categories) &&
    r.categories.every((c) => typeof c === 'string') &&
    validPrice.includes(r.priceTier as PriceTier) &&
    typeof r.createdAt === 'string'
  );
}

export function isValidCheckIn(item: unknown): item is CheckInRecord {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.restaurantName === 'string' &&
    c.restaurantName.trim().length > 0 &&
    (c.source === 'pocket' || c.source === 'nearby') &&
    typeof c.eatenAt === 'string'
  );
}

export function createBackupPayload(
  restaurants: Restaurant[],
  checkIns: CheckInRecord[],
  settings: AppSettings
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'eat-what',
    restaurants,
    checkIns,
    settings,
  };
}

export function parseBackupJson(rawText: string): {
  restaurants: Restaurant[];
  checkIns: CheckInRecord[];
  settings: AppSettings;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('JSON 格式不正確，請確認備份內容是否完整');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('備份檔案內容無效');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.restaurants)) {
    throw new Error('備份檔案缺少 restaurants 餐廳名單欄位');
  }

  const restaurants = obj.restaurants.filter(isValidRestaurant);
  const checkIns = Array.isArray(obj.checkIns)
    ? obj.checkIns.filter(isValidCheckIn)
    : [];
  const settings = sanitizeSettings(
    obj.settings as Partial<AppSettings> | undefined
  );

  return { restaurants, checkIns, settings };
}

export function mergeRestaurants(
  existing: Restaurant[],
  incoming: Restaurant[]
): { merged: Restaurant[]; addedCount: number } {
  const existingIds = new Set(existing.map((r) => r.id));
  const existingNameKeys = new Set(
    existing.map((r) => `${r.name.trim().toLowerCase()}|${(r.area || '').trim().toLowerCase()}`)
  );

  const toAdd: Restaurant[] = [];
  for (const item of incoming) {
    const key = `${item.name.trim().toLowerCase()}|${(item.area || '').trim().toLowerCase()}`;
    if (existingIds.has(item.id) || existingNameKeys.has(key)) {
      continue;
    }
    existingIds.add(item.id);
    existingNameKeys.add(key);
    toAdd.push(item);
  }

  return {
    merged: [...toAdd, ...existing],
    addedCount: toAdd.length,
  };
}

export function mergeCheckIns(
  existing: CheckInRecord[],
  incoming: CheckInRecord[]
): CheckInRecord[] {
  const seen = new Set(existing.map((c) => c.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged.sort(
    (a, b) => new Date(b.eatenAt).getTime() - new Date(a.eatenAt).getTime()
  );
}

import { SCENARIOS } from '../data/constants';
import type {
  CheckInRecord,
  DrawCandidate,
  DrawFilters,
  NearbyPlace,
  OpenFilterMode,
  Restaurant,
  ScenarioId,
} from '../types';
import { buildGoogleMapsSearchUrl } from './maps';
import {
  evaluateOpeningStatus,
  type OpenStatusResult,
} from './openingHours';

export function getRecentlyEatenSet(
  checkIns: CheckInRecord[],
  avoidRecentDays: number,
  now: Date = new Date()
): { ids: Set<string>; names: Set<string> } {
  const ids = new Set<string>();
  const names = new Set<string>();
  if (avoidRecentDays <= 0) {
    return { ids, names };
  }

  const cutoffMs = now.getTime() - avoidRecentDays * 24 * 60 * 60 * 1000;
  for (const record of checkIns) {
    const eatenMs = new Date(record.eatenAt).getTime();
    if (!Number.isNaN(eatenMs) && eatenMs >= cutoffMs) {
      if (record.restaurantId) {
        ids.add(record.restaurantId);
      }
      names.add(record.restaurantName.trim().toLowerCase());
    }
  }

  return { ids, names };
}

export function isClosedOnDay(
  closedDays: number[] | undefined,
  dayOfWeek: number
): boolean {
  if (!closedDays || closedDays.length === 0) return false;
  return closedDays.includes(dayOfWeek);
}

export function passesOpenFilter(
  openStatus: OpenStatusResult,
  mode: OpenFilterMode
): boolean {
  if (mode === 'all') return true;
  if (mode === 'open_only') return openStatus.status === 'open';
  // Default 'exclude_closed': allow 'open' and 'unknown', filter out confirmed 'closed'
  return openStatus.status !== 'closed';
}

export function matchesScenarioForRestaurant(
  restaurant: Restaurant,
  scenario: ScenarioId
): boolean {
  if (restaurant.scenarios && restaurant.scenarios.includes(scenario)) {
    return true;
  }

  const config = SCENARIOS.find((s) => s.id === scenario);
  const preferred = config?.preferredCategories ?? [];
  const hasPreferredCategory = restaurant.categories.some((c) =>
    preferred.includes(c)
  );

  switch (scenario) {
    case 'budget':
      return restaurant.priceTier === 1;
    case 'solo':
      return restaurant.priceTier <= 2 && hasPreferredCategory;
    case 'treat':
      return restaurant.priceTier >= 2 || (restaurant.rating ?? 0) >= 4;
    case 'latenight':
      return (
        restaurant.categories.includes('宵夜炸物') ||
        restaurant.categories.includes('火鍋燒烤') ||
        restaurant.name.includes('宵夜') ||
        restaurant.name.includes('鹽酥雞') ||
        restaurant.name.includes('鹹酥雞') ||
        restaurant.name.includes('串燒') ||
        restaurant.name.includes('居酒屋')
      );
  }
}

export function matchesScenarioForNearby(
  place: NearbyPlace,
  scenario: ScenarioId
): boolean {
  const config = SCENARIOS.find((s) => s.id === scenario);
  const preferred = config?.preferredCategories ?? [];
  if (preferred.includes(place.category)) {
    return true;
  }
  if (scenario === 'latenight') {
    return place.amenity === 'bar' || place.amenity === 'pub';
  }
  if (scenario === 'budget' || scenario === 'solo') {
    return place.amenity === 'fast_food' || place.amenity === 'food_court';
  }
  return false;
}

export function filterPocketCandidates(
  restaurants: Restaurant[],
  filters: DrawFilters,
  checkIns: CheckInRecord[],
  avoidRecentDays: number,
  excludedIds: Set<string> = new Set(),
  now: Date = new Date()
): DrawCandidate[] {
  const recent = filters.avoidRecent
    ? getRecentlyEatenSet(checkIns, avoidRecentDays, now)
    : { ids: new Set<string>(), names: new Set<string>() };

  const results: DrawCandidate[] = [];

  for (const r of restaurants) {
    if (excludedIds.has(r.id)) continue;
    if (filters.priceTier !== null && r.priceTier !== filters.priceTier) {
      continue;
    }
    if (filters.category !== null && !r.categories.includes(filters.category)) {
      continue;
    }
    if (
      filters.area !== null &&
      (r.area || '').trim() !== filters.area.trim()
    ) {
      continue;
    }
    if (
      filters.scenario !== null &&
      !matchesScenarioForRestaurant(r, filters.scenario)
    ) {
      continue;
    }
    if (
      filters.avoidRecent &&
      (recent.ids.has(r.id) || recent.names.has(r.name.trim().toLowerCase()))
    ) {
      continue;
    }

    const openStatus = evaluateOpeningStatus(
      { openingHours: r.openingHours, closedDays: r.closedDays },
      now
    );
    if (!passesOpenFilter(openStatus, filters.openFilterMode)) {
      continue;
    }

    results.push({
      id: r.id,
      name: r.name,
      source: 'pocket',
      categories: r.categories,
      priceTier: r.priceTier,
      area: r.area,
      mustOrder: r.mustOrder,
      rating: r.rating,
      mapsUrl: buildGoogleMapsSearchUrl(r.name, {
        area: r.area,
        lat: r.lat,
        lng: r.lng,
        mapsUrl: r.mapsUrl,
      }),
      notes: r.notes,
      lat: r.lat,
      lng: r.lng,
      openingHours: r.openingHours,
      openStatus,
      restaurant: r,
    });
  }

  return results;
}

export function filterNearbyCandidates(
  places: NearbyPlace[],
  filters: DrawFilters,
  checkIns: CheckInRecord[],
  avoidRecentDays: number,
  excludedIds: Set<string> = new Set(),
  now: Date = new Date()
): DrawCandidate[] {
  const recent = filters.avoidRecent
    ? getRecentlyEatenSet(checkIns, avoidRecentDays, now)
    : { ids: new Set<string>(), names: new Set<string>() };

  const results: DrawCandidate[] = [];

  for (const p of places) {
    if (excludedIds.has(p.id)) continue;
    if (filters.category !== null && p.category !== filters.category) {
      continue;
    }
    if (
      filters.scenario !== null &&
      !matchesScenarioForNearby(p, filters.scenario)
    ) {
      continue;
    }
    if (
      filters.avoidRecent &&
      (recent.ids.has(p.id) || recent.names.has(p.name.trim().toLowerCase()))
    ) {
      continue;
    }

    const openStatus = evaluateOpeningStatus(
      { openingHours: p.openingHours },
      now
    );
    if (!passesOpenFilter(openStatus, filters.openFilterMode)) {
      continue;
    }

    results.push({
      id: p.id,
      name: p.name,
      source: 'nearby',
      categories: [p.category],
      area: p.address,
      mapsUrl: p.mapsUrl,
      distanceMeters: p.distanceMeters,
      lat: p.lat,
      lng: p.lng,
      openingHours: p.openingHours,
      openStatus,
      nearbyPlace: p,
    });
  }

  return results;
}

export function pickRandomCandidate(
  candidates: DrawCandidate[],
  rng: () => number = Math.random
): DrawCandidate | null {
  if (candidates.length === 0) return null;
  const index = Math.floor(rng() * candidates.length);
  return candidates[Math.min(index, candidates.length - 1)];
}

export function getLastEatenTimestamp(
  restaurant: Restaurant,
  checkIns: CheckInRecord[]
): number {
  let latest = 0;
  const normalizedName = restaurant.name.trim().toLowerCase();
  for (const c of checkIns) {
    if (
      c.restaurantId === restaurant.id ||
      c.restaurantName.trim().toLowerCase() === normalizedName
    ) {
      const ts = new Date(c.eatenAt).getTime();
      if (!Number.isNaN(ts) && ts > latest) {
        latest = ts;
      }
    }
  }
  return latest;
}

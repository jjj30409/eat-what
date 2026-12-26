import { useCallback, useEffect, useState } from 'react';
import { DEMO_RESTAURANTS } from '../data/constants';
import type {
  AppSettings,
  CheckInRecord,
  DrawCandidate,
  NearbyPlace,
  PriceTier,
  Restaurant,
} from '../types';
import {
  createBackupPayload,
  createId,
  loadCheckIns,
  loadRestaurants,
  loadSettings,
  mergeCheckIns,
  mergeRestaurants,
  parseBackupJson,
  saveCheckIns,
  saveRestaurants,
  saveSettings,
} from '../utils/storage';

export function useAppState() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>(() =>
    loadRestaurants()
  );
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>(() =>
    loadCheckIns()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  useEffect(() => {
    saveRestaurants(restaurants);
  }, [restaurants]);

  useEffect(() => {
    saveCheckIns(checkIns);
  }, [checkIns]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const addRestaurant = useCallback(
    (input: Omit<Restaurant, 'id' | 'createdAt'>): Restaurant => {
      const created: Restaurant = {
        ...input,
        id: createId('rest'),
        createdAt: new Date().toISOString(),
      };
      setRestaurants((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateRestaurant = useCallback(
    (id: string, updates: Partial<Omit<Restaurant, 'id' | 'createdAt'>>) => {
      setRestaurants((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...updates, isDemo: false } : r))
      );
    },
    []
  );

  const deleteRestaurant = useCallback((id: string) => {
    setRestaurants((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const saveNearbyToPocket = useCallback(
    (place: NearbyPlace, priceTier: PriceTier = 2): { saved: boolean; restaurant: Restaurant } => {
      const existing = restaurants.find(
        (r) => r.name.trim().toLowerCase() === place.name.trim().toLowerCase()
      );
      if (existing) {
        return { saved: false, restaurant: existing };
      }

      const created: Restaurant = {
        id: createId('rest'),
        name: place.name,
        categories: [place.category],
        priceTier,
        area: place.address,
        mapsUrl: place.mapsUrl,
        lat: place.lat,
        lng: place.lng,
        notes: place.openingHours ? `營業時間：${place.openingHours}` : undefined,
        createdAt: new Date().toISOString(),
      };
      setRestaurants((prev) => [created, ...prev]);
      return { saved: true, restaurant: created };
    },
    [restaurants]
  );

  const isPlaceInPocket = useCallback(
    (name: string) => {
      const normalized = name.trim().toLowerCase();
      return restaurants.some((r) => r.name.trim().toLowerCase() === normalized);
    },
    [restaurants]
  );

  const recordCheckIn = useCallback((candidate: DrawCandidate): CheckInRecord => {
    const entry: CheckInRecord = {
      id: createId('eat'),
      restaurantId: candidate.source === 'pocket' ? candidate.id : undefined,
      restaurantName: candidate.name,
      source: candidate.source,
      category: candidate.categories[0],
      priceTier: candidate.priceTier,
      eatenAt: new Date().toISOString(),
    };
    setCheckIns((prev) => [entry, ...prev]);
    return entry;
  }, []);

  const deleteCheckIn = useCallback((id: string) => {
    setCheckIns((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const loadDemoData = useCallback(() => {
    const { merged, addedCount } = mergeRestaurants(restaurants, DEMO_RESTAURANTS);
    setRestaurants(merged);
    return addedCount;
  }, [restaurants]);

  const clearDemoData = useCallback(() => {
    setRestaurants((prev) => prev.filter((r) => !r.isDemo));
  }, []);

  const hasDemoData = restaurants.some((r) => r.isDemo);

  const exportBackupJson = useCallback(() => {
    const payload = createBackupPayload(restaurants, checkIns, settings);
    return JSON.stringify(payload, null, 2);
  }, [restaurants, checkIns, settings]);

  const importBackupJson = useCallback(
    (rawText: string, mode: 'merge' | 'replace') => {
      const parsed = parseBackupJson(rawText);
      if (mode === 'replace') {
        setRestaurants(parsed.restaurants);
        setCheckIns(parsed.checkIns);
        setSettings(parsed.settings);
        return {
          restaurantCount: parsed.restaurants.length,
          checkInCount: parsed.checkIns.length,
        };
      }
      const { merged, addedCount } = mergeRestaurants(
        restaurants,
        parsed.restaurants
      );
      const mergedCheckIns = mergeCheckIns(checkIns, parsed.checkIns);
      setRestaurants(merged);
      setCheckIns(mergedCheckIns);
      return {
        restaurantCount: addedCount,
        checkInCount: mergedCheckIns.length - checkIns.length,
      };
    },
    [restaurants, checkIns]
  );

  return {
    restaurants,
    checkIns,
    settings,
    hasDemoData,
    addRestaurant,
    updateRestaurant,
    deleteRestaurant,
    saveNearbyToPocket,
    isPlaceInPocket,
    recordCheckIn,
    deleteCheckIn,
    updateSettings,
    loadDemoData,
    clearDemoData,
    exportBackupJson,
    importBackupJson,
  };
}

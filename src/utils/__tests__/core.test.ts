import { describe, expect, it } from 'vitest';
import type { CheckInRecord, DrawFilters, Restaurant } from '../../types';
import { filterPocketCandidates, pickRandomCandidate } from '../lottery';
import {
  buildGoogleMapsSearchUrl,
  calculateDistanceMeters,
  mapOsmTagsToCategory,
  parseOverpassElements,
} from '../maps';
import {
  createBackupPayload,
  mergeRestaurants,
  parseBackupJson,
} from '../storage';

const sampleRestaurants: Restaurant[] = [
  {
    id: 'r1',
    name: '阿城鵝肉',
    categories: ['台式小吃'],
    priceTier: 1,
    area: '中山區',
    closedDays: [1], // Monday
    scenarios: ['budget', 'solo'],
    createdAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'r2',
    name: '詹記麻辣火鍋',
    categories: ['火鍋燒烤'],
    priceTier: 3,
    area: '大安區',
    rating: 5,
    scenarios: ['treat', 'latenight'],
    createdAt: '2026-12-21T00:00:00.000Z',
  },
  {
    id: 'r3',
    name: '柑橘拉麵',
    categories: ['麵食拉麵'],
    priceTier: 2,
    area: '信義區',
    closedDays: [6], // Saturday
    createdAt: '2026-12-22T00:00:00.000Z',
  },
];

const baseFilters: DrawFilters = {
  priceTier: null,
  category: null,
  area: null,
  scenario: null,
  avoidRecent: true,
  avoidClosedToday: true,
};

describe('lottery engine', () => {
  it('filters out restaurants closed on the given weekday', () => {
    // 2026-12-26 is Saturday (day 6)
    const saturday = new Date('2026-12-26T12:00:00+08:00');
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      baseFilters,
      [],
      3,
      new Set(),
      saturday
    );
    expect(candidates.map((c) => c.id)).toEqual(['r1', 'r2']);
  });

  it('filters out restaurants eaten within avoidRecentDays', () => {
    const now = new Date('2026-12-26T12:00:00+08:00');
    const checkIns: CheckInRecord[] = [
      {
        id: 'c1',
        restaurantId: 'r1',
        restaurantName: '阿城鵝肉',
        source: 'pocket',
        eatenAt: '2026-12-25T12:00:00+08:00',
      },
      {
        id: 'c2',
        restaurantId: 'r2',
        restaurantName: '詹記麻辣火鍋',
        source: 'pocket',
        eatenAt: '2026-12-10T12:00:00+08:00',
      },
    ];
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      { ...baseFilters, avoidClosedToday: false },
      checkIns,
      3,
      new Set(),
      now
    );
    expect(candidates.map((c) => c.id)).toEqual(['r2', 'r3']);
  });

  it('filters by quick scenario and excluded skipped ids', () => {
    const now = new Date('2026-12-26T12:00:00+08:00');
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      { ...baseFilters, scenario: 'treat', avoidClosedToday: false },
      [],
      3,
      new Set(['r3']),
      now
    );
    expect(candidates.map((c) => c.id)).toEqual(['r2']);
    expect(pickRandomCandidate(candidates, () => 0.4)?.id).toBe('r2');
  });
});

describe('maps and Overpass parser', () => {
  it('calculates haversine distance accurately', () => {
    const meters = calculateDistanceMeters(25.0478, 121.517, 25.0488, 121.517);
    expect(meters).toBeGreaterThan(100);
    expect(meters).toBeLessThan(125);
  });

  it('maps OSM cuisine/amenity tags to Taiwan dining categories', () => {
    expect(mapOsmTagsToCategory({ cuisine: 'ramen', amenity: 'restaurant' })).toBe(
      '麵食拉麵'
    );
    expect(mapOsmTagsToCategory({ amenity: 'cafe' })).toBe('咖啡甜點');
    expect(mapOsmTagsToCategory({ name: '阿明鹽酥雞', amenity: 'fast_food' })).toBe(
      '宵夜炸物'
    );
  });

  it('parses, deduplicates, and sorts Overpass elements by distance', () => {
    const places = parseOverpassElements(
      [
        {
          type: 'node',
          id: 1,
          lat: 25.049,
          lon: 121.517,
          tags: { name: '遠一點拉麵', cuisine: 'ramen', amenity: 'restaurant' },
        },
        {
          type: 'node',
          id: 2,
          lat: 25.048,
          lon: 121.517,
          tags: { name: '近一點咖啡', amenity: 'cafe' },
        },
        {
          type: 'way',
          id: 3,
          center: { lat: 25.048, lon: 121.517 },
          tags: { name: '近一點咖啡', amenity: 'cafe' },
        },
      ],
      25.0478,
      121.517
    );
    expect(places).toHaveLength(2);
    expect(places[0].name).toBe('近一點咖啡');
    expect(places[1].name).toBe('遠一點拉麵');
  });

  it('builds Google Maps search URLs properly', () => {
    const url = buildGoogleMapsSearchUrl('阿城鵝肉', { area: '中山區' });
    expect(url).toContain('google.com/maps/search');
    expect(url).toContain(encodeURIComponent('阿城鵝肉 中山區'));
  });
});

describe('storage backup export and import', () => {
  it('round-trips backup JSON and merges without duplicates', () => {
    const payload = createBackupPayload(sampleRestaurants, [], {
      avoidRecentDays: 7,
      avoidClosedToday: true,
      defaultRadiusMeters: 1000,
    });
    const parsed = parseBackupJson(JSON.stringify(payload));
    expect(parsed.restaurants).toHaveLength(3);
    expect(parsed.settings.avoidRecentDays).toBe(7);

    const { merged, addedCount } = mergeRestaurants(
      [sampleRestaurants[0]],
      parsed.restaurants
    );
    expect(addedCount).toBe(2);
    expect(merged).toHaveLength(3);
  });

  it('rejects malformed backup JSON', () => {
    expect(() => parseBackupJson('not-json')).toThrow();
    expect(() => parseBackupJson('{}')).toThrow();
  });
});

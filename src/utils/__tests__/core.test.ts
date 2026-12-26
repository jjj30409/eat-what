import { describe, expect, it } from 'vitest';
import type { CheckInRecord, DrawFilters, Restaurant } from '../../types';
import { filterPocketCandidates, pickRandomCandidate } from '../lottery';
import {
  buildGoogleMapsSearchUrl,
  buildOverpassQuery,
  calculateDistanceMeters,
  mapOsmTagsToCategory,
  parseOverpassElements,
} from '../maps';
import { evaluateOpeningStatus } from '../openingHours';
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
    openingHours: '11:30-21:00',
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
    openingHours: '12:00-01:00',
    scenarios: ['treat', 'latenight'],
    createdAt: '2026-12-21T00:00:00.000Z',
  },
  {
    id: 'r3',
    name: '柑橘拉麵',
    categories: ['麵食拉麵'],
    priceTier: 2,
    area: '信義區',
    openingHours: '11:30-14:00, 17:00-20:30',
    closedDays: [6], // Saturday
    createdAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'r4',
    name: '神秘巷口麵攤',
    categories: ['台式小吃'],
    priceTier: 1,
    area: '中正區',
    createdAt: '2026-12-23T00:00:00.000Z',
  },
];

const baseFilters: DrawFilters = {
  priceTier: null,
  category: null,
  area: null,
  scenario: null,
  avoidRecent: true,
  openFilterMode: 'exclude_closed',
};

describe('openingHours evaluation engine', () => {
  it('handles midday breaks, open status, and closing soon warnings', () => {
    const lunchTime = new Date(2026, 11, 26, 12, 30); // Sat 12:30
    expect(
      evaluateOpeningStatus({ openingHours: '11:30-14:00, 17:00-20:30' }, lunchTime)
    ).toMatchObject({ status: 'open', closingSoon: false });

    const closingSoonTime = new Date(2026, 11, 26, 13, 30); // Sat 13:30 (30m left)
    expect(
      evaluateOpeningStatus({ openingHours: '11:30-14:00, 17:00-20:30' }, closingSoonTime)
    ).toMatchObject({ status: 'open', closingSoon: true });

    const breakTime = new Date(2026, 11, 26, 15, 15); // Sat 15:15
    const breakRes = evaluateOpeningStatus(
      { openingHours: '11:30-14:00, 17:00-20:30' },
      breakTime
    );
    expect(breakRes.status).toBe('closed');
    expect(breakRes.label).toContain('17:00');
  });

  it('handles overnight hours carrying over past midnight', () => {
    const lateNight = new Date(2026, 11, 27, 0, 30); // Sun 00:30
    const res = evaluateOpeningStatus({ openingHours: '12:00-01:00' }, lateNight);
    expect(res.status).toBe('open');
    expect(res.closingSoon).toBe(true);

    // If Saturday (day 6) was a closed day, Sunday 00:30 should NOT be open
    const closedYesterday = evaluateOpeningStatus(
      { openingHours: '12:00-01:00', closedDays: [6] },
      lateNight
    );
    expect(closedYesterday.status).toBe('closed');
  });

  it('parses OSM weekday rules and off rules accurately', () => {
    const mondayNoon = new Date(2026, 11, 28, 12, 0); // Mon 12:00
    const tuesdayNoon = new Date(2026, 11, 29, 12, 0); // Tue 12:00
    const osmRule = 'Tu-Su 11:00-14:30, 17:30-21:00; Mo off';

    expect(
      evaluateOpeningStatus({ openingHours: osmRule }, mondayNoon).status
    ).toBe('closed');
    expect(
      evaluateOpeningStatus({ openingHours: osmRule }, tuesdayNoon).status
    ).toBe('open');
  });

  it('handles 24/7 and unknown hours gracefully', () => {
    const threeAm = new Date(2026, 11, 26, 3, 0);
    expect(
      evaluateOpeningStatus({ openingHours: '24/7' }, threeAm).status
    ).toBe('open');
    expect(evaluateOpeningStatus({}, threeAm).status).toBe('unknown');
  });
});

describe('lottery engine', () => {
  it('excludes closed restaurants in exclude_closed mode and keeps unknown ones', () => {
    const saturdayNoon = new Date(2026, 11, 26, 12, 30); // Sat 12:30 (r3 closed Sat)
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      baseFilters,
      [],
      3,
      new Set(),
      saturdayNoon
    );
    expect(candidates.map((c) => c.id)).toEqual(['r1', 'r2', 'r4']);
  });

  it('only keeps confirmed open restaurants in strict open_only mode', () => {
    const saturdayNoon = new Date(2026, 11, 26, 12, 30);
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      { ...baseFilters, openFilterMode: 'open_only' },
      [],
      3,
      new Set(),
      saturdayNoon
    );
    expect(candidates.map((c) => c.id)).toEqual(['r1', 'r2']);
  });

  it('filters out restaurants eaten within avoidRecentDays', () => {
    const now = new Date(2026, 11, 26, 12, 30);
    const checkIns: CheckInRecord[] = [
      {
        id: 'c1',
        restaurantId: 'r1',
        restaurantName: '阿城鵝肉',
        source: 'pocket',
        eatenAt: new Date(2026, 11, 25, 12, 0).toISOString(),
      },
      {
        id: 'c2',
        restaurantId: 'r2',
        restaurantName: '詹記麻辣火鍋',
        source: 'pocket',
        eatenAt: new Date(2026, 11, 10, 12, 0).toISOString(),
      },
    ];
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      { ...baseFilters, openFilterMode: 'all' },
      checkIns,
      3,
      new Set(),
      now
    );
    expect(candidates.map((c) => c.id)).toEqual(['r2', 'r3', 'r4']);
  });

  it('filters by quick scenario and excluded skipped ids', () => {
    const now = new Date(2026, 11, 26, 12, 30);
    const candidates = filterPocketCandidates(
      sampleRestaurants,
      { ...baseFilters, scenario: 'treat', openFilterMode: 'all' },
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

  it('sanitizes Overpass query radius and wrapped longitude to prevent HTTP 400', () => {
    const q = buildOverpassQuery(25.0478, 481.517, Number.NaN);
    expect(q).toContain('(around:500,25.047800,121.517000)');
    expect(q).not.toContain('NaN');
    expect(q).not.toContain('[object');
  });
});

describe('storage backup export and import', () => {
  it('round-trips backup JSON and merges without duplicates', () => {
    const payload = createBackupPayload(sampleRestaurants, [], {
      avoidRecentDays: 7,
      openFilterMode: 'open_only',
      defaultRadiusMeters: 1000,
    });
    const parsed = parseBackupJson(JSON.stringify(payload));
    expect(parsed.restaurants).toHaveLength(4);
    expect(parsed.settings.avoidRecentDays).toBe(7);
    expect(parsed.settings.openFilterMode).toBe('open_only');

    const { merged, addedCount } = mergeRestaurants(
      [sampleRestaurants[0]],
      parsed.restaurants
    );
    expect(addedCount).toBe(3);
    expect(merged).toHaveLength(4);
  });

  it('rejects malformed backup JSON', () => {
    expect(() => parseBackupJson('not-json')).toThrow();
    expect(() => parseBackupJson('{}')).toThrow();
  });
});

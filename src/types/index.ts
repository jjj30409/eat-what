export type PriceTier = 1 | 2 | 3;

export type ScenarioId = 'budget' | 'solo' | 'treat' | 'latenight';

export type DrawSource = 'pocket' | 'nearby';

export type NavTab = 'draw' | 'map' | 'pocket' | 'history';

export type SortMode = 'newest' | 'rating' | 'least_recent';

export interface Restaurant {
  id: string;
  name: string;
  categories: string[];
  priceTier: PriceTier;
  area?: string;
  mustOrder?: string;
  rating?: number; // 1 to 5
  mapsUrl?: string;
  closedDays?: number[]; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  scenarios?: ScenarioId[];
  notes?: string;
  lat?: number;
  lng?: number;
  createdAt: string; // ISO string
  isDemo?: boolean;
}

export interface NearbyPlace {
  id: string; // e.g. "osm-node-12345"
  name: string;
  category: string;
  amenity: string;
  cuisine?: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  address?: string;
  openingHours?: string;
  mapsUrl: string;
}

export interface CheckInRecord {
  id: string;
  restaurantId?: string;
  restaurantName: string;
  source: DrawSource;
  category?: string;
  priceTier?: PriceTier;
  eatenAt: string; // ISO string
}

export interface AppSettings {
  avoidRecentDays: number; // 0 = off, 1, 3, 7, 14
  avoidClosedToday: boolean;
  defaultRadiusMeters: number; // 300, 500, 1000, 2000
}

export interface DrawFilters {
  priceTier: PriceTier | null;
  category: string | null;
  area: string | null;
  scenario: ScenarioId | null;
  avoidRecent: boolean;
  avoidClosedToday: boolean;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  app: 'eat-what';
  restaurants: Restaurant[];
  checkIns: CheckInRecord[];
  settings: AppSettings;
}

export interface DrawCandidate {
  id: string;
  name: string;
  source: DrawSource;
  categories: string[];
  priceTier?: PriceTier;
  area?: string;
  mustOrder?: string;
  rating?: number;
  mapsUrl: string;
  notes?: string;
  distanceMeters?: number;
  lat?: number;
  lng?: number;
  openingHours?: string;
  restaurant?: Restaurant;
  nearbyPlace?: NearbyPlace;
}

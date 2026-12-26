import type { AppSettings, PriceTier, Restaurant, ScenarioId } from '../types';

export const DEFAULT_CATEGORIES = [
  '台式小吃',
  '便當快餐',
  '麵食拉麵',
  '火鍋燒烤',
  '早午餐',
  '咖啡甜點',
  '日韓料理',
  '義式西餐',
  '泰式南洋',
  '宵夜炸物',
] as const;

export const PRICE_TIERS: Record<
  PriceTier,
  { symbol: string; label: string; range: string }
> = {
  1: { symbol: '$', label: '平價日常', range: 'NT$ 200 以內' },
  2: { symbol: '$$', label: '中價小聚', range: 'NT$ 200–500' },
  3: { symbol: '$$$', label: '質感犒賞', range: 'NT$ 500 以上' },
};

export interface ScenarioConfig {
  id: ScenarioId;
  label: string;
  subtitle: string;
  emoji: string;
  preferredCategories: string[];
}

export const SCENARIOS: ScenarioConfig[] = [
  {
    id: 'budget',
    label: '月底省錢',
    subtitle: 'NT$ 200 以內平價首選',
    emoji: '🪙',
    preferredCategories: ['台式小吃', '便當快餐', '麵食拉麵'],
  },
  {
    id: 'solo',
    label: '一個人快吃',
    subtitle: '單人友善、出餐快速',
    emoji: '🥢',
    preferredCategories: ['便當快餐', '台式小吃', '麵食拉麵', '早午餐'],
  },
  {
    id: 'treat',
    label: '下班犒賞',
    subtitle: '高分愛店或質感餐館',
    emoji: '🥂',
    preferredCategories: ['火鍋燒烤', '日韓料理', '義式西餐', '泰式南洋'],
  },
  {
    id: 'latenight',
    label: '深夜宵夜',
    subtitle: '炸物、燒烤、暖胃宵夜',
    emoji: '🌙',
    preferredCategories: ['宵夜炸物', '火鍋燒烤', '台式小吃', '麵食拉麵'],
  },
];

export const DAYS_OF_WEEK = [
  { value: 1, short: '一', label: '週一' },
  { value: 2, short: '二', label: '週二' },
  { value: 3, short: '三', label: '週三' },
  { value: 4, short: '四', label: '週四' },
  { value: 5, short: '五', label: '週五' },
  { value: 6, short: '六', label: '週六' },
  { value: 0, short: '日', label: '週日' },
] as const;

export const RADIUS_OPTIONS = [
  { value: 300, label: '300m' },
  { value: 500, label: '500m' },
  { value: 1000, label: '1 km' },
  { value: 2000, label: '2 km' },
] as const;

export const AVOID_DAYS_OPTIONS = [
  { value: 0, label: '不避開' },
  { value: 1, label: '1 天' },
  { value: 3, label: '3 天' },
  { value: 7, label: '7 天' },
  { value: 14, label: '14 天' },
] as const;

export const OPENING_HOURS_PRESETS = [
  { label: '午晚兩段', value: '11:30-14:30, 17:30-21:00' },
  { label: '全天營業', value: '11:00-21:00' },
  { label: '早午餐', value: '08:00-15:00' },
  { label: '晚餐宵夜', value: '17:00-01:00' },
  { label: '24 小時', value: '24/7' },
] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  avoidRecentDays: 3,
  openFilterMode: 'exclude_closed',
  defaultRadiusMeters: 500,
};

// Default fallback center (Taipei Main Station) when GPS is unavailable
export const DEFAULT_MAP_CENTER = {
  lat: 25.0478,
  lng: 121.517,
};

export const DEMO_RESTAURANTS: Restaurant[] = [
  {
    id: 'demo-1',
    name: '阿城鵝肉（示範）',
    categories: ['台式小吃'],
    priceTier: 1,
    area: '中山區',
    mustOrder: '煙燻鵝肉、鵝油拌飯',
    rating: 5,
    openingHours: '11:30-21:00',
    closedDays: [],
    scenarios: ['budget', 'solo'],
    notes: '用餐尖峰建議先抽號碼牌，拌飯必點',
    createdAt: '2026-12-20T04:00:00.000Z',
    isDemo: true,
  },
  {
    id: 'demo-2',
    name: '柑橘 Shinn 鴨蔥拉麵（示範）',
    categories: ['麵食拉麵', '日韓料理'],
    priceTier: 2,
    area: '信義區',
    mustOrder: '淡麗柑橘蛤蜊拉麵',
    rating: 5,
    openingHours: '11:30-14:00, 17:00-20:30',
    closedDays: [1],
    scenarios: ['solo', 'treat'],
    notes: '湯頭清爽帶柑橘香，一個人吃很舒服',
    createdAt: '2026-12-21T04:00:00.000Z',
    isDemo: true,
  },
  {
    id: 'demo-3',
    name: '梁社漢排骨（示範）',
    categories: ['便當快餐'],
    priceTier: 1,
    area: '公司附近',
    mustOrder: '炸排骨飯、椒麻雞飯',
    rating: 4,
    openingHours: '10:30-20:30',
    closedDays: [],
    scenarios: ['budget', 'solo'],
    notes: '不想動腦時的穩定便當選擇',
    createdAt: '2026-12-22T04:00:00.000Z',
    isDemo: true,
  },
  {
    id: 'demo-4',
    name: '詹記麻辣火鍋（示範）',
    categories: ['火鍋燒烤'],
    priceTier: 3,
    area: '大安區',
    mustOrder: '果凍鴨血、嫩豆腐、美國翼板牛',
    rating: 5,
    openingHours: '12:00-01:00',
    closedDays: [],
    scenarios: ['treat', 'latenight'],
    notes: '週末或領薪水犒賞自己，記得提前訂位',
    createdAt: '2026-12-23T04:00:00.000Z',
    isDemo: true,
  },
  {
    id: 'demo-5',
    name: '師園鹽酥雞（示範）',
    categories: ['宵夜炸物', '台式小吃'],
    priceTier: 1,
    area: '師大商圈',
    mustOrder: '蒜味鹽酥雞、炸四季豆、甜不辣',
    rating: 4,
    openingHours: '12:00-00:30',
    closedDays: [],
    scenarios: ['budget', 'latenight'],
    notes: '蒜香味超足，深夜嘴饞首選',
    createdAt: '2026-12-24T04:00:00.000Z',
    isDemo: true,
  },
];

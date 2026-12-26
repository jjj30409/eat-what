import {
  BookMarked,
  Clock,
  Compass,
  Filter,
  LocateFixed,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LocationSearchBar } from '../components/LocationSearchBar';
import { SlotMachine } from '../components/SlotMachine';
import {
  PRICE_TIERS,
  RADIUS_OPTIONS,
  SCENARIOS,
} from '../data/constants';
import type {
  AppSettings,
  CheckInRecord,
  DrawCandidate,
  DrawFilters,
  DrawSource,
  NearbyPlace,
  OpenFilterMode,
  PriceTier,
  Restaurant,
  ScenarioId,
} from '../types';
import {
  filterNearbyCandidates,
  filterPocketCandidates,
} from '../utils/lottery';

interface DrawPageProps {
  restaurants: Restaurant[];
  checkIns: CheckInRecord[];
  settings: AppSettings;
  nearbyPlaces: NearbyPlace[];
  loadingNearby: boolean;
  isLocating: boolean;
  nearbyError: string | null;
  radiusMeters: number;
  locationNote: string;
  locationHelp: string | null;
  hasUserLocation: boolean;
  isPlaceInPocket: (name: string) => boolean;
  onEnsureNearbyLoaded: () => void;
  onRequestLocation: () => void;
  onSelectLocation: (lat: number, lng: number, label: string) => void;
  onChangeRadius: (radius: number) => void;
  onCheckIn: (candidate: DrawCandidate) => void;
  onSaveNearby: (candidate: DrawCandidate) => void;
  onOpenAddSheet: () => void;
  onLoadDemo: () => void;
  onGoToMap: () => void;
}

const OPEN_MODE_OPTIONS: { value: OpenFilterMode; label: string }[] = [
  { value: 'exclude_closed', label: '排除休息中' },
  { value: 'open_only', label: '嚴格：只抽營業中' },
  { value: 'all', label: '不限時段' },
];

export function DrawPage({
  restaurants,
  checkIns,
  settings,
  nearbyPlaces,
  loadingNearby,
  isLocating,
  nearbyError,
  radiusMeters,
  locationNote,
  locationHelp,
  hasUserLocation,
  isPlaceInPocket,
  onEnsureNearbyLoaded,
  onRequestLocation,
  onSelectLocation,
  onChangeRadius,
  onCheckIn,
  onSaveNearby,
  onOpenAddSheet,
  onLoadDemo,
  onGoToMap,
}: DrawPageProps) {
  const [source, setSource] = useState<DrawSource>(() =>
    restaurants.length > 0 ? 'pocket' : 'nearby'
  );
  const [filters, setFilters] = useState<DrawFilters>({
    priceTier: null,
    category: null,
    area: null,
    scenario: null,
    avoidRecent: settings.avoidRecentDays > 0,
    openFilterMode: settings.openFilterMode,
  });
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [winner, setWinner] = useState<DrawCandidate | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Refresh open/closed evaluation once per minute so status stays live
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      avoidRecent: settings.avoidRecentDays > 0,
      openFilterMode: settings.openFilterMode,
    }));
  }, [settings.avoidRecentDays, settings.openFilterMode]);

  useEffect(() => {
    if (source === 'nearby') {
      onEnsureNearbyLoaded();
    }
  }, [source, onEnsureNearbyLoaded]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    if (source === 'pocket') {
      restaurants.forEach((r) => r.categories.forEach((c) => set.add(c)));
    } else {
      nearbyPlaces.forEach((p) => set.add(p.category));
    }
    return Array.from(set);
  }, [source, restaurants, nearbyPlaces]);

  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    restaurants.forEach((r) => {
      if (r.area && r.area.trim()) set.add(r.area.trim());
    });
    return Array.from(set);
  }, [restaurants]);

  const nowDate = useMemo(() => new Date(nowTick), [nowTick]);

  const candidates = useMemo(() => {
    if (source === 'pocket') {
      return filterPocketCandidates(
        restaurants,
        filters,
        checkIns,
        settings.avoidRecentDays,
        excludedIds,
        nowDate
      );
    }
    return filterNearbyCandidates(
      nearbyPlaces,
      filters,
      checkIns,
      settings.avoidRecentDays,
      excludedIds,
      nowDate
    );
  }, [
    source,
    restaurants,
    nearbyPlaces,
    filters,
    checkIns,
    settings.avoidRecentDays,
    excludedIds,
    nowDate,
  ]);

  const relaxedCandidateCount = useMemo(() => {
    if (filters.openFilterMode !== 'open_only') return 0;
    const relaxedFilters: DrawFilters = {
      ...filters,
      openFilterMode: 'exclude_closed',
    };
    if (source === 'pocket') {
      return filterPocketCandidates(
        restaurants,
        relaxedFilters,
        checkIns,
        settings.avoidRecentDays,
        excludedIds,
        nowDate
      ).length;
    }
    return filterNearbyCandidates(
      nearbyPlaces,
      relaxedFilters,
      checkIns,
      settings.avoidRecentDays,
      excludedIds,
      nowDate
    ).length;
  }, [
    source,
    restaurants,
    nearbyPlaces,
    filters,
    checkIns,
    settings.avoidRecentDays,
    excludedIds,
    nowDate,
  ]);

  const switchSource = (next: DrawSource) => {
    setSource(next);
    setWinner(null);
    setExcludedIds(new Set());
    setFilters((prev) => ({
      ...prev,
      category: null,
      area: null,
      priceTier: next === 'nearby' ? null : prev.priceTier,
    }));
  };

  const toggleScenario = (id: ScenarioId) => {
    setWinner(null);
    setFilters((prev) => ({
      ...prev,
      scenario: prev.scenario === id ? null : id,
    }));
  };

  const changeOpenFilterMode = (mode: OpenFilterMode) => {
    setWinner(null);
    setFilters((prev) => ({ ...prev, openFilterMode: mode }));
  };

  const handleSkipAndRedraw = (skipped: DrawCandidate) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      next.add(skipped.id);
      return next;
    });
    setWinner(null);
  };

  const handleEatThis = (picked: DrawCandidate) => {
    onCheckIn(picked);
    setWinner(null);
    setExcludedIds(new Set());
  };

  const activeFilterCount =
    (filters.priceTier ? 1 : 0) +
    (filters.category ? 1 : 0) +
    (filters.area ? 1 : 0);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">今天吃什麼？</h1>
          <p className="page-subtitle">
            依當下時間自動確認營業狀態，3 秒終結選擇困難
          </p>
        </div>
        <button
          id="btn-quick-add-top"
          type="button"
          className="btn btn-soft btn-sm"
          onClick={onOpenAddSheet}
        >
          <Plus size={16} />
          新增口袋店
        </button>
      </div>

      {/* Dual-mode switcher */}
      <div className="segmented" role="tablist" aria-label="抽籤來源切換">
        <button
          id="tab-source-pocket"
          type="button"
          role="tab"
          aria-selected={source === 'pocket'}
          className={`segmented-btn ${source === 'pocket' ? 'active' : ''}`}
          onClick={() => switchSource('pocket')}
        >
          <BookMarked size={16} />
          我的口袋名單 ({restaurants.length})
        </button>
        <button
          id="tab-source-nearby"
          type="button"
          role="tab"
          aria-selected={source === 'nearby'}
          className={`segmented-btn ${source === 'nearby' ? 'active' : ''}`}
          onClick={() => switchSource('nearby')}
        >
          <Compass size={16} />
          附近探索 ({nearbyPlaces.length})
        </button>
      </div>

      {/* Nearby status bar when in nearby mode */}
      {source === 'nearby' && (
        <div className="card-subtle stack-sm">
          <div className="row-between">
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              {hasUserLocation ? '📍 ' : '🗺️ '}
              {locationNote}
            </span>
            <button
              id="btn-relocate-draw"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onRequestLocation}
              disabled={isLocating}
            >
              <LocateFixed size={14} />
              {isLocating ? '定位中…' : '定位我的位置'}
            </button>
          </div>
          {locationHelp && (
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
              💡 {locationHelp}
            </div>
          )}
          <LocationSearchBar onPickLocation={onSelectLocation} />
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div className="row-wrap">
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  className={`chip ${radiusMeters === r.value ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                  onClick={() => onChangeRadius(r.value)}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onGoToMap}
            >
              打開互動地圖選點 →
            </button>
          </div>
          {nearbyError && (
            <div style={{ fontSize: '0.8rem', color: 'var(--accent-crimson)' }}>
              {nearbyError}
            </div>
          )}
        </div>
      )}

      {/* Prominent Open-Now Filter Bar */}
      <section aria-label="當下營業狀態篩選" className="stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: 6, fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
            <Clock size={15} color="var(--accent-terracotta)" />
            當下營業過濾
          </span>
          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            {filters.openFilterMode === 'exclude_closed'
              ? '自動排除打烊／午休／公休，保留待確認店家'
              : filters.openFilterMode === 'open_only'
                ? '嚴格模式：只抽明確營業中的店家'
                : '不限時段，適合提前規劃下餐'}
          </span>
        </div>
        <div className="row-wrap">
          {OPEN_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              id={`open-mode-${opt.value}`}
              type="button"
              className={`chip chip-warm ${
                filters.openFilterMode === opt.value ? 'active' : ''
              }`}
              onClick={() => changeOpenFilterMode(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Quick Scenarios */}
      <section aria-label="快捷情境一鍵抽">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <span className="section-label" style={{ margin: 0 }}>
            快捷情境
          </span>
          {filters.scenario && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 8px' }}
              onClick={() => setFilters((p) => ({ ...p, scenario: null }))}
            >
              清除情境
            </button>
          )}
        </div>
        <div className="scenario-grid">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              id={`scenario-${s.id}`}
              type="button"
              className={`scenario-card ${filters.scenario === s.id ? 'active' : ''}`}
              onClick={() => toggleScenario(s.id)}
            >
              <span className="scenario-emoji">{s.emoji}</span>
              <span className="scenario-name">{s.label}</span>
              <span className="scenario-desc">{s.subtitle}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Main Slot Machine */}
      {source === 'pocket' && restaurants.length === 0 ? (
        <div className="empty-state">
          <Sparkles size={28} color="var(--accent-terracotta)" />
          <h2 className="empty-title">你的口袋名單還是空的</h2>
          <p className="empty-desc">
            你可以直接切換到「附近探索」用地圖找餐廳，或花 3 秒新增常吃的店，也可以先載入示範名單試玩！
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenAddSheet}
            >
              <Plus size={15} />
              新增第一家餐廳
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => switchSource('nearby')}
            >
              <Compass size={15} />
              改抽附近餐廳
            </button>
            <button
              id="btn-load-demo-draw"
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onLoadDemo}
            >
              載入 5 筆示範餐廳
            </button>
          </div>
        </div>
      ) : (
        <SlotMachine
          candidates={candidates}
          winner={winner}
          isWinnerInPocket={winner ? isPlaceInPocket(winner.name) : false}
          isLoadingPool={source === 'nearby' && loadingNearby}
          skippedCount={excludedIds.size}
          openFilterMode={filters.openFilterMode}
          relaxedCandidateCount={relaxedCandidateCount}
          onRelaxToExcludeClosed={() => changeOpenFilterMode('exclude_closed')}
          onSpinResult={setWinner}
          onEatThis={handleEatThis}
          onSkipAndRedraw={handleSkipAndRedraw}
          onSaveNearby={onSaveNearby}
          onResetSkips={() => setExcludedIds(new Set())}
        />
      )}

      {/* Collapsible Detailed Filters */}
      <section className="card stack-sm" aria-label="進階條件篩選">
        <button
          id="btn-toggle-filters"
          type="button"
          className="row-between"
          style={{ width: '100%' }}
          onClick={() => setShowMoreFilters((v) => !v)}
        >
          <span className="row" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
            <Filter size={16} color="var(--accent-terracotta)" />
            進階篩選條件
            {activeFilterCount > 0 && (
              <span className="tag tag-price">已選 {activeFilterCount} 項</span>
            )}
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            {showMoreFilters ? '收合' : '展開'}
          </span>
        </button>

        {showMoreFilters && (
          <div className="stack-md" style={{ paddingTop: 8 }}>
            {source === 'pocket' && (
              <div className="field">
                <span className="field-label">價位</span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className={`chip ${filters.priceTier === null ? 'active' : ''}`}
                    onClick={() =>
                      setFilters((p) => ({ ...p, priceTier: null }))
                    }
                  >
                    不限
                  </button>
                  {([1, 2, 3] as PriceTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      className={`chip ${filters.priceTier === tier ? 'active' : ''}`}
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          priceTier: p.priceTier === tier ? null : tier,
                        }))
                      }
                    >
                      {PRICE_TIERS[tier].symbol} {PRICE_TIERS[tier].label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {availableCategories.length > 0 && (
              <div className="field">
                <span className="field-label">餐點分類</span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className={`chip ${filters.category === null ? 'active' : ''}`}
                    onClick={() =>
                      setFilters((p) => ({ ...p, category: null }))
                    }
                  >
                    全部
                  </button>
                  {availableCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`chip ${filters.category === cat ? 'active' : ''}`}
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          category: p.category === cat ? null : cat,
                        }))
                      }
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {source === 'pocket' && availableAreas.length > 0 && (
              <div className="field">
                <span className="field-label">區域</span>
                <div className="row-wrap">
                  <button
                    type="button"
                    className={`chip ${filters.area === null ? 'active' : ''}`}
                    onClick={() => setFilters((p) => ({ ...p, area: null }))}
                  >
                    全部區域
                  </button>
                  {availableAreas.map((area) => (
                    <button
                      key={area}
                      type="button"
                      className={`chip ${filters.area === area ? 'active' : ''}`}
                      onClick={() =>
                        setFilters((p) => ({
                          ...p,
                          area: p.area === area ? null : area,
                        }))
                      }
                    >
                      {area}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="divider" />

            <div className="toggle-row">
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                  自動避開近期吃過
                </div>
                <div className="field-hint">
                  {settings.avoidRecentDays > 0
                    ? `避開近 ${settings.avoidRecentDays} 天打卡過的店家`
                    : '目前設定為不避開（可在「紀錄設定」調整天數）'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={filters.avoidRecent}
                className={`switch ${filters.avoidRecent ? 'checked' : ''}`}
                onClick={() =>
                  setFilters((p) => ({ ...p, avoidRecent: !p.avoidRecent }))
                }
              >
                <span className="switch-thumb" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

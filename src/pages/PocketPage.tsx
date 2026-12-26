import {
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { OpenStatusBadge } from '../components/OpenStatusBadge';
import { DAYS_OF_WEEK, PRICE_TIERS } from '../data/constants';
import type { CheckInRecord, PriceTier, Restaurant, SortMode } from '../types';
import { getLastEatenTimestamp } from '../utils/lottery';
import { buildGoogleMapsSearchUrl } from '../utils/maps';
import { evaluateOpeningStatus } from '../utils/openingHours';

interface PocketPageProps {
  restaurants: Restaurant[];
  checkIns: CheckInRecord[];
  hasDemoData: boolean;
  onAddNew: () => void;
  onEdit: (restaurant: Restaurant) => void;
  onDelete: (restaurant: Restaurant) => void;
  onLoadDemo: () => void;
  onClearDemo: () => void;
  onShare: (restaurant: Restaurant) => void;
}

export function PocketPage({
  restaurants,
  checkIns,
  hasDemoData,
  onAddNew,
  onEdit,
  onDelete,
  onLoadDemo,
  onClearDemo,
  onShare,
}: PocketPageProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedPrice, setSelectedPrice] = useState<PriceTier | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const categories = useMemo(() => {
    const set = new Set<string>();
    restaurants.forEach((r) => r.categories.forEach((c) => set.add(c)));
    return Array.from(set);
  }, [restaurants]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = restaurants.filter((r) => {
      if (selectedCategory && !r.categories.includes(selectedCategory)) {
        return false;
      }
      if (selectedPrice && r.priceTier !== selectedPrice) {
        return false;
      }
      if (q) {
        const hay = [
          r.name,
          r.area ?? '',
          r.mustOrder ?? '',
          r.notes ?? '',
          ...r.categories,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'rating') {
        return (b.rating ?? 0) - (a.rating ?? 0);
      }
      if (sortMode === 'least_recent') {
        const aTs = getLastEatenTimestamp(a, checkIns);
        const bTs = getLastEatenTimestamp(b, checkIns);
        return aTs - bTs;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [restaurants, checkIns, query, selectedCategory, selectedPrice, sortMode]);

  const formatClosedDays = (days?: number[]) => {
    if (!days || days.length === 0) return null;
    return days
      .map((d) => DAYS_OF_WEEK.find((item) => item.value === d)?.label)
      .filter(Boolean)
      .join('、');
  };

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">美食口袋名單</h1>
          <p className="page-subtitle">
            共收藏 {restaurants.length} 家，全數安全保存在這台裝置
          </p>
        </div>
        <button
          id="btn-add-pocket"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddNew}
        >
          <Plus size={16} />
          新增餐廳
        </button>
      </div>

      {hasDemoData && (
        <div className="card-subtle row-between" style={{ flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            目前名單內含示範餐廳，熟悉後可一鍵清空
          </span>
          <button
            id="btn-clear-demo"
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={onClearDemo}
          >
            清空示範資料
          </button>
        </div>
      )}

      {restaurants.length === 0 ? (
        <div className="empty-state">
          <Sparkles size={28} color="var(--accent-terracotta)" />
          <h2 className="empty-title">還沒有任何口袋餐廳</h2>
          <p className="empty-desc">
            只要 3 秒填上店名、分類與價位就能收藏，或是先載入 5 筆示範餐廳體驗看看！
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onAddNew}
            >
              <Plus size={15} />
              立即新增
            </button>
            <button
              id="btn-load-demo-pocket"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onLoadDemo}
            >
              載入 5 筆示範餐廳
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Search + Sort */}
          <div className="row" style={{ gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={16}
                color="var(--ink-muted)"
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
              />
              <input
                id="input-search-pocket"
                type="search"
                className="input"
                style={{ paddingLeft: 36 }}
                placeholder="搜尋店名、必點、區域…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="排序方式"
              className="select"
              style={{ width: 'auto', minWidth: 118 }}
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
            >
              <option value="newest">最近新增</option>
              <option value="rating">評分最高</option>
              <option value="least_recent">最久沒吃</option>
            </select>
          </div>

          {/* Filter chips */}
          <div className="h-scroll">
            {([1, 2, 3] as PriceTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                className={`chip ${selectedPrice === tier ? 'active' : ''}`}
                onClick={() =>
                  setSelectedPrice(selectedPrice === tier ? null : tier)
                }
              >
                {PRICE_TIERS[tier].symbol}
              </button>
            ))}
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip chip-warm ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() =>
                  setSelectedCategory(selectedCategory === cat ? null : cat)
                }
              >
                {cat}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">找不到符合條件的口袋餐廳</div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory(null);
                  setSelectedPrice(null);
                }}
              >
                清除搜尋與篩選
              </button>
            </div>
          ) : (
            <div className="stack-sm">
              {filtered.map((item) => {
                const mapsUrl = buildGoogleMapsSearchUrl(item.name, {
                  area: item.area,
                  lat: item.lat,
                  lng: item.lng,
                  mapsUrl: item.mapsUrl,
                });
                const closedText = formatClosedDays(item.closedDays);
                const openStatus = evaluateOpeningStatus({
                  openingHours: item.openingHours,
                  closedDays: item.closedDays,
                });

                return (
                  <article key={item.id} className="restaurant-card">
                    <div className="row-between">
                      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                        <h3 className="restaurant-name">{item.name}</h3>
                        {item.isDemo && <span className="tag tag-demo">示範</span>}
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`分享 ${item.name}`}
                          onClick={() => onShare(item)}
                        >
                          <Share2 size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`編輯 ${item.name}`}
                          onClick={() => onEdit(item)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`刪除 ${item.name}`}
                          onClick={() => onDelete(item)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="row-wrap">
                      <OpenStatusBadge status={openStatus} compact />
                      <span className="tag tag-price">
                        {PRICE_TIERS[item.priceTier].symbol}{' '}
                        {PRICE_TIERS[item.priceTier].label}
                      </span>
                      {item.categories.map((c) => (
                        <span key={c} className="tag">
                          {c}
                        </span>
                      ))}
                      {item.area && <span className="tag">📍 {item.area}</span>}
                      {item.rating && (
                        <span className="tag">
                          <Star size={12} fill="currentColor" />
                          {item.rating}.0
                        </span>
                      )}
                    </div>

                    {(item.openingHours || item.mustOrder || closedText || item.notes) && (
                      <div
                        style={{
                          fontSize: '0.84rem',
                          color: 'var(--ink-secondary)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3,
                        }}
                      >
                        {item.openingHours && (
                          <div>
                            <strong>營業：</strong>
                            {item.openingHours}
                          </div>
                        )}
                        {item.mustOrder && (
                          <div>
                            <strong>必點：</strong>
                            {item.mustOrder}
                          </div>
                        )}
                        {closedText && (
                          <div>
                            <strong>公休：</strong>
                            {closedText}
                          </div>
                        )}
                        {item.notes && <div>{item.notes}</div>}
                      </div>
                    )}

                    <div>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-soft btn-sm"
                      >
                        <ExternalLink size={14} />
                        Google Maps 導航
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

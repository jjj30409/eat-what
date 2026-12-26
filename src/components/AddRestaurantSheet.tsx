import { ChevronDown, ChevronUp, Clock, Star, X } from 'lucide-react';
import { useState } from 'react';
import {
  DAYS_OF_WEEK,
  DEFAULT_CATEGORIES,
  OPENING_HOURS_PRESETS,
  PRICE_TIERS,
  SCENARIOS,
} from '../data/constants';
import type { PriceTier, Restaurant, ScenarioId } from '../types';

interface AddRestaurantSheetProps {
  initial?: Restaurant | null;
  onClose: () => void;
  onSubmit: (data: Omit<Restaurant, 'id' | 'createdAt'>) => void;
}

export function AddRestaurantSheet({
  initial,
  onClose,
  onSubmit,
}: AddRestaurantSheetProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [categories, setCategories] = useState<string[]>(
    initial?.categories.length ? initial.categories : ['台式小吃']
  );
  const [customCategory, setCustomCategory] = useState('');
  const [priceTier, setPriceTier] = useState<PriceTier>(initial?.priceTier ?? 1);
  const [openingHours, setOpeningHours] = useState(initial?.openingHours ?? '');

  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initial?.area ||
        initial?.mustOrder ||
        initial?.rating ||
        initial?.mapsUrl ||
        initial?.closedDays?.length ||
        initial?.scenarios?.length ||
        initial?.notes
    )
  );
  const [area, setArea] = useState(initial?.area ?? '');
  const [mustOrder, setMustOrder] = useState(initial?.mustOrder ?? '');
  const [rating, setRating] = useState<number>(initial?.rating ?? 0);
  const [mapsUrl, setMapsUrl] = useState(initial?.mapsUrl ?? '');
  const [closedDays, setClosedDays] = useState<number[]>(
    initial?.closedDays ?? []
  );
  const [scenarios, setScenarios] = useState<ScenarioId[]>(
    initial?.scenarios ?? []
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const toggleCategory = (cat: string) => {
    setCategories((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat]
    );
  };

  const addCustomCategory = () => {
    const trimmed = customCategory.trim();
    if (!trimmed) return;
    if (!categories.includes(trimmed)) {
      setCategories((prev) => [...prev, trimmed]);
    }
    setCustomCategory('');
  };

  const toggleClosedDay = (day: number) => {
    setClosedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleScenario = (id: ScenarioId) => {
    setScenarios((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('請輸入餐廳名稱');
      return;
    }

    onSubmit({
      name: trimmedName,
      categories: categories.length > 0 ? categories : ['台式小吃'],
      priceTier,
      area: area.trim() || undefined,
      mustOrder: mustOrder.trim() || undefined,
      rating: rating > 0 ? rating : undefined,
      mapsUrl: mapsUrl.trim() || undefined,
      openingHours: openingHours.trim() || undefined,
      closedDays: closedDays.length > 0 ? closedDays : undefined,
      scenarios: scenarios.length > 0 ? scenarios : undefined,
      notes: notes.trim() || undefined,
      lat: initial?.lat,
      lng: initial?.lng,
      isDemo: false,
    });
    onClose();
  };

  const allCategoryChoices = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...categories])
  );

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-restaurant-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel">
        <div className="row-between" style={{ marginBottom: 14 }}>
          <div>
            <h2
              id="sheet-restaurant-title"
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.25rem',
                margin: 0,
              }}
            >
              {initial ? '編輯口袋餐廳' : '3 秒新增口袋餐廳'}
            </h2>
            <p
              style={{
                margin: '2px 0 0',
                fontSize: '0.8rem',
                color: 'var(--ink-muted)',
              }}
            >
              只要填店名、分類、價位就能馬上存，其他隨時再補
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="關閉表單"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <form className="stack-md" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="input-restaurant-name" className="field-label">
              餐廳名稱 *
            </label>
            <input
              id="input-restaurant-name"
              type="text"
              className="input"
              placeholder="例如：阿城鵝肉、柑橘拉麵"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              autoFocus
            />
            {error && (
              <span style={{ color: 'var(--accent-crimson)', fontSize: '0.8rem' }}>
                {error}
              </span>
            )}
          </div>

          <div className="field">
            <span className="field-label">價位級距 *</span>
            <div className="row" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {([1, 2, 3] as PriceTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  id={`btn-price-tier-${tier}`}
                  className={`scenario-card ${priceTier === tier ? 'active' : ''}`}
                  style={{ alignItems: 'center', textAlign: 'center', padding: '10px 8px' }}
                  onClick={() => setPriceTier(tier)}
                >
                  <span style={{ fontWeight: 800, fontSize: '1rem' }}>
                    {PRICE_TIERS[tier].symbol}
                  </span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                    {PRICE_TIERS[tier].label}
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                    {PRICE_TIERS[tier].range}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">餐點分類 *（可多選）</span>
            <div className="row-wrap">
              {allCategoryChoices.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip chip-warm ${categories.includes(cat) ? 'active' : ''}`}
                  onClick={() => toggleCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 6 }}>
              <input
                type="text"
                className="input"
                style={{ padding: '8px 12px', fontSize: '0.86rem' }}
                placeholder="自訂分類（如：素食、居酒屋）"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomCategory();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={addCustomCategory}
              >
                加入
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="input-opening-hours" className="field-label">
              <span className="row" style={{ gap: 5 }}>
                <Clock size={14} color="var(--accent-terracotta)" />
                營業時段 <span className="field-hint">（選填，用於抽籤確認當下是否營業）</span>
              </span>
            </label>
            <div className="row-wrap">
              {OPENING_HOURS_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`chip ${openingHours === preset.value ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                  onClick={() =>
                    setOpeningHours(
                      openingHours === preset.value ? '' : preset.value
                    )
                  }
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              id="input-opening-hours"
              type="text"
              className="input"
              style={{ padding: '9px 12px', fontSize: '0.88rem' }}
              placeholder="例如：11:30-14:30, 17:30-21:00 或 18:00-02:00"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
            />
          </div>

          <button
            type="button"
            id="btn-toggle-advanced"
            className="btn btn-ghost btn-sm"
            style={{ justifyContent: 'space-between', width: '100%', padding: '10px 12px', background: 'var(--bg-subtle)' }}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <span>選填進階資訊（區域、必點、評分、公休日、地圖連結）</span>
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showAdvanced && (
            <div className="stack-md card-subtle">
              <div className="field">
                <label htmlFor="input-area" className="field-label">
                  區域／商圈
                </label>
                <input
                  id="input-area"
                  type="text"
                  className="input"
                  placeholder="例如：中山區、公司附近、師大夜市"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="input-must-order" className="field-label">
                  必點菜色
                </label>
                <input
                  id="input-must-order"
                  type="text"
                  className="input"
                  placeholder="例如：招牌排骨飯、柑橘蛤蜊拉麵"
                  value={mustOrder}
                  onChange={(e) => setMustOrder(e.target.value)}
                />
              </div>

              <div className="field">
                <span className="field-label">個人評分</span>
                <div className="row">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className="icon-btn"
                      style={{
                        background:
                          n <= rating
                            ? 'var(--accent-saffron-soft)'
                            : 'var(--bg-surface)',
                        color:
                          n <= rating
                            ? 'var(--accent-saffron)'
                            : 'var(--ink-muted)',
                      }}
                      aria-label={`${n} 顆星`}
                      onClick={() => setRating(rating === n ? 0 : n)}
                    >
                      <Star
                        size={18}
                        fill={n <= rating ? 'currentColor' : 'none'}
                      />
                    </button>
                  ))}
                  {rating > 0 && (
                    <span className="field-hint">{rating} / 5 顆星</span>
                  )}
                </div>
              </div>

              <div className="field">
                <span className="field-label">公休日（抽籤時可自動避開）</span>
                <div className="row-wrap">
                  {DAYS_OF_WEEK.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      className={`chip ${closedDays.includes(d.value) ? 'active' : ''}`}
                      onClick={() => toggleClosedDay(d.value)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <span className="field-label">適合情境</span>
                <div className="row-wrap">
                  {SCENARIOS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`chip chip-warm ${scenarios.includes(s.id) ? 'active' : ''}`}
                      onClick={() => toggleScenario(s.id)}
                    >
                      {s.emoji} {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="input-maps-url" className="field-label">
                  Google Maps 分享連結 <span className="field-hint">（留空會自動依店名搜尋）</span>
                </label>
                <input
                  id="input-maps-url"
                  type="url"
                  className="input"
                  placeholder="https://maps.app.goo.gl/..."
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="input-notes" className="field-label">
                  簡短備註
                </label>
                <textarea
                  id="input-notes"
                  className="textarea"
                  placeholder="例如：現金支付、12 點容易排隊、辣度可調整"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="row" style={{ marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onClose}
            >
              取消
            </button>
            <button
              id="btn-submit-restaurant"
              type="submit"
              className="btn btn-primary"
              style={{ flex: 2 }}
            >
              {initial ? '儲存變更' : '加入口袋名單'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

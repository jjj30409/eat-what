import { MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import {
  searchLocationByQuery,
  type SearchLocationResult,
} from '../utils/maps';

interface LocationSearchBarProps {
  onPickLocation: (lat: number, lng: number, label: string) => void;
  placeholder?: string;
}

export function LocationSearchBar({
  onPickLocation,
  placeholder = '輸入地點或捷運站（如：信義區、公館、逢甲夜市）',
}: LocationSearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchLocationResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setError(null);
    try {
      const items = await searchLocationByQuery(trimmed);
      setResults(items);
      if (items.length === 0) {
        setError(`找不到「${trimmed}」，試試輸入完整地名或行政區`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜尋失敗，請稍後再試');
    } finally {
      setSearching(false);
    }
  };

  const pick = (item: SearchLocationResult) => {
    onPickLocation(item.lat, item.lng, `位置：${item.name}`);
    setResults([]);
    setQuery(item.name);
    setError(null);
  };

  return (
    <div className="stack-sm">
      <form className="row" style={{ gap: 8 }} onSubmit={handleSearch}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search
            size={15}
            color="var(--ink-muted)"
            style={{
              position: 'absolute',
              left: 11,
              top: '50%',
              transform: 'translateY(-50%)',
            }}
          />
          <input
            type="search"
            className="input"
            style={{ padding: '8px 12px 8px 34px', fontSize: '0.86rem' }}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className="btn btn-secondary btn-sm"
          disabled={searching || !query.trim()}
        >
          {searching ? '搜尋中…' : '切換地點'}
        </button>
      </form>

      {error && (
        <div style={{ fontSize: '0.78rem', color: 'var(--accent-crimson)' }}>
          {error}
        </div>
      )}

      {results.length > 0 && (
        <div
          className="card"
          style={{
            padding: 6,
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                width: '100%',
              }}
              onClick={() => pick(item)}
            >
              <MapPin
                size={15}
                color="var(--accent-terracotta)"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>
                  {item.name}
                </div>
                <div
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--ink-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.displayName}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

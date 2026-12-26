import {
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  LocateFixed,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NearbyMap } from '../components/NearbyMap';
import { RADIUS_OPTIONS } from '../data/constants';
import type { NearbyPlace } from '../types';
import {
  buildGoogleMapsNearbyFallbackUrl,
  formatDistance,
} from '../utils/maps';

interface MapPageProps {
  center: { lat: number; lng: number };
  radiusMeters: number;
  places: NearbyPlace[];
  loadingPlaces: boolean;
  error: string | null;
  locationNote: string;
  isPlaceInPocket: (name: string) => boolean;
  onRequestLocation: () => void;
  onSelectPin: (lat: number, lng: number) => void;
  onChangeRadius: (radius: number) => void;
  onRefresh: () => void;
  onSavePlace: (place: NearbyPlace) => void;
}

export function MapPage({
  center,
  radiusMeters,
  places,
  loadingPlaces,
  error,
  locationNote,
  isPlaceInPocket,
  onRequestLocation,
  onSelectPin,
  onChangeRadius,
  onRefresh,
  onSavePlace,
}: MapPageProps) {
  const [selectedPlace, setSelectedPlace] = useState<NearbyPlace | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  // Trigger initial search if empty
  useEffect(() => {
    if (places.length === 0 && !loadingPlaces && !error) {
      onRequestLocation();
    }
  }, [places.length, loadingPlaces, error, onRequestLocation]);

  const categories = Array.from(new Set(places.map((p) => p.category)));
  const visiblePlaces = categoryFilter
    ? places.filter((p) => p.category === categoryFilter)
    : places;

  const googleFallbackUrl = buildGoogleMapsNearbyFallbackUrl(
    center.lat,
    center.lng
  );

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">附近美食探索</h1>
          <p className="page-subtitle">
            點擊或拖曳黑色圖釘可自由探索任何區域，免 API Key 免費使用
          </p>
        </div>
        <button
          id="btn-locate-me"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onRequestLocation}
          disabled={loadingPlaces}
        >
          <LocateFixed size={15} />
          我的位置
        </button>
      </div>

      {/* Radius & status bar */}
      <div className="card-subtle stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            {locationNote}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRefresh}
            disabled={loadingPlaces}
          >
            <RefreshCw size={14} />
            重新搜尋
          </button>
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="row-wrap">
            {RADIUS_OPTIONS.map((r) => (
              <button
                key={r.value}
                id={`radius-${r.value}`}
                type="button"
                className={`chip ${radiusMeters === r.value ? 'active' : ''}`}
                style={{ padding: '5px 11px', fontSize: '0.8rem' }}
                onClick={() => onChangeRadius(r.value)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <a
            href={googleFallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-soft btn-sm"
          >
            <ExternalLink size={14} />
            用 Google Maps 搜此區
          </a>
        </div>
      </div>

      {/* Interactive Leaflet Map */}
      <NearbyMap
        center={center}
        radiusMeters={radiusMeters}
        places={visiblePlaces}
        selectedPlaceId={selectedPlace?.id ?? null}
        onSelectPlace={setSelectedPlace}
        onChangePin={(lat, lng) => {
          setSelectedPlace(null);
          onSelectPin(lat, lng);
        }}
      />

      {/* Selected place highlight card */}
      {selectedPlace && (
        <div
          className="card stack-sm"
          style={{ borderColor: 'var(--accent-terracotta)' }}
        >
          <div className="row-between">
            <div>
              <h2 className="restaurant-name">{selectedPlace.name}</h2>
              <div className="row-wrap" style={{ marginTop: 6 }}>
                <span className="tag">{selectedPlace.category}</span>
                <span className="tag tag-distance">
                  <MapPin size={12} />
                  約 {formatDistance(selectedPlace.distanceMeters)}
                </span>
              </div>
            </div>
          </div>

          {selectedPlace.address && (
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              地址：{selectedPlace.address}
            </div>
          )}
          {selectedPlace.openingHours && (
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              OSM 營業時間：{selectedPlace.openingHours}
            </div>
          )}

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSavePlace(selectedPlace)}
              disabled={isPlaceInPocket(selectedPlace.name)}
            >
              {isPlaceInPocket(selectedPlace.name) ? (
                <>
                  <BookmarkCheck size={15} />
                  已在口袋名單
                </>
              ) : (
                <>
                  <BookmarkPlus size={15} />
                  一鍵收藏進口袋名單
                </>
              )}
            </button>
            <a
              href={selectedPlace.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <ExternalLink size={14} />
              Google Maps 看評價與導航
            </a>
          </div>
        </div>
      )}

      {/* Category Filter */}
      {categories.length > 1 && (
        <div className="h-scroll" aria-label="附近分類篩選">
          <button
            type="button"
            className={`chip ${categoryFilter === null ? 'active' : ''}`}
            onClick={() => setCategoryFilter(null)}
          >
            全部 ({places.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() =>
                setCategoryFilter(categoryFilter === cat ? null : cat)
              }
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Error or Loading or List */}
      {error && (
        <div className="card-subtle stack-sm">
          <div style={{ color: 'var(--accent-crimson)', fontSize: '0.88rem' }}>
            {error}
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onRefresh}
            >
              再試一次
            </button>
            <a
              href={googleFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-sm"
            >
              <ExternalLink size={14} />
              改用 Google Maps 看附近餐廳
            </a>
          </div>
        </div>
      )}

      {loadingPlaces ? (
        <div className="empty-state">
          <div className="empty-title">正在探索附近餐廳…</div>
          <p className="empty-desc">
            正在從 OpenStreetMap 撈取方圓 {formatDistance(radiusMeters)} 內的餐飲店家
          </p>
        </div>
      ) : visiblePlaces.length === 0 && !error ? (
        <div className="empty-state">
          <div className="empty-title">這個範圍內暫時找不到標記店家</div>
          <p className="empty-desc">
            試試把搜尋半徑調大到 1km / 2km，或直接使用 Google Maps 搜尋這個位置。
          </p>
          <a
            href={googleFallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
          >
            <ExternalLink size={14} />
            在 Google Maps 搜尋此區
          </a>
        </div>
      ) : (
        <div className="stack-sm">
          <div className="section-label">
            附近找到 {visiblePlaces.length} 家（依距離排序）
          </div>
          {visiblePlaces.map((place) => {
            const saved = isPlaceInPocket(place.name);
            return (
              <article
                key={place.id}
                className="restaurant-card"
                onClick={() => setSelectedPlace(place)}
                style={{
                  cursor: 'pointer',
                  borderColor:
                    selectedPlace?.id === place.id
                      ? 'var(--accent-terracotta)'
                      : undefined,
                }}
              >
                <div className="row-between">
                  <h3 className="restaurant-name">{place.name}</h3>
                  <span className="tag tag-distance">
                    {formatDistance(place.distanceMeters)}
                  </span>
                </div>

                <div className="row-wrap">
                  <span className="tag">{place.category}</span>
                  {place.address && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      {place.address}
                    </span>
                  )}
                </div>

                <div
                  className="row-wrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className={`btn btn-sm ${saved ? 'btn-ghost' : 'btn-soft'}`}
                    disabled={saved}
                    onClick={() => onSavePlace(place)}
                  >
                    {saved ? (
                      <>
                        <BookmarkCheck size={14} />
                        已收藏
                      </>
                    ) : (
                      <>
                        <BookmarkPlus size={14} />
                        加入口袋名單
                      </>
                    )}
                  </button>
                  <a
                    href={place.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    <ExternalLink size={14} />
                    Google Maps
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

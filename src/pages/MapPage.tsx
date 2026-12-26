import {
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  LocateFixed,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LocationSearchBar } from '../components/LocationSearchBar';
import { NearbyMap } from '../components/NearbyMap';
import { OpenStatusBadge } from '../components/OpenStatusBadge';
import { RADIUS_OPTIONS } from '../data/constants';
import type { NearbyPlace } from '../types';
import {
  buildGoogleMapsNearbyFallbackUrl,
  formatDistance,
} from '../utils/maps';
import { evaluateOpeningStatus } from '../utils/openingHours';

interface MapPageProps {
  center: { lat: number; lng: number };
  radiusMeters: number;
  places: NearbyPlace[];
  loadingPlaces: boolean;
  isLocating: boolean;
  error: string | null;
  locationNote: string;
  locationHelp: string | null;
  isPlaceInPocket: (name: string) => boolean;
  onEnsureNearbyLoaded: () => void;
  onRequestLocation: () => void;
  onSelectPin: (lat: number, lng: number, label?: string) => void;
  onChangeRadius: (radius: number) => void;
  onRefresh: () => void;
  onSavePlace: (place: NearbyPlace) => void;
}

export function MapPage({
  center,
  radiusMeters,
  places,
  loadingPlaces,
  isLocating,
  error,
  locationNote,
  locationHelp,
  isPlaceInPocket,
  onEnsureNearbyLoaded,
  onRequestLocation,
  onSelectPin,
  onChangeRadius,
  onRefresh,
  onSavePlace,
}: MapPageProps) {
  const [selectedPlace, setSelectedPlace] = useState<NearbyPlace | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);

  // Trigger initial nearby load at most once
  useEffect(() => {
    onEnsureNearbyLoaded();
  }, [onEnsureNearbyLoaded]);

  const placesWithStatus = useMemo(
    () =>
      places.map((place) => ({
        place,
        openStatus: evaluateOpeningStatus({ openingHours: place.openingHours }),
      })),
    [places]
  );

  const categories = Array.from(new Set(places.map((p) => p.category)));
  const visibleItems = placesWithStatus.filter(({ place, openStatus }) => {
    if (categoryFilter && place.category !== categoryFilter) return false;
    if (onlyOpenNow && openStatus.status !== 'open') return false;
    return true;
  });

  const visiblePlaces = visibleItems.map((i) => i.place);
  const selectedStatus = selectedPlace
    ? evaluateOpeningStatus({ openingHours: selectedPlace.openingHours })
    : null;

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
            定位、輸入地名或點擊／拖曳黑色圖釘皆可探索周邊餐廳
          </p>
        </div>
        <button
          id="btn-locate-me"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onRequestLocation}
          disabled={isLocating}
        >
          <LocateFixed size={15} />
          {isLocating ? '定位中…' : '定位我的位置'}
        </button>
      </div>

      {/* Location search & radius status bar */}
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

        {locationHelp && (
          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
            💡 {locationHelp}
          </div>
        )}

        <LocationSearchBar
          onPickLocation={(lat, lng, label) => {
            setSelectedPlace(null);
            onSelectPin(lat, lng, label);
          }}
        />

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
        onChangePin={(lat, lng, label) => {
          setSelectedPlace(null);
          onSelectPin(lat, lng, label);
        }}
      />

      {/* Selected place highlight card */}
      {selectedPlace && selectedStatus && (
        <div
          className="card stack-sm"
          style={{ borderColor: 'var(--accent-terracotta)' }}
        >
          <div className="row-between">
            <div>
              <h2 className="restaurant-name">{selectedPlace.name}</h2>
              <div className="row-wrap" style={{ marginTop: 6 }}>
                <OpenStatusBadge status={selectedStatus} />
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
              Google Maps 確認營業與導航
            </a>
          </div>
        </div>
      )}

      {/* Category & Open Filter */}
      {places.length > 0 && (
        <div className="h-scroll" aria-label="附近篩選">
          <button
            id="btn-map-only-open"
            type="button"
            className={`chip chip-warm ${onlyOpenNow ? 'active' : ''}`}
            onClick={() => setOnlyOpenNow((v) => !v)}
          >
            只看確定營業中
          </button>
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
      ) : visibleItems.length === 0 && !error ? (
        <div className="empty-state">
          <div className="empty-title">
            {onlyOpenNow
              ? '目前沒有 OSM 標示營業中的店家'
              : '這個範圍內暫時找不到標記店家'}
          </div>
          <p className="empty-desc">
            {onlyOpenNow
              ? '部分 OpenStreetMap 店家未填寫營業時間，可取消「只看確定營業中」或改用 Google Maps 查詢。'
              : '試試把搜尋半徑調大到 1km / 2km，或直接使用 Google Maps 搜尋這個位置。'}
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            {onlyOpenNow && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setOnlyOpenNow(false)}
              >
                顯示全部附近店家
              </button>
            )}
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
        </div>
      ) : (
        <div className="stack-sm">
          <div className="section-label">
            附近找到 {visibleItems.length} 家（依距離排序）
          </div>
          {visibleItems.map(({ place, openStatus }) => {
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
                  <OpenStatusBadge status={openStatus} compact />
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

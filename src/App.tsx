import { useCallback, useEffect, useRef, useState } from 'react';
import { AddRestaurantSheet } from './components/AddRestaurantSheet';
import { BottomNav, TopHeader } from './components/BottomNav';
import { Toast } from './components/Toast';
import { useAppState } from './hooks/useAppState';
import { useNearbyPlaces } from './hooks/useNearbyPlaces';
import { DrawPage } from './pages/DrawPage';
import { HistoryPage } from './pages/HistoryPage';
import { MapPage } from './pages/MapPage';
import { PocketPage } from './pages/PocketPage';
import type { DrawCandidate, NavTab, NearbyPlace, Restaurant } from './types';
import { buildGoogleMapsSearchUrl } from './utils/maps';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('draw');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingRestaurant, setEditingRestaurant] = useState<Restaurant | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const app = useAppState();
  const nearby = useNearbyPlaces(app.settings.defaultRadiusMeters);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const openAddSheet = () => {
    setEditingRestaurant(null);
    setSheetOpen(true);
  };

  const openEditSheet = (restaurant: Restaurant) => {
    setEditingRestaurant(restaurant);
    setSheetOpen(true);
  };

  const handleSubmitRestaurant = (data: Omit<Restaurant, 'id' | 'createdAt'>) => {
    if (editingRestaurant) {
      app.updateRestaurant(editingRestaurant.id, data);
      notify(`已更新「${data.name}」`);
    } else {
      app.addRestaurant(data);
      notify(`已加入口袋名單：「${data.name}」`);
    }
  };

  const handleSaveNearbyPlace = (place: NearbyPlace) => {
    const result = app.saveNearbyToPocket(place);
    if (result.saved) {
      notify(`已收藏「${place.name}」到口袋名單`);
    } else {
      notify(`「${place.name}」已經在你的口袋名單裡了`);
    }
  };

  const handleSaveNearbyCandidate = (candidate: DrawCandidate) => {
    if (!candidate.nearbyPlace) return;
    handleSaveNearbyPlace(candidate.nearbyPlace);
  };

  const handleCheckIn = (candidate: DrawCandidate) => {
    app.recordCheckIn(candidate);
    notify(`已打卡「${candidate.name}」！祝你用餐愉快`);
  };

  const handleShareRestaurant = async (restaurant: Restaurant) => {
    const url = buildGoogleMapsSearchUrl(restaurant.name, {
      area: restaurant.area,
      lat: restaurant.lat,
      lng: restaurant.lng,
      mapsUrl: restaurant.mapsUrl,
    });
    const text = [
      `推薦你一家口袋名單：${restaurant.name}`,
      restaurant.mustOrder ? `必點：${restaurant.mustOrder}` : null,
      restaurant.area ? `區域：${restaurant.area}` : null,
      url,
    ]
      .filter(Boolean)
      .join('\n');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: restaurant.name, text, url });
        return;
      } catch {
        // User cancelled or share unavailable; fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      notify(`已複製「${restaurant.name}」分享資訊`);
    } catch {
      notify('無法自動複製，請直接點 Google Maps 連結分享');
    }
  };

  return (
    <div className="app-shell">
      <TopHeader
        activeTab={activeTab}
        onSelect={setActiveTab}
        pocketCount={app.restaurants.length}
      />

      <main className="main-content">
        {activeTab === 'draw' && (
          <DrawPage
            restaurants={app.restaurants}
            checkIns={app.checkIns}
            settings={app.settings}
            nearbyPlaces={nearby.places}
            loadingNearby={nearby.loadingPlaces}
            isLocating={nearby.isLocating}
            nearbyError={nearby.error}
            radiusMeters={nearby.radiusMeters}
            locationNote={nearby.locationNote}
            locationHelp={nearby.locationHelp}
            hasUserLocation={nearby.hasUserLocation}
            isPlaceInPocket={app.isPlaceInPocket}
            onEnsureNearbyLoaded={nearby.ensureInitialLoaded}
            onRequestLocation={nearby.requestLocation}
            onSelectLocation={nearby.selectPinLocation}
            onChangeRadius={(r) => {
              nearby.changeRadius(r);
              app.updateSettings({ defaultRadiusMeters: r });
            }}
            onCheckIn={handleCheckIn}
            onSaveNearby={handleSaveNearbyCandidate}
            onOpenAddSheet={openAddSheet}
            onLoadDemo={() => {
              const count = app.loadDemoData();
              notify(`已載入 ${count} 筆示範餐廳，快試抽一籤吧！`);
            }}
            onGoToMap={() => setActiveTab('map')}
          />
        )}

        {activeTab === 'map' && (
          <MapPage
            center={nearby.center}
            radiusMeters={nearby.radiusMeters}
            places={nearby.places}
            loadingPlaces={nearby.loadingPlaces}
            isLocating={nearby.isLocating}
            error={nearby.error}
            locationNote={nearby.locationNote}
            locationHelp={nearby.locationHelp}
            isPlaceInPocket={app.isPlaceInPocket}
            onEnsureNearbyLoaded={nearby.ensureInitialLoaded}
            onRequestLocation={nearby.requestLocation}
            onSelectPin={nearby.selectPinLocation}
            onChangeRadius={(r) => {
              nearby.changeRadius(r);
              app.updateSettings({ defaultRadiusMeters: r });
            }}
            onRefresh={nearby.refreshNearby}
            onSavePlace={handleSaveNearbyPlace}
          />
        )}

        {activeTab === 'pocket' && (
          <PocketPage
            restaurants={app.restaurants}
            checkIns={app.checkIns}
            hasDemoData={app.hasDemoData}
            onAddNew={openAddSheet}
            onEdit={openEditSheet}
            onDelete={(item) => {
              app.deleteRestaurant(item.id);
              notify(`已移除「${item.name}」`);
            }}
            onLoadDemo={() => {
              const count = app.loadDemoData();
              notify(`已載入 ${count} 筆示範餐廳`);
            }}
            onClearDemo={() => {
              app.clearDemoData();
              notify('已清空所有示範餐廳');
            }}
            onShare={handleShareRestaurant}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPage
            checkIns={app.checkIns}
            settings={app.settings}
            restaurantCount={app.restaurants.length}
            onDeleteCheckIn={(id) => {
              app.deleteCheckIn(id);
              notify('已刪除打卡紀錄');
            }}
            onUpdateSettings={(patch) => {
              app.updateSettings(patch);
              notify('已儲存抽籤設定');
            }}
            onExportJson={app.exportBackupJson}
            onImportJson={(raw, mode) => {
              const res = app.importBackupJson(raw, mode);
              notify(
                mode === 'replace'
                  ? `已還原 ${res.restaurantCount} 家餐廳與 ${res.checkInCount} 筆紀錄`
                  : `已合併新增 ${res.restaurantCount} 家餐廳與 ${res.checkInCount} 筆紀錄`
              );
            }}
            onNotify={notify}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelect={setActiveTab}
        pocketCount={app.restaurants.length}
      />

      {sheetOpen && (
        <AddRestaurantSheet
          initial={editingRestaurant}
          onClose={() => setSheetOpen(false)}
          onSubmit={handleSubmitRestaurant}
        />
      )}

      <Toast message={toastMessage} />
    </div>
  );
}

export default App;

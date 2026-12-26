import { BookMarked, Compass, Dices, History } from 'lucide-react';
import type { NavTab } from '../types';

interface NavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  pocketCount: number;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Dices }[] = [
  { id: 'draw', label: '抽籤', icon: Dices },
  { id: 'map', label: '附近地圖', icon: Compass },
  { id: 'pocket', label: '口袋名單', icon: BookMarked },
  { id: 'history', label: '紀錄設定', icon: History },
];

export function TopHeader({ activeTab, onSelect, pocketCount }: NavProps) {
  return (
    <header className="top-header">
      <div className="top-header-inner">
        <div className="brand-mark">
          <img
            src="./icon-192.png"
            alt="覓食籤"
            className="brand-icon"
          />
          <div>
            <div className="brand-title">覓食籤</div>
            <div className="brand-subtitle">今天吃什麼，交給命運與口袋名單</div>
          </div>
        </div>

        <nav className="desktop-nav" aria-label="主導覽">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={`desktop-nav-${id}`}
              type="button"
              className={`desktop-nav-btn ${activeTab === id ? 'active' : ''}`}
              onClick={() => onSelect(id)}
            >
              <Icon size={17} />
              <span>{label}</span>
              {id === 'pocket' && pocketCount > 0 && (
                <span className="tag" style={{ padding: '1px 7px' }}>
                  {pocketCount}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function BottomNav({ activeTab, onSelect, pocketCount }: NavProps) {
  return (
    <nav className="bottom-nav" aria-label="手機底部導覽">
      <div className="bottom-nav-inner">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={`mobile-nav-${id}`}
            type="button"
            className={`bottom-nav-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => onSelect(id)}
          >
            <Icon size={21} strokeWidth={activeTab === id ? 2.3 : 1.9} />
            <span>
              {label}
              {id === 'pocket' && pocketCount > 0 ? ` (${pocketCount})` : ''}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}

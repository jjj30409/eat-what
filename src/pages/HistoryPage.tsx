import {
  Copy,
  Download,
  History,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { AVOID_DAYS_OPTIONS, PRICE_TIERS } from '../data/constants';
import type { AppSettings, CheckInRecord } from '../types';

interface HistoryPageProps {
  checkIns: CheckInRecord[];
  settings: AppSettings;
  restaurantCount: number;
  onDeleteCheckIn: (id: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportJson: () => string;
  onImportJson: (raw: string, mode: 'merge' | 'replace') => void;
  onNotify: (msg: string) => void;
}

export function HistoryPage({
  checkIns,
  settings,
  restaurantCount,
  onDeleteCheckIn,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onNotify,
}: HistoryPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);

  const handleDownloadBackup = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `eat-what-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已下載 JSON 備份檔案');
  };

  const handleCopyBackup = async () => {
    try {
      await navigator.clipboard.writeText(onExportJson());
      onNotify('已複製備份 JSON 到剪貼簿');
    } catch {
      onNotify('複製失敗，請改用下載備份檔');
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''), importMode);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : '匯入失敗');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteImport = () => {
    if (!pasteText.trim()) return;
    try {
      onImportJson(pasteText, importMode);
      setPasteText('');
      setShowPasteBox(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '匯入失敗');
    }
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('zh-TW', {
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">紀錄與備份設定</h1>
          <p className="page-subtitle">
            管理吃過打卡歷史、防重複天數與 JSON 匯出／匯入
          </p>
        </div>
      </div>

      {/* Draw Preferences */}
      <section className="card stack-md" aria-label="抽籤規則設定">
        <div className="row" style={{ fontWeight: 700 }}>
          <Settings2 size={18} color="var(--accent-terracotta)" />
          <span>防重複與抽籤偏好</span>
        </div>

        <div className="field">
          <span className="field-label">自動避開最近幾天吃過的店家</span>
          <div className="row-wrap">
            {AVOID_DAYS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                id={`avoid-days-${opt.value}`}
                type="button"
                className={`chip chip-warm ${
                  settings.avoidRecentDays === opt.value ? 'active' : ''
                }`}
                onClick={() =>
                  onUpdateSettings({ avoidRecentDays: opt.value })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">預設當下營業狀態過濾</span>
          <div className="row-wrap">
            {(
              [
                { value: 'exclude_closed', label: '排除確定休息中（預設）' },
                { value: 'open_only', label: '嚴格：只抽營業中' },
                { value: 'all', label: '不限時段' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                id={`default-open-mode-${opt.value}`}
                type="button"
                className={`chip chip-warm ${
                  settings.openFilterMode === opt.value ? 'active' : ''
                }`}
                onClick={() => onUpdateSettings({ openFilterMode: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="field-hint">
            會依當下時間自動判斷 OpenStreetMap 與口袋名單的營業時段、午休與公休日
          </span>
        </div>
      </section>

      {/* JSON Backup & Restore */}
      <section className="card stack-md" aria-label="資料備份與匯入">
        <div>
          <div className="row" style={{ fontWeight: 700 }}>
            <Download size={18} color="var(--accent-terracotta)" />
            <span>JSON 備份與名單分享</span>
          </div>
          <p
            style={{
              margin: '4px 0 0',
              fontSize: '0.82rem',
              color: 'var(--ink-secondary)',
            }}
          >
            目前共有 {restaurantCount} 家口袋餐廳、{checkIns.length} 筆吃過紀錄。資料僅存在你的瀏覽器本機，換手機前記得下載備份。
          </p>
        </div>

        <div className="row-wrap">
          <button
            id="btn-export-json"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleDownloadBackup}
          >
            <Download size={15} />
            下載 JSON 備份檔
          </button>
          <button
            id="btn-copy-json"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopyBackup}
          >
            <Copy size={15} />
            複製 JSON
          </button>
        </div>

        <div className="divider" />

        <div className="stack-sm">
          <div className="field-label">匯入備份或朋友的口袋名單</div>
          <div className="row-wrap">
            <button
              type="button"
              className={`chip ${importMode === 'merge' ? 'active' : ''}`}
              onClick={() => setImportMode('merge')}
            >
              合併新增（保留現有）
            </button>
            <button
              type="button"
              className={`chip ${importMode === 'replace' ? 'active' : ''}`}
              onClick={() => setImportMode('replace')}
            >
              完全還原覆蓋
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleFileImport}
          />

          <div className="row-wrap">
            <button
              id="btn-import-file"
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              選擇 .json 檔案匯入
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowPasteBox((v) => !v)}
            >
              {showPasteBox ? '收合貼上區' : '或貼上 JSON 文字'}
            </button>
          </div>

          {showPasteBox && (
            <div className="stack-sm">
              <textarea
                className="textarea"
                placeholder="將備份 JSON 貼在這裡…"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={handlePasteImport}
              >
                確認匯入
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Check-in History */}
      <section className="stack-sm" aria-label="吃過打卡紀錄">
        <div className="row" style={{ fontWeight: 700 }}>
          <History size={18} color="var(--accent-terracotta)" />
          <span>吃過打卡紀錄（{checkIns.length}）</span>
        </div>

        {checkIns.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">還沒有打卡紀錄</div>
            <p className="empty-desc">
              抽中餐廳後按下「就吃這家！」，這裡就會記下你的美食足跡，抽籤時也能自動避開剛吃過的店。
            </p>
          </div>
        ) : (
          checkIns.map((record) => (
            <article key={record.id} className="restaurant-card">
              <div className="row-between">
                <div>
                  <h3 className="restaurant-name">{record.restaurantName}</h3>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--ink-muted)',
                      marginTop: 2,
                    }}
                  >
                    {formatDate(record.eatenAt)}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="刪除此筆紀錄"
                  onClick={() => onDeleteCheckIn(record.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="row-wrap">
                <span className="tag">
                  {record.source === 'nearby' ? '附近探索' : '口袋名單'}
                </span>
                {record.category && <span className="tag">{record.category}</span>}
                {record.priceTier && (
                  <span className="tag tag-price">
                    {PRICE_TIERS[record.priceTier].symbol}
                  </span>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

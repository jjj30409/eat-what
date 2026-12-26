import {
  AlertCircle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Clock,
  Dices,
  ExternalLink,
  MapPin,
  RotateCcw,
  Star,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PRICE_TIERS } from '../data/constants';
import type { DrawCandidate, OpenFilterMode } from '../types';
import { formatDistance } from '../utils/maps';
import { OpenStatusBadge } from './OpenStatusBadge';

interface SlotMachineProps {
  candidates: DrawCandidate[];
  winner: DrawCandidate | null;
  isWinnerInPocket: boolean;
  isLoadingPool: boolean;
  skippedCount: number;
  openFilterMode: OpenFilterMode;
  relaxedCandidateCount: number;
  onRelaxToExcludeClosed: () => void;
  onSpinResult: (picked: DrawCandidate) => void;
  onEatThis: (winner: DrawCandidate) => void;
  onSkipAndRedraw: (winner: DrawCandidate) => void;
  onSaveNearby: (winner: DrawCandidate) => void;
  onResetSkips: () => void;
}

export function SlotMachine({
  candidates,
  winner,
  isWinnerInPocket,
  isLoadingPool,
  skippedCount,
  openFilterMode,
  relaxedCandidateCount,
  onRelaxToExcludeClosed,
  onSpinResult,
  onEatThis,
  onSkipAndRedraw,
  onSaveNearby,
  onResetSkips,
}: SlotMachineProps) {
  const [spinning, setSpinning] = useState(false);
  const [rollingName, setRollingName] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const startSpin = (pool: DrawCandidate[]) => {
    if (pool.length === 0 || spinning) return;

    if (pool.length === 1) {
      onSpinResult(pool[0]);
      return;
    }

    setSpinning(true);
    const totalTicks = 14;
    let tick = 0;

    const runStep = () => {
      const preview = pool[Math.floor(Math.random() * pool.length)];
      setRollingName(preview.name);
      tick += 1;

      if (tick >= totalTicks) {
        const finalPick = pool[Math.floor(Math.random() * pool.length)];
        setSpinning(false);
        setRollingName(null);
        onSpinResult(finalPick);
        return;
      }

      const delay = 55 + tick * 12;
      timerRef.current = window.setTimeout(runStep, delay);
    };

    runStep();
  };

  const handleSkip = () => {
    if (!winner) return;
    const remaining = candidates.filter((c) => c.id !== winner.id);
    onSkipAndRedraw(winner);
    if (remaining.length > 0) {
      startSpin(remaining);
    }
  };

  const displayTitle = spinning
    ? rollingName ?? '抽選中…'
    : winner
      ? winner.name
      : isLoadingPool
        ? '正在搜尋附近餐廳…'
        : candidates.length > 0
          ? '準備好抽一籤了嗎？'
          : openFilterMode === 'open_only'
            ? '目前沒有確定營業中的候選'
            : '目前沒有符合條件的店家';

  const openCount = candidates.filter((c) => c.openStatus.status === 'open').length;

  const renderAdvisory = (item: DrawCandidate) => {
    const st = item.openStatus;
    if (st.status === 'open' && !st.closingSoon) {
      return (
        <div className="open-advisory open-advisory-open" id="winner-open-advisory">
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            依營業時間判斷<strong>目前營業中</strong>（{st.label}）；出發前仍可點 Google Maps 確認是否有臨時公休。
          </span>
        </div>
      );
    }
    if (st.status === 'open' && st.closingSoon) {
      return (
        <div className="open-advisory open-advisory-closing" id="winner-open-advisory">
          <Clock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>{st.label}</strong>
            {st.detail ? `（${st.detail}）` : ''}，建議先確認最後點餐時間，或改抽下一家。
          </span>
        </div>
      );
    }
    if (st.status === 'closed') {
      return (
        <div className="open-advisory open-advisory-closed" id="winner-open-advisory">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            目前判斷為<strong>{st.label}</strong>（因你目前選擇「不限時段」模式）。
          </span>
        </div>
      );
    }
    return (
      <div className="open-advisory open-advisory-unknown" id="winner-open-advisory">
        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          此店家尚未登錄營業時間，建議點下方按鈕至 <strong>Google Maps</strong> 確認當下是否營業。
        </span>
      </div>
    );
  };

  return (
    <section className="slot-stage" aria-label="拉霸抽籤區">
      <div
        className={`slot-window ${spinning ? 'spinning' : ''} ${
          !spinning && winner ? 'revealed' : ''
        }`}
      >
        <div className="slot-kicker">
          {spinning
            ? '正在為你挑選…'
            : winner
              ? winner.source === 'nearby'
                ? '附近探索抽中'
                : '今日命定之選'
              : `候選池共 ${candidates.length} 家${
                  openCount > 0 ? `（含 ${openCount} 家確定營業中）` : ''
                }`}
        </div>

        <h2 className="slot-name" id="slot-result-name">
          {displayTitle}
        </h2>

        {!spinning && winner && (
          <div className="slot-meta">
            <OpenStatusBadge status={winner.openStatus} />
            {winner.categories.map((cat) => (
              <span key={cat} className="tag">
                {cat}
              </span>
            ))}
            {winner.priceTier && (
              <span className="tag tag-price">
                {PRICE_TIERS[winner.priceTier].symbol}{' '}
                {PRICE_TIERS[winner.priceTier].label}
              </span>
            )}
            {typeof winner.distanceMeters === 'number' && (
              <span className="tag tag-distance">
                <MapPin size={12} />
                {formatDistance(winner.distanceMeters)}
              </span>
            )}
            {winner.rating && (
              <span className="tag">
                <Star size={12} fill="currentColor" />
                {winner.rating}.0
              </span>
            )}
          </div>
        )}
      </div>

      {!spinning && winner && renderAdvisory(winner)}

      {!spinning &&
        winner &&
        (winner.mustOrder || winner.area || winner.notes || winner.openingHours) && (
          <div className="slot-details">
            {winner.openingHours && (
              <div>
                <strong>營業時間：</strong>
                {winner.openingHours}
              </div>
            )}
            {winner.mustOrder && (
              <div>
                <strong>必點推薦：</strong>
                {winner.mustOrder}
              </div>
            )}
            {winner.area && (
              <div>
                <strong>地點／區域：</strong>
                {winner.area}
              </div>
            )}
            {winner.notes && (
              <div>
                <strong>備註：</strong>
                {winner.notes}
              </div>
            )}
          </div>
        )}

      {!spinning && winner ? (
        <div className="stack-sm">
          <div className="slot-actions">
            <button
              id="btn-eat-this"
              type="button"
              className="btn btn-primary"
              onClick={() => onEatThis(winner)}
            >
              <Check size={17} />
              就吃這家！
            </button>
            <button
              id="btn-skip-redraw"
              type="button"
              className="btn btn-secondary"
              onClick={handleSkip}
              disabled={candidates.length <= 1}
            >
              <RotateCcw size={16} />
              跳過重抽
            </button>
          </div>

          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <a
              id="link-google-maps-winner"
              href={winner.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`btn btn-sm ${
                winner.openStatus.status === 'unknown' ? 'btn-herb' : 'btn-soft'
              }`}
            >
              <ExternalLink size={15} />
              {winner.openStatus.status === 'unknown'
                ? '去 Google Maps 確認是否營業'
                : '在 Google Maps 看評價與導航'}
            </a>

            {winner.source === 'nearby' && (
              <button
                id="btn-save-nearby-winner"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onSaveNearby(winner)}
                disabled={isWinnerInPocket}
              >
                <BookmarkPlus size={15} />
                {isWinnerInPocket ? '已在口袋名單' : '收藏進口袋名單'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="stack-sm">
          <button
            id="btn-draw-now"
            type="button"
            className="btn btn-primary btn-lg"
            disabled={spinning || isLoadingPool || candidates.length === 0}
            onClick={() => startSpin(candidates)}
          >
            <Dices size={20} />
            {spinning
              ? '抽籤中…'
              : candidates.length > 0
                ? '幫我決定！抽一籤'
                : '沒有可抽店家'}
          </button>

          {candidates.length === 0 &&
            openFilterMode === 'open_only' &&
            relaxedCandidateCount > 0 && (
              <button
                id="btn-relax-open-mode"
                type="button"
                className="btn btn-soft btn-sm"
                onClick={onRelaxToExcludeClosed}
              >
                改為「排除休息中」以包含 {relaxedCandidateCount} 家未填營業時間的店
              </button>
            )}

          {skippedCount > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onResetSkips}
            >
              已略過 {skippedCount} 家，點此重置本輪略過名單
            </button>
          )}
        </div>
      )}
    </section>
  );
}

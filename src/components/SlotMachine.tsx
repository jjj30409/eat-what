import {
  BookmarkPlus,
  Check,
  Dices,
  ExternalLink,
  MapPin,
  RotateCcw,
  Star,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PRICE_TIERS } from '../data/constants';
import type { DrawCandidate } from '../types';
import { formatDistance } from '../utils/maps';

interface SlotMachineProps {
  candidates: DrawCandidate[];
  winner: DrawCandidate | null;
  isWinnerInPocket: boolean;
  isLoadingPool: boolean;
  skippedCount: number;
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

      // Ease out the interval so the slot machine slows down naturally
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
          : '目前沒有符合條件的店家';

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
              : `候選池共 ${candidates.length} 家`}
        </div>

        <h2 className="slot-name" id="slot-result-name">
          {displayTitle}
        </h2>

        {!spinning && winner && (
          <div className="slot-meta">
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

      {!spinning && winner && (winner.mustOrder || winner.area || winner.notes || winner.openingHours) && (
        <div className="slot-details">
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
          {winner.openingHours && (
            <div>
              <strong>OSM 營業時間：</strong>
              {winner.openingHours}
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
              className="btn btn-soft btn-sm"
            >
              <ExternalLink size={15} />
              在 Google Maps 看營業與導航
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

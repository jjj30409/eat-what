import type { OpenStatusResult } from '../utils/openingHours';

interface OpenStatusBadgeProps {
  status: OpenStatusResult;
  compact?: boolean;
}

export function OpenStatusBadge({ status, compact = false }: OpenStatusBadgeProps) {
  const variant =
    status.status === 'open'
      ? status.closingSoon
        ? 'closing'
        : 'open'
      : status.status === 'closed'
        ? 'closed'
        : 'unknown';

  const shortLabel =
    compact && status.status === 'unknown' ? '待確認營業' : status.label;

  return (
    <span className={`status-badge status-${variant}`} title={status.detail ?? status.label}>
      <span className="status-dot" aria-hidden="true" />
      <span>{shortLabel}</span>
    </span>
  );
}

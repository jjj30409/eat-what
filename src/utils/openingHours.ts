export type OpenStatusKind = 'open' | 'closed' | 'unknown';

export interface OpenStatusResult {
  status: OpenStatusKind;
  closingSoon: boolean;
  label: string;
  detail?: string;
}

const DAY_TOKEN_MAP: Record<string, number> = {
  su: 0,
  sun: 0,
  日: 0,
  週日: 0,
  周日: 0,
  mo: 1,
  mon: 1,
  一: 1,
  週一: 1,
  周一: 1,
  tu: 2,
  tue: 2,
  二: 2,
  週二: 2,
  周二: 2,
  we: 3,
  wed: 3,
  三: 3,
  週三: 3,
  周三: 3,
  th: 4,
  thu: 4,
  四: 4,
  週四: 4,
  周四: 4,
  fr: 5,
  fri: 5,
  五: 5,
  週五: 5,
  周五: 5,
  sa: 6,
  sat: 6,
  六: 6,
  週六: 6,
  周六: 6,
};

interface TimeSpan {
  startMin: number; // 0..1439
  endMin: number; // 1..2880 (values > 1440 indicate past midnight next day)
}

interface ParsedRule {
  days: Set<number> | null; // null means applies to every day
  isOff: boolean;
  spans: TimeSpan[];
}

function formatMinutes(totalMin: number): string {
  const normalized = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseDayToken(raw: string): number | null {
  const key = raw.trim().toLowerCase();
  return key in DAY_TOKEN_MAP ? DAY_TOKEN_MAP[key] : null;
}

function parseDaysPart(raw: string): Set<number> | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const days = new Set<number>();
  const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    // Ignore public holiday tokens gracefully
    if (/^(ph|sh)$/i.test(part)) {
      continue;
    }

    const rangeMatch = part.match(/^([a-z\u4e00-\u9fff]+)\s*[-–—~]\s*([a-z\u4e00-\u9fff]+)$/i);
    if (rangeMatch) {
      const start = parseDayToken(rangeMatch[1]);
      const end = parseDayToken(rangeMatch[2]);
      if (start === null || end === null) return null;
      let cur = start;
      for (let i = 0; i < 7; i += 1) {
        days.add(cur);
        if (cur === end) break;
        cur = (cur + 1) % 7;
      }
    } else {
      const single = parseDayToken(part);
      if (single === null) return null;
      days.add(single);
    }
  }

  return days.size > 0 ? days : null;
}

function parseTimeRanges(raw: string): TimeSpan[] {
  const spans: TimeSpan[] = [];
  const normalized = raw.replace(/[：]/g, ':').replace(/[～~–—]/g, '-');
  const segments = normalized.split(',').map((s) => s.trim()).filter(Boolean);

  for (const seg of segments) {
    const match = seg.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?$/);
    if (!match) continue;
    const sh = Number(match[1]);
    const sm = Number(match[2]);
    const eh = Number(match[3]);
    const em = Number(match[4]);

    if (sh > 24 || sm > 59 || eh > 29 || em > 59) continue;

    const startMin = sh === 24 ? 0 : sh * 60 + sm;
    let endMin = eh * 60 + em;
    if (endMin <= startMin) {
      // Overnight span, e.g. 18:00-02:00 -> 1080..1560
      endMin += 1440;
    }
    spans.push({ startMin, endMin });
  }

  return spans;
}

function parseOpeningHoursRules(expression: string): {
  is247: boolean;
  rules: ParsedRule[];
} {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { is247: false, rules: [] };
  }

  if (/^(24\/7|24\s*小時|24h|00:00\s*[-–—~]\s*24:00)$/i.test(trimmed)) {
    return { is247: true, rules: [] };
  }

  const ruleChunks = trimmed
    .split(/[;；\n]+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const rules: ParsedRule[] = [];

  for (const chunk of ruleChunks) {
    // Skip month-specific or comment-only rules we can't reliably parse
    const cleaned = chunk.replace(/"[^"]*"/g, '').trim();
    if (!cleaned) continue;

    // Check "off" / "closed" rule, e.g. "Mo off" or "Mo,Tu closed"
    const offMatch = cleaned.match(/^(.*?)\b(off|closed)\b$/i);
    if (offMatch) {
      const dayPart = offMatch[1].trim();
      const days = dayPart ? parseDaysPart(dayPart) : null;
      if (days || !dayPart) {
        rules.push({ days, isOff: true, spans: [] });
      }
      continue;
    }

    // Check if chunk starts with a time range directly (e.g. "11:30-14:30, 17:30-21:00")
    if (/^\d{1,2}[:：]\d{2}/.test(cleaned)) {
      const spans = parseTimeRanges(cleaned);
      if (spans.length > 0) {
        rules.push({ days: null, isOff: false, spans });
      }
      continue;
    }

    // Otherwise split into day prefix + time ranges, e.g. "Mo-Fr 11:00-14:30, 17:30-21:00"
    const firstDigitIdx = cleaned.search(/\d{1,2}[:：]\d{2}/);
    if (firstDigitIdx > 0) {
      const dayPart = cleaned.slice(0, firstDigitIdx).trim();
      const timePart = cleaned.slice(firstDigitIdx).trim();
      const days = parseDaysPart(dayPart);
      const spans = parseTimeRanges(timePart);
      if (days && spans.length > 0) {
        rules.push({ days, isOff: false, spans });
      }
    }
  }

  return { is247: false, rules };
}

function getEffectiveSpansForDay(
  rules: ParsedRule[],
  dayOfWeek: number,
  closedDays?: number[]
): { known: boolean; isOff: boolean; spans: TimeSpan[] } {
  if (closedDays && closedDays.includes(dayOfWeek)) {
    return { known: true, isOff: true, spans: [] };
  }

  let matched: ParsedRule | null = null;
  for (const rule of rules) {
    if (rule.days === null || rule.days.has(dayOfWeek)) {
      matched = rule;
    }
  }

  if (!matched) {
    if (rules.length > 0) {
      // Rules were specified for specific days only (e.g. "Mo-Fr 11:00-20:00"),
      // meaning unlisted days are closed per OSM opening_hours spec.
      return { known: true, isOff: true, spans: [] };
    }
    return { known: false, isOff: false, spans: [] };
  }

  return { known: true, isOff: matched.isOff, spans: matched.spans };
}

const CLOSING_SOON_MINUTES = 45;

export function evaluateOpeningStatus(
  options: {
    openingHours?: string;
    closedDays?: number[];
  },
  now: Date = new Date()
): OpenStatusResult {
  const { openingHours, closedDays } = options;
  const today = now.getDay();
  const yesterday = (today + 6) % 7;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const parsed = openingHours
    ? parseOpeningHoursRules(openingHours)
    : { is247: false, rules: [] };

  // Handle 24/7 unless explicitly marked closed today
  if (parsed.is247) {
    if (closedDays && closedDays.includes(today)) {
      return {
        status: 'closed',
        closingSoon: false,
        label: '今日公休',
      };
    }
    return {
      status: 'open',
      closingSoon: false,
      label: '24 小時營業',
    };
  }

  // If no valid opening_hours rules exist, fall back to closedDays check
  if (parsed.rules.length === 0) {
    if (closedDays && closedDays.includes(today)) {
      return {
        status: 'closed',
        closingSoon: false,
        label: '今日公休',
      };
    }
    return {
      status: 'unknown',
      closingSoon: false,
      label: '營業時間待確認',
      detail: openingHours
        ? `原始格式：${openingHours}`
        : '尚未填寫營業時間，建議點 Google Maps 確認',
    };
  }

  // 1. Check overnight spans carried over from yesterday (e.g. 18:00-02:00 at 00:45)
  const yesterdaySchedule = getEffectiveSpansForDay(
    parsed.rules,
    yesterday,
    closedDays
  );
  if (!yesterdaySchedule.isOff) {
    for (const span of yesterdaySchedule.spans) {
      if (span.endMin > 1440) {
        const spilloverEnd = span.endMin - 1440;
        if (nowMinutes < spilloverEnd) {
          const minsLeft = spilloverEnd - nowMinutes;
          const closingSoon = minsLeft <= CLOSING_SOON_MINUTES;
          return {
            status: 'open',
            closingSoon,
            label: closingSoon
              ? `即將打烊（至 ${formatMinutes(spilloverEnd)}）`
              : `營業中（至 ${formatMinutes(spilloverEnd)}）`,
            detail: closingSoon ? `距離打烊剩下約 ${minsLeft} 分鐘` : undefined,
          };
        }
      }
    }
  }

  // 2. Check today's schedule
  const todaySchedule = getEffectiveSpansForDay(parsed.rules, today, closedDays);
  if (!todaySchedule.known) {
    return {
      status: 'unknown',
      closingSoon: false,
      label: '營業時間待確認',
    };
  }

  if (todaySchedule.isOff || todaySchedule.spans.length === 0) {
    return {
      status: 'closed',
      closingSoon: false,
      label: '今日公休',
    };
  }

  const sortedSpans = [...todaySchedule.spans].sort(
    (a, b) => a.startMin - b.startMin
  );

  for (const span of sortedSpans) {
    if (nowMinutes >= span.startMin && nowMinutes < span.endMin) {
      const minsLeft = span.endMin - nowMinutes;
      const closingSoon = minsLeft <= CLOSING_SOON_MINUTES;
      const closeLabel = formatMinutes(span.endMin);
      return {
        status: 'open',
        closingSoon,
        label: closingSoon
          ? `即將打烊（至 ${closeLabel}）`
          : `營業中（至 ${closeLabel}）`,
        detail: closingSoon ? `距離打烊剩下約 ${minsLeft} 分鐘` : undefined,
      };
    }
  }

  // Currently closed — see if there's an upcoming opening time later today
  const nextSpan = sortedSpans.find((span) => span.startMin > nowMinutes);
  if (nextSpan) {
    return {
      status: 'closed',
      closingSoon: false,
      label: `休息中（${formatMinutes(nextSpan.startMin)} 開始）`,
    };
  }

  return {
    status: 'closed',
    closingSoon: false,
    label: '今日已打烊',
  };
}

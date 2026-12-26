import { Expense } from '../types/expense';

export const SEOUL_TZ = 'Asia/Seoul';

/**
 * Formats integer KRW amount with won sign and thousand commas: ₩18,500
 */
export function formatKRW(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `₩${safe.toLocaleString('ko-KR')}`;
}

/**
 * Formats KRW amount in compact M format for charts: ₩14.8M
 */
export function formatCompactKRW(amount: number): string {
  if (amount >= 1_000_000) {
    return `₩${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `₩${Math.round(amount / 1_000)}K`;
  }
  return formatKRW(amount);
}

/**
 * Formats byte count into readable MB/KB string
 */
export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Converts a date string or Date object into YYYY-MM-DD in Asia/Seoul
 */
export function toSeoulDateString(input: string | Date): string {
  if (!input) return '';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  if (
    typeof input === 'string' &&
    /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(input.trim()) &&
    !input.endsWith('Z') &&
    !/[+-]\d{2}:\d{2}$/.test(input.trim())
  ) {
    return input.trim().slice(0, 10);
  }
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SEOUL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Converts a date string or Date object into "YYYY-MM-DD HH:mm" in Asia/Seoul
 */
export function toSeoulDateTimeString(input: string | Date): string {
  if (!input) return '';
  if (
    typeof input === 'string' &&
    /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(input.trim()) &&
    !input.endsWith('Z') &&
    !/[+-]\d{2}:\d{2}$/.test(input.trim())
  ) {
    return input.trim().replace('T', ' ').slice(0, 16);
  }
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SEOUL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hh = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day} ${hh}:${map.minute}`;
}

/**
 * Converts "YYYY-MM-DD HH:mm" (Seoul local) into ISO string with +09:00 offset for Supabase TIMESTAMPTZ
 */
export function seoulDateTimeToIso(value: string): string {
  const clean = value.trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(clean)) {
    return `${clean}:00+09:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(clean)) {
    return `${clean}+09:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return `${clean}T12:00:00+09:00`;
  }
  const d = new Date(value);
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  return new Date().toISOString();
}

/**
 * Returns YYYY-MM in Asia/Seoul for any date string
 */
export function getSeoulYearMonth(input: string | Date): string {
  const dateStr = toSeoulDateString(input);
  return dateStr ? dateStr.slice(0, 7) : '';
}

/**
 * Formats "2026-12" into "2026년 12월"
 */
export function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-');
  return `${y}년 ${Number(m)}월`;
}

/**
 * Returns start and end YYYY-MM-DD bounds for a given YYYY-MM month
 */
export function getMonthBounds(yearMonth: string): { start: string; end: string } {
  const [yStr, mStr] = yearMonth.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${yStr}-${mStr}-01`,
    end: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

/**
 * Returns previous YYYY-MM given a YYYY-MM
 */
export function getPreviousYearMonth(yearMonth: string): string {
  const [yStr, mStr] = yearMonth.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m === 0) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

/**
 * Calculates days elapsed between spent_at and reference date (2026-12-26 in demo or today in Seoul)
 */
export function daysBetweenSeoul(fromStr: string, toStr: string): number {
  const a = toSeoulDateString(fromStr);
  const b = toSeoulDateString(toStr);
  if (!a || !b) return 0;
  const dtA = new Date(`${a}T00:00:00+09:00`).getTime();
  const dtB = new Date(`${b}T00:00:00+09:00`).getTime();
  return Math.max(0, Math.round((dtB - dtA) / (1000 * 60 * 60 * 24)));
}

/**
 * Status label in Korean
 */
export function getStatusLabel(status: Expense['status']): string {
  switch (status) {
    case 'draft':
      return '임시저장';
    case 'pending':
      return '승인대기';
    case 'approved':
      return '승인완료';
    case 'rejected':
      return '반려';
  }
}

/**
 * Escapes CSV cell value
 */
function escapeCsv(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Downloads expense rows as UTF-8 BOM CSV so Korean opens cleanly in Excel
 */
export function downloadExpensesCsv(expenses: Expense[], fileName: string): void {
  const headers = [
    '결제일시',
    '제출자',
    '부서',
    '가맹점명',
    '사업자번호',
    '카테고리',
    '공급가액',
    '부가세',
    '총 금액',
    '상태',
    'AI 신뢰도(%)',
    '메모',
    '반려 사유',
  ];

  const rows = expenses.map((e) => [
    toSeoulDateTimeString(e.spent_at),
    e.user_name || '',
    e.department_name || '',
    e.merchant_name,
    e.business_number,
    e.category_name || '',
    Math.round(e.supply_amount),
    Math.round(e.vat_amount),
    Math.round(e.total_amount),
    getStatusLabel(e.status),
    e.ai_confidence ?? '',
    e.memo,
    e.reject_reason || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Formats integer input string stripping non-digits
 */
export function parseAmountInput(value: string): number {
  const digits = value.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Math.round(Number(digits));
}

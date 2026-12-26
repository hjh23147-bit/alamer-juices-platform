export const STORE_TIMEZONE = 'Asia/Aden';

/**
 * Normalizes Arabic text for forgiving search:
 * - Removes diacritics (tashkeel) and tatweel
 * - Normalizes أ إ آ ٱ -> ا
 * - Normalizes ة -> ه, ى -> ي, ؤ -> و, ئ -> ي
 * - Lowercases Latin letters and collapses whitespace
 */
export function normalizeArabicSearch(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `item-${Date.now()}`;
}

export function formatCurrency(
  amount: number,
  currency: { code?: string; symbol?: string; decimals?: number } = {}
): string {
  const decimals = currency.decimals ?? 0;
  const label = currency.symbol || currency.code || 'YER';
  const formatted = Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${formatted} ${label}`;
}

export function formatDateTimeAden(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ar-YE', {
    timeZone: STORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function getAdenDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: STORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export interface DaySchedule {
  open: string;
  close: string;
  closed: boolean;
}

export interface WorkingHoursConfig {
  mode?: string;
  display_note?: string;
  is_24_hours?: boolean;
  force_closed?: boolean;
  schedule?: Record<string, DaySchedule>;
}

const WEEKDAY_MAP: Record<string, string> = {
  Sat: 'saturday',
  Sun: 'sunday',
  Mon: 'monday',
  Tue: 'tuesday',
  Wed: 'wednesday',
  Thu: 'thursday',
  Fri: 'friday',
};

export function evaluateStoreOpenStatus(
  config: WorkingHoursConfig | null | undefined,
  now: Date = new Date()
): { isOpen: boolean; label: string; detail: string } {
  if (!config) {
    return { isOpen: true, label: 'متاح للطلب', detail: 'مفتوح' };
  }
  if (config.force_closed) {
    return { isOpen: false, label: 'مغلق حالياً', detail: config.display_note || 'المتجر مغلق مؤقتاً' };
  }
  if (config.is_24_hours) {
    return { isOpen: true, label: 'متاح الآن', detail: 'مفتوح 24 ساعة (قابل للتعديل من الإدارة)' };
  }

  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    timeZone: STORE_TIMEZONE,
    weekday: 'short',
  }).format(now);
  const dayKey = WEEKDAY_MAP[weekdayShort] ?? 'saturday';
  const dayRule = config.schedule?.[dayKey];

  if (!dayRule || dayRule.closed) {
    return { isOpen: false, label: 'مغلق اليوم', detail: config.display_note || 'خارج أوقات الدوام' };
  }

  const hmParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: STORE_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  const [nowH = 0, nowM = 0] = hmParts.split(':').map(Number);
  const [openH = 0, openM = 0] = dayRule.open.split(':').map(Number);
  const [closeH = 23, closeM = 59] = dayRule.close.split(':').map(Number);

  const nowMins = nowH * 60 + nowM;
  const openMins = openH * 60 + openM;
  const closeMins = closeH * 60 + closeM;

  const isOpen =
    closeMins >= openMins
      ? nowMins >= openMins && nowMins <= closeMins
      : nowMins >= openMins || nowMins <= closeMins;

  return {
    isOpen,
    label: isOpen ? 'متاح الآن' : 'مغلق حالياً',
    detail: `ساعات اليوم: ${dayRule.open} – ${dayRule.close}`,
  };
}

export function maskPhoneForDisplay(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

/**
 * Prevents CSV formula injection (Excel/LibreOffice DDE payloads starting with =, +, -, @, tab, CR)
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export const ORDER_STATUS_META: Record<
  string,
  { labelAr: string; badgeClass: string }
> = {
  awaiting_whatsapp: {
    labelAr: 'بانتظار تأكيد الكاشير',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  new: {
    labelAr: 'طلب جديد',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
  },
  in_review: {
    labelAr: 'قيد المراجعة',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-300',
  },
  confirmed: {
    labelAr: 'تم التأكيد',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  preparing: {
    labelAr: 'قيد التجهيز',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-300',
  },
  ready: {
    labelAr: 'جاهز للاستلام',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-300',
  },
  out_for_delivery: {
    labelAr: 'خرج للتوصيل',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-300',
  },
  delivered: {
    labelAr: 'تم التسليم',
    badgeClass: 'bg-green-50 text-green-800 border-green-300',
  },
  paid: {
    labelAr: 'تم التحصيل',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-400',
  },
  completed: {
    labelAr: 'مكتمل',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-400',
  },
  cancelled: {
    labelAr: 'ملغي',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
  },
};

export const ORDER_STATUSES = [
  'awaiting_whatsapp',
  'new',
  'in_review',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'delivered',
  'paid',
  'completed',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

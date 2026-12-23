/**
 * Single source of truth for order statuses. The model enum, the API validation
 * and the UI all read from here so they can never drift apart.
 */
export const ORDER_STATUSES = [
  'Kutilmoqda',
  'Tasdiqlandi',
  'Yetkazilmoqda',
  'Yetkazildi',
  'Bekor qilindi',
];

export const DEFAULT_STATUS = 'Kutilmoqda';
export const CANCELLED_STATUS = 'Bekor qilindi';
export const DELIVERED_STATUS = 'Yetkazildi';

// Complete class names: Tailwind only keeps classes it can find in the source.
const STATUS_STYLES = {
  Kutilmoqda: { badge: 'bg-amber-100 text-amber-900', bar: 'bg-amber-400' },
  Tasdiqlandi: { badge: 'bg-sky-100 text-sky-900', bar: 'bg-sky-500' },
  Yetkazilmoqda: { badge: 'bg-indigo-100 text-indigo-900', bar: 'bg-indigo-500' },
  Yetkazildi: { badge: 'bg-teal-100 text-teal-900', bar: 'bg-teal-600' },
  'Bekor qilindi': { badge: 'bg-slate-200 text-slate-700', bar: 'bg-slate-400' },
};

export function getStatusStyle(status) {
  return STATUS_STYLES[status] || STATUS_STYLES['Bekor qilindi'];
}

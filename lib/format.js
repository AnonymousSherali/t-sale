// The grouping and date order used in Uzbekistan: 1 200 000 and 31.12.2026.
const numbers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const dates = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatNumber(value) {
  return numbers.format(Number(value) || 0);
}

export function formatMoney(amount, currency) {
  return `${formatNumber(amount)}\u00a0${currency}`;
}

/** Short amounts for chart labels: 1,2 mln */
export function formatCompact(value) {
  if (value >= 1e9) return `${compact.format(value / 1e9)} mlrd`;
  if (value >= 1e6) return `${compact.format(value / 1e6)} mln`;
  if (value >= 1e3) return `${compact.format(value / 1e3)} ming`;
  return compact.format(value);
}

export function formatDateTime(value) {
  return value ? dates.format(new Date(value)) : '';
}

/** `2026-12-31` to `31.12` */
export function formatDay(isoDate) {
  const [, month, day] = isoDate.split('-');
  return `${day}.${month}`;
}

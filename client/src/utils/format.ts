export function currencySymbol(currency?: string): string {
  if (!currency || currency === 'EUR') return '€';
  if (currency === 'USD') return '$';
  if (currency === 'GBP') return '£';
  return `${currency} `;
}

export function formatCurrency(amount: number, currency?: string, decimals = 2): string {
  const sym = currencySymbol(currency);
  return `${sym}${amount.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

export interface MonthGroup<T> {
  key: string;
  label: string;
  items: T[];
}

/**
 * Groups items chronologically by YYYY-MM using the provided date extractor,
 * preserving the input order within each month group.
 */
export function groupByMonth<T>(
  items: T[],
  getDate: (item: T) => string | number | Date | undefined,
  fallbackLabel = 'Other'
): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  const map = new Map<string, MonthGroup<T>>();

  for (const item of items) {
    const raw = getDate(item);
    const dt = raw instanceof Date ? raw : new Date(raw ?? '');
    const valid = !Number.isNaN(dt.getTime());
    const key = valid ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}` : 'other';
    const label = valid
      ? dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : fallbackLabel;
    let group = map.get(key);
    if (!group) {
      group = { key, label, items: [] };
      map.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }

  return groups;
}

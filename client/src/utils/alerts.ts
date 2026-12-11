import { readStorage, writeStorage } from './storage';

export type AlertCondition = 'ABOVE' | 'BELOW';
export type AlertAssetType = 'STOCK' | 'CRYPTO';

export interface PriceAlert {
  id: string;
  ticker: string;
  name?: string;
  assetType: AlertAssetType;
  condition: AlertCondition;
  targetPrice: number;
  currency: string;
  active: boolean;
  createdAt: number;
}

const ALERTS_STORAGE_KEY = 'p212_price_alerts_v1';

export function loadPriceAlerts(): PriceAlert[] {
  const list = readStorage<PriceAlert[]>(ALERTS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function savePriceAlerts(alerts: PriceAlert[]): void {
  writeStorage(ALERTS_STORAGE_KEY, alerts);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('p212_alerts_changed'));
  }
}

export function addPriceAlert(input: Omit<PriceAlert, 'id' | 'createdAt' | 'active'>): PriceAlert {
  const alerts = loadPriceAlerts();
  const next: PriceAlert = {
    ...input,
    ticker: input.ticker.trim().toUpperCase(),
    id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    active: true,
    createdAt: Date.now()
  };
  savePriceAlerts([next, ...alerts]);
  return next;
}

export function removePriceAlert(id: string): void {
  const alerts = loadPriceAlerts().filter((a) => a.id !== id);
  savePriceAlerts(alerts);
}

export function togglePriceAlert(id: string): void {
  const alerts = loadPriceAlerts().map((a) => (a.id === id ? { ...a, active: !a.active } : a));
  savePriceAlerts(alerts);
}

export function dispatchUnreadNotificationsCount(count: number): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<number>('p212_unread_notifications', { detail: count }));
  }
}

export function countUnreadKnownNotifications(
  positionPrices: Map<string, number>,
  calendarIds: string[],
  dividendIds: string[]
): number {
  const readIds = new Set<string>(readStorage<string[]>('p212_notifications_read', []).map(String));
  const dismissedIds = new Set<string>(readStorage<string[]>('p212_notifications_dismissed', []).map(String));

  const candidateIds: string[] = [];

  for (const al of loadPriceAlerts()) {
    if (!al.active || al.assetType !== 'STOCK') continue;
    const price = positionPrices.get(al.ticker);
    if (typeof price === 'number') {
      const hit = al.condition === 'ABOVE' ? price >= al.targetPrice : price <= al.targetPrice;
      if (hit) candidateIds.push(`custom-alert-${al.id}`);
    }
  }

  for (const id of calendarIds) candidateIds.push(`cal-${id}`);
  for (const id of dividendIds) candidateIds.push(`div-${id}`);

  return candidateIds.filter((id) => !dismissedIds.has(id) && !readIds.has(id)).length;
}

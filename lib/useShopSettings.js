import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

/**
 * Shop-wide display settings (name, currency, low-stock threshold).
 *
 * Fetched once and shared through a module-level cache, so moving between pages
 * doesn't refetch. The settings page pushes saved values in with
 * `updateShopSettingsCache`, so a change shows up everywhere without a reload.
 */
const DEFAULTS = { shopName: '', currency: "so'm", lowStockThreshold: 10 };

let cache = null;
let pending = null;
const listeners = new Set();

export function updateShopSettingsCache(data) {
  cache = {
    shopName: data?.shopName || DEFAULTS.shopName,
    currency: data?.currency || DEFAULTS.currency,
    lowStockThreshold: data?.lowStockThreshold ?? DEFAULTS.lowStockThreshold,
  };
  listeners.forEach((listener) => listener(cache));
}

export default function useShopSettings() {
  const [settings, setSettings] = useState(cache || DEFAULTS);

  useEffect(() => {
    listeners.add(setSettings);
    if (cache) setSettings(cache);
    else {
      pending ??= api('/api/settings')
        .then((response) => updateShopSettingsCache(response.data))
        // Defaults stay in place; the next page that mounts tries again.
        .catch(() => {})
        .finally(() => {
          pending = null;
        });
    }
    return () => {
      listeners.delete(setSettings);
    };
  }, []);

  return settings;
}

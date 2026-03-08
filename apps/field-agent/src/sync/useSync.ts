/**
 * Field Agent sync hook - push pending items when online
 */

import { useEffect, useState, useCallback } from 'react';
import {
  getPendingSyncItems,
  markSynced,
  getOfflineParcels,
} from './db';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export function useSync(token: string | null) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const syncPending = useCallback(async () => {
    if (!token) return;
    const items = getPendingSyncItems();
    setPendingCount(items.length);
    if (items.length === 0) return;

    setIsSyncing(true);
    try {
      for (const item of items) {
        const payload = JSON.parse(item.payload);
        const res = await fetch(`${API_URL}/api/${item.action}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          markSynced('sync_queue', item.id);
        }
      }
      setLastSync(new Date());
      setPendingCount(getPendingSyncItems().length);
    } finally {
      setIsSyncing(false);
    }
  }, [token]);

  useEffect(() => {
    setPendingCount(getPendingSyncItems().length);
  }, []);

  return { syncPending, isSyncing, lastSync, pendingCount };
}

export function useOfflineParcels() {
  const [parcels, setParcels] = useState(getOfflineParcels());

  const refresh = useCallback(() => {
    setParcels(getOfflineParcels());
  }, []);

  return { parcels, refresh };
}

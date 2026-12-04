import { apiGet, getActiveStoreId } from '@/servies/api';
import { OFFLINE_STATUS_EVENT } from '@/lib/offlineCache';

const SNAPSHOT_META_KEY = 'vyapar_offline_snapshot_meta';
const AUTO_SNAPSHOT_TTL_MS = 30 * 60 * 1000; // 30 minutes

let snapshotInFlight = null;

export function getSnapshotMeta() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SNAPSHOT_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSnapshotMeta(meta) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SNAPSHOT_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
  if (window.desktop?.storage?.setMeta) {
    window.desktop.storage.setMeta(meta).catch(() => {});
  }
  window.dispatchEvent(new CustomEvent(OFFLINE_STATUS_EVENT, { detail: { snapshot: meta } }));
}

function extractStoreIds(storesRes, fallbackStoreId) {
  const list =
    storesRes?.data?.stores ||
    storesRes?.stores ||
    (Array.isArray(storesRes?.data) ? storesRes.data : []) ||
    [];
  const ids = list.map((s) => s?._id || s?.id).filter(Boolean);
  if (fallbackStoreId && !ids.includes(fallbackStoreId)) {
    ids.unshift(fallbackStoreId);
  }
  return ids;
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultAnalyticsQuery() {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 29);
  return `startDate=${formatLocalDate(startDate)}&endDate=${formatLocalDate(endDate)}`;
}

function buildStoreEndpoints(storeId) {
  const rangeQs = getDefaultAnalyticsQuery();
  return [
    `/store/${storeId}`,
    `/product/all?storeId=${storeId}`,
    `/buyers/${storeId}`,
    `/buyers/${storeId}/stats`,
    `/sellers/${storeId}`,
    `/sellers/${storeId}/stats`,
    `/purchases/${storeId}`,
    `/purchases/${storeId}/analytics`,
    `/cart/store/${storeId}/history?limit=100&page=1`,
    `/analytics/store/${storeId}/overview`,
    `/analytics/store/${storeId}/summary?${rangeQs}`,
    `/analytics/store/${storeId}/trends?${rangeQs}`,
    `/analytics/store/${storeId}/categories?${rangeQs}`,
    `/analytics/store/${storeId}/products/top?${rangeQs}`,
    `/analytics/store/${storeId}/products/slow-moving?${rangeQs}`,
    `/store/${storeId}/employees`,
    `/store/${storeId}/roles`,
  ];
}

function extractEntityIds(response, listKey) {
  const list =
    response?.data?.[listKey] ||
    response?.[listKey] ||
    (Array.isArray(response?.data) ? response.data : []) ||
    [];
  return list.map((item) => item?._id || item?.id).filter(Boolean);
}

/**
 * Fetch all core cloud data and store it in the local device mirror
 * so the application works in Read-Only Offline Mode when disconnected.
 */
export async function syncCloudSnapshot({ storeId = null, onProgress = null } = {}) {
  if (typeof window === 'undefined' || !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }
  if (!localStorage.getItem('authToken')) {
    return { ok: false, reason: 'unauthenticated' };
  }
  if (snapshotInFlight) return snapshotInFlight;

  snapshotInFlight = (async () => {
    window.dispatchEvent(
      new CustomEvent(OFFLINE_STATUS_EVENT, { detail: { snapshotSyncing: true } })
    );

    let completed = 0;
    let succeeded = 0;

    try {
      // 1. Fetch global user & stores list
      const [profileRes, storesRes] = await Promise.allSettled([
        apiGet('/auth/profile'),
        apiGet('/store/all'),
      ]);

      if (profileRes.status === 'fulfilled') succeeded += 1;
      if (storesRes.status === 'fulfilled') succeeded += 1;

      const activeId = storeId || getActiveStoreId();
      const storeIds = extractStoreIds(
        storesRes.status === 'fulfilled' ? storesRes.value : null,
        activeId
      );

      const tasks = [];
      for (const id of storeIds) {
        for (const url of buildStoreEndpoints(id)) {
          tasks.push({ id, url });
        }
      }

      let total = tasks.length + 2;
      completed = 2;
      onProgress?.({ completed, total });

      const detailTasks = [];
      const BATCH_SIZE = 6;
      for (let i = 0; i < tasks.length; i += BATCH_SIZE) {
        if (!navigator.onLine) break;
        const batch = tasks.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map((t) => apiGet(t.url, { headers: { 'x-store-id': t.id } }))
        );

        results.forEach((res, idx) => {
          completed += 1;
          if (res.status === 'fulfilled') {
            succeeded += 1;
            const task = batch[idx];
            // Queue detail pages for buyers, sellers, and purchases (capped at 50 each)
            if (task.url === `/buyers/${task.id}`) {
              for (const buyerId of extractEntityIds(res.value, 'buyers').slice(0, 50)) {
                detailTasks.push({ id: task.id, url: `/buyers/${task.id}/${buyerId}` });
                detailTasks.push({ id: task.id, url: `/buyers/${task.id}/${buyerId}/purchases` });
              }
            } else if (task.url === `/sellers/${task.id}`) {
              for (const sellerId of extractEntityIds(res.value, 'sellers').slice(0, 50)) {
                detailTasks.push({ id: task.id, url: `/sellers/${task.id}/${sellerId}` });
                detailTasks.push({ id: task.id, url: `/sellers/${task.id}/${sellerId}/purchase-summary` });
              }
            } else if (task.url === `/purchases/${task.id}`) {
              for (const purchaseId of extractEntityIds(res.value, 'purchases').slice(0, 50)) {
                detailTasks.push({ id: task.id, url: `/purchases/${task.id}/${purchaseId}` });
              }
            }
          }
        });
        onProgress?.({ completed, total });
      }

      // 3. Prefetch buyer, seller, and purchase detail endpoints
      total += detailTasks.length;
      onProgress?.({ completed, total });

      for (let i = 0; i < detailTasks.length; i += BATCH_SIZE) {
        if (!navigator.onLine) break;
        const batch = detailTasks.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map((t) => apiGet(t.url, { headers: { 'x-store-id': t.id } }))
        );
        for (const r of results) {
          completed += 1;
          if (r.status === 'fulfilled') succeeded += 1;
        }
        onProgress?.({ completed, total });
      }

      const meta = {
        lastSnapshotAt: Date.now(),
        storeCount: storeIds.length,
        syncedEndpoints: succeeded,
        totalEndpoints: total,
      };
      saveSnapshotMeta(meta);
      return { ok: true, ...meta };
    } finally {
      snapshotInFlight = null;
      window.dispatchEvent(
        new CustomEvent(OFFLINE_STATUS_EVENT, { detail: { snapshotSyncing: false } })
      );
    }
  })();

  return snapshotInFlight;
}

export async function ensureInitialSnapshot(storeId = null) {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  if (!localStorage.getItem('authToken')) return;

  const meta = getSnapshotMeta();
  const isFresh = meta?.lastSnapshotAt && Date.now() - meta.lastSnapshotAt < AUTO_SNAPSHOT_TTL_MS;
  if (isFresh) return;

  return syncCloudSnapshot({ storeId });
}

import Dexie from 'dexie';

const isBrowser = typeof window !== 'undefined';

export const mirrorDb = isBrowser ? new Dexie('VyaparSathiLocalMirror') : null;

if (mirrorDb) {
  mirrorDb.version(1).stores({
    apiCache: 'cacheKey, url, storeId, updatedAt',
    pendingMutations: '++id, method, url, storeId, createdAt, status',
  });
}

export const OFFLINE_STATUS_EVENT = 'vyapar:offline_status_changed';

function emitOfflineStatus(detail = {}) {
  if (!isBrowser) return;
  window.dispatchEvent(new CustomEvent(OFFLINE_STATUS_EVENT, { detail }));
}

export function isNetworkOfflineError(error) {
  if (!isBrowser) return false;
  if (!navigator.onLine) return true;
  if (!error) return false;
  // Axios sets error.response when the server actually replied (4xx/5xx).
  // No response + network/timeout code means unreachable / offline.
  if (!error.response && !error.status && !error.statusCode) {
    return true;
  }
  const msg = String(error.message || '').toLowerCase();
  return (
    error.code === 'ERR_NETWORK' ||
    error.code === 'ECONNABORTED' ||
    msg.includes('network error') ||
    msg.includes('failed to fetch') ||
    msg.includes('err_internet_disconnected')
  );
}

function stableStringify(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const keys = Object.keys(obj).sort();
  const sorted = {};
  for (const k of keys) {
    if (obj[k] !== undefined) sorted[k] = obj[k];
  }
  return JSON.stringify(sorted);
}

export function buildCacheKey(url, config = {}, storeId = null) {
  const scope = storeId || 'global';
  const paramsKey = config?.params ? stableStringify(config.params) : '';
  return `${scope}::${url}${paramsKey ? `::${paramsKey}` : ''}`;
}

function getDesktopStorage() {
  return isBrowser && window.desktop?.storage ? window.desktop.storage : null;
}

export async function saveCachedResponse(cacheKey, url, storeId, data) {
  if (!isBrowser || data === undefined) return;
  const entry = {
    cacheKey,
    url,
    storeId: storeId || 'global',
    data,
    updatedAt: Date.now(),
  };

  const desktopStorage = getDesktopStorage();
  if (desktopStorage) {
    try {
      await desktopStorage.set(cacheKey, entry);
    } catch (err) {
      console.warn('[OfflineCache] Failed to save to desktop device store:', err);
    }
  }

  if (!mirrorDb) return;
  try {
    await mirrorDb.apiCache.put(entry);
  } catch (err) {
    console.warn('[OfflineCache] Failed to save local copy:', err);
  }
}

export async function getCachedResponse(cacheKey, fallbackMatch = null) {
  if (!isBrowser) return null;

  const desktopStorage = getDesktopStorage();
  if (desktopStorage) {
    try {
      const entry = await desktopStorage.get(cacheKey);
      if (entry && entry.data !== undefined) {
        return entry.data;
      }
      if (fallbackMatch?.url && desktopStorage.getByUrl) {
        const fallbackEntry = await desktopStorage.getByUrl(
          fallbackMatch.storeScope || 'global',
          fallbackMatch.url
        );
        if (fallbackEntry && fallbackEntry.data !== undefined) {
          return fallbackEntry.data;
        }
      }
    } catch (err) {
      console.warn('[OfflineCache] Failed to read from desktop device store:', err);
    }
  }

  if (!mirrorDb) return null;
  try {
    const entry = await mirrorDb.apiCache.get(cacheKey);
    if (entry && entry.data !== undefined) {
      return entry.data;
    }
    if (fallbackMatch?.url) {
      const basePath = String(fallbackMatch.url).split('?')[0];
      const scope = fallbackMatch.storeScope || 'global';
      const candidates = await mirrorDb.apiCache.where('storeId').equals(scope).toArray();
      const matched = candidates
        .filter((c) => String(c.url || '').split('?')[0] === basePath)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
      if (matched && matched.data !== undefined) {
        return matched.data;
      }
    }
    return null;
  } catch (err) {
    console.warn('[OfflineCache] Failed to read local copy:', err);
    return null;
  }
}

export async function queueOfflineMutation({ method, url, data, params, storeId }) {
  if (!mirrorDb) return null;
  const id = await mirrorDb.pendingMutations.add({
    method: method.toUpperCase(),
    url,
    data: data ?? null,
    params: params ?? null,
    storeId: storeId || null,
    createdAt: Date.now(),
    status: 'pending',
    retries: 0,
  });
  emitOfflineStatus({ queued: true });
  return id;
}

export async function getPendingMutationCount() {
  if (!mirrorDb) return 0;
  try {
    return await mirrorDb.pendingMutations.where('status').equals('pending').count();
  } catch {
    return 0;
  }
}

let syncInFlight = null;

export async function flushOfflineMutations(requestExecutor) {
  if (!mirrorDb || !isBrowser || !navigator.onLine) return { synced: 0, failed: 0 };
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    let synced = 0;
    let failed = 0;
    emitOfflineStatus({ syncing: true });

    try {
      const items = await mirrorDb.pendingMutations
        .where('status')
        .equals('pending')
        .sortBy('createdAt');

      for (const item of items) {
        if (!navigator.onLine) break;
        try {
          await requestExecutor({
            method: item.method,
            url: item.url,
            data: item.data ?? undefined,
            params: item.params ?? undefined,
            headers: item.storeId ? { 'x-store-id': item.storeId } : undefined,
          });
          await mirrorDb.pendingMutations.delete(item.id);
          synced += 1;
        } catch (err) {
          if (isNetworkOfflineError(err)) {
            // Stop flushing if internet dropped again
            break;
          }
          // Server rejected (4xx/5xx): mark failed so it doesn't block newer items
          await mirrorDb.pendingMutations.update(item.id, {
            status: 'failed',
            retries: (item.retries || 0) + 1,
            lastError: err?.message || 'Sync rejected by server',
          });
          failed += 1;
        }
      }
    } finally {
      syncInFlight = null;
      emitOfflineStatus({ syncing: false, synced, failed });
    }

    return { synced, failed };
  })();

  return syncInFlight;
}

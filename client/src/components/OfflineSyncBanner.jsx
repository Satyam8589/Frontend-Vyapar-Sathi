'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { WifiOff, RefreshCw, HardDriveDownload, CheckCircle2 } from 'lucide-react';
import { OFFLINE_STATUS_EVENT } from '@/lib/offlineCache';
import { getSnapshotMeta, syncCloudSnapshot } from '@/lib/offlineSnapshot';

export default function OfflineSyncBanner() {
  const pathname = usePathname();
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [snapshotMeta, setSnapshotMeta] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const isAppRoute =
    pathname?.startsWith('/storeDashboard') ||
    pathname?.startsWith('/settings') ||
    pathname?.startsWith('/profile');

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    setIsAuthenticated(Boolean(typeof window !== 'undefined' && localStorage.getItem('authToken')));
    setSnapshotMeta(getSnapshotMeta());

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleStatusEvent = (e) => {
      if (typeof e.detail?.snapshotSyncing === 'boolean') {
        setIsSyncing(e.detail.snapshotSyncing);
        if (!e.detail.snapshotSyncing) setProgress(null);
      }
      if (e.detail?.snapshot) {
        setSnapshotMeta(e.detail.snapshot);
      } else {
        setSnapshotMeta(getSnapshotMeta());
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(OFFLINE_STATUS_EVENT, handleStatusEvent);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(OFFLINE_STATUS_EVENT, handleStatusEvent);
    };
  }, [pathname]);

  const handleManualSnapshot = async () => {
    if (!isOnline || isSyncing) return;
    await syncCloudSnapshot({
      onProgress: (p) => setProgress(p),
    });
  };

  if (!isOnline) {
    return (
      <div className="fixed bottom-4 left-4 z-50 pointer-events-auto">
        <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 shadow-lg text-xs font-bold">
          <WifiOff className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>Offline Read-Only Mode &bull; Using local device data</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isAppRoute) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 z-40 pointer-events-auto">
      <button
        type="button"
        onClick={handleManualSnapshot}
        disabled={isSyncing}
        title="Download all store data for offline read-only access"
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/95 hover:bg-slate-900 hover:text-white border border-slate-200 text-slate-700 shadow-md backdrop-blur-md text-xs font-bold transition-colors disabled:opacity-70"
      >
        {isSyncing ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
            <span>
              Saving offline copy
              {progress ? ` (${progress.completed}/${progress.total})` : '...'}
            </span>
          </>
        ) : snapshotMeta?.lastSnapshotAt ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Offline Ready &bull; Refresh</span>
          </>
        ) : (
          <>
            <HardDriveDownload className="w-3.5 h-3.5 text-blue-600" />
            <span>Save Offline Copy</span>
          </>
        )}
      </button>
    </div>
  );
}

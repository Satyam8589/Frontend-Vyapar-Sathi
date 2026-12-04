'use client';

import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';

export default function DesktopUpdateBanner() {
  const [status, setStatus] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.desktop?.updater?.onStatus) {
      return;
    }

    const unsubscribe = window.desktop.updater.onStatus((payload) => {
      setStatus(payload);
      if (payload?.state === 'available' || payload?.state === 'downloaded') {
        setDismissed(false);
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, []);

  if (dismissed || !status) return null;
  if (status.state !== 'available' && status.state !== 'downloading' && status.state !== 'downloaded') {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-[70] pointer-events-auto max-w-sm">
      {status.state === 'available' && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-700 text-xs font-semibold">
          <Download className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <span className="flex-1">
            Update {status.version ? `v${status.version} ` : ''}found. Downloading in background...
          </span>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="text-slate-400 hover:text-white"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {status.state === 'downloading' && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-700 text-xs font-semibold">
          <RefreshCw className="w-4 h-4 text-blue-400 animate-spin flex-shrink-0" />
          <span className="flex-1">Downloading update... {status.percent ?? 0}%</span>
        </div>
      )}

      {status.state === 'downloaded' && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-blue-600 text-white shadow-xl border border-blue-500 text-xs font-bold">
          <Sparkles className="w-4 h-4 text-amber-300 flex-shrink-0" />
          <div className="flex-1">
            <p>Update {status.version ? `v${status.version} ` : ''}ready to install</p>
          </div>
          <button
            type="button"
            onClick={() => window.desktop?.updater?.install()}
            className="px-3 py-1.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-black transition-colors flex-shrink-0"
          >
            Restart &amp; Update
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="text-blue-200 hover:text-white"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

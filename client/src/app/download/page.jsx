'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Monitor,
  Download,
  CheckCircle2,
  ShieldCheck,
  WifiOff,
  HardDrive,
  Laptop,
  Terminal,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import Footer from '@/components/Footer';
import desktopReleases from '@/config/desktopReleases.json';

const PLATFORMS = [
  {
    key: 'win',
    name: 'Windows',
    ext: '.exe',
    subtitle: 'Windows 10 / 11 (64-bit)',
    Icon: Monitor,
  },
  {
    key: 'mac',
    name: 'macOS',
    ext: '.dmg',
    subtitle: 'Apple Silicon & Intel',
    Icon: Laptop,
  },
  {
    key: 'linux',
    name: 'Linux',
    ext: '.AppImage',
    subtitle: 'Ubuntu, Fedora, Debian (x64)',
    Icon: Terminal,
  },
];

function detectClientOS() {
  if (typeof navigator === 'undefined') return 'win';
  const raw = (
    navigator.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    ''
  ).toLowerCase();

  if (raw.includes('mac')) return 'mac';
  if (raw.includes('linux') && !raw.includes('android')) return 'linux';
  return 'win';
}

export default function DownloadPage() {
  const [isElectron, setIsElectron] = useState(false);
  const [appVersion, setAppVersion] = useState(null);
  const [updateStatus, setUpdateStatus] = useState(null);
  const [detectedOS, setDetectedOS] = useState('win');

  useEffect(() => {
    const inElectron = Boolean(typeof window !== 'undefined' && window.desktop?.isElectron);
    setIsElectron(inElectron);
    setDetectedOS(detectClientOS());

    if (inElectron && window.desktop?.updater) {
      window.desktop.updater.getVersion?.().then((v) => setAppVersion(v)).catch(() => {});
      const unsub = window.desktop.updater.onStatus?.((payload) => setUpdateStatus(payload));
      return () => unsub?.();
    }
  }, []);

  const latestRelease = desktopReleases.find((r) => r.latest) || desktopReleases[0];
  const detectedPlatformMeta = PLATFORMS.find((p) => p.key === detectedOS) || PLATFORMS[0];
  const detectedAsset = latestRelease?.platforms?.[detectedOS];

  const handleInAppUpdate = async () => {
    if (!window.desktop?.updater) return;
    if (updateStatus?.state === 'downloaded') {
      window.desktop.updater.install();
      return;
    }
    await window.desktop.updater.check();
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <main className="flex-1 pt-28 pb-20 px-4 md:px-6">
        <div className="max-w-5xl mx-auto space-y-10">
          {/* Hero Card */}
          <section className="rounded-[2.5rem] border border-slate-200 bg-white shadow-sm p-8 md:p-12">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-black uppercase tracking-[0.2em]">
                  <Monitor className="w-3.5 h-3.5" />
                  <span>
                    Desktop App v{latestRelease?.version} &bull; Windows, macOS &amp; Linux
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-tight">
                  Vyapar Sathi for Desktop
                </h1>

                <p className="text-slate-600 font-medium text-base md:text-lg leading-relaxed">
                  Run your billing counter, inventory, and store operations in a dedicated native desktop app with persistent offline storage and one-click in-app updates.
                </p>

                {isElectron && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Running Vyapar Sathi Desktop (v{appVersion || latestRelease?.version})
                    </span>
                  </div>
                )}
              </div>

              {latestRelease && (
                <div className="flex-shrink-0 w-full md:w-auto flex flex-col items-stretch md:items-end gap-2.5">
                  {isElectron ? (
                    <button
                      type="button"
                      onClick={handleInAppUpdate}
                      disabled={updateStatus?.state === 'checking' || updateStatus?.state === 'downloading'}
                      className="btn-primary-yb inline-flex items-center justify-center gap-3 px-8 py-4 text-base md:text-lg font-black shadow-lg shadow-blue-500/15 disabled:opacity-70"
                    >
                      <RefreshCw
                        className={`w-5 h-5 ${
                          updateStatus?.state === 'checking' || updateStatus?.state === 'downloading'
                            ? 'animate-spin'
                            : ''
                        }`}
                      />
                      <span>
                        {updateStatus?.state === 'downloaded'
                          ? `Restart & Install v${updateStatus.version}`
                          : updateStatus?.state === 'downloading'
                          ? `Downloading Update (${updateStatus.percent ?? 0}%)`
                          : updateStatus?.state === 'checking'
                          ? 'Checking for Updates...'
                          : 'Check & Install Update'}
                      </span>
                    </button>
                  ) : detectedAsset?.available ? (
                    <a
                      href={detectedAsset.downloadUrl}
                      download={detectedAsset.fileName}
                      className="btn-primary-yb inline-flex items-center justify-center gap-3 px-8 py-4 text-base md:text-lg font-black shadow-lg shadow-blue-500/15"
                    >
                      <Download className="w-5 h-5" />
                      <span>
                        Download for {detectedPlatformMeta.name} ({detectedPlatformMeta.ext})
                      </span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-slate-200 text-slate-500 text-base font-bold cursor-not-allowed"
                    >
                      <Download className="w-5 h-5" />
                      <span>
                        {detectedPlatformMeta.name} ({detectedPlatformMeta.ext}) Coming Soon
                      </span>
                    </button>
                  )}
                  <p className="text-xs font-bold text-slate-500 text-center md:text-right">
                    Latest: v{latestRelease.version} &bull; Detected: {detectedPlatformMeta.name}
                    {detectedAsset?.available && detectedAsset?.sizeLabel
                      ? ` • ${detectedAsset.sizeLabel}`
                      : ''}
                  </p>
                </div>
              )}
            </div>

            {/* Platform Cards (Windows / macOS / Linux) with current device highlighted */}
            {latestRelease && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-10">
                {PLATFORMS.map((platform) => {
                  const asset = latestRelease.platforms?.[platform.key];
                  const isCurrentDevice = detectedOS === platform.key;
                  const Icon = platform.Icon;

                  return (
                    <div
                      key={platform.key}
                      className={`relative rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 ${
                        isCurrentDevice
                          ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20 shadow-md'
                          : 'border-slate-200 bg-slate-50/70 hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                                isCurrentDevice
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-white border border-slate-200 text-slate-700'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <h3 className="text-base font-black text-slate-900">
                                {platform.name}
                              </h3>
                              <p className="text-[11px] font-semibold text-slate-500">
                                {platform.ext} &bull; v{latestRelease.version}
                              </p>
                            </div>
                          </div>

                          {isCurrentDevice && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider">
                              <Sparkles className="w-3 h-3" />
                              Your Device
                            </span>
                          )}
                        </div>

                        <p className="mt-3 text-xs font-medium text-slate-600">
                          {asset?.arch || platform.subtitle}
                        </p>
                      </div>

                      {asset?.available ? (
                        <a
                          href={asset.downloadUrl}
                          download={asset.fileName}
                          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                            isCurrentDevice
                              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                              : 'bg-white hover:bg-slate-900 hover:text-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            Download {platform.ext} ({asset.sizeLabel})
                          </span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-200/70 text-slate-500">
                          {asset?.sizeLabel || `Build on ${platform.name}`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8 pt-8 border-t border-slate-100">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-start gap-3">
                <WifiOff className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">Offline-Ready Storage</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Device-level local mirror persists across restarts and browser cache clears.
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-start gap-3">
                <HardDrive className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">One-Click In-App Updates</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    New releases download automatically inside the app—just click Restart &amp; Update.
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">Single-Window Focus</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Dedicated desktop window with single-instance protection and Google Sign-In support.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Quick Install Note */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <p>
                <strong>Windows:</strong> If SmartScreen warns on an unsigned installer, click{' '}
                <strong>More info &rarr; Run anyway</strong>.
              </p>
              <p>
                <strong>macOS:</strong> If macOS says the app is damaged/unverified, drag it to{' '}
                <strong>Applications</strong> and run{' '}
                <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono text-xs">
                  xattr -cr &quot;/Applications/Vyapar Sathi.app&quot;
                </code>{' '}
                in Terminal.
              </p>
            </div>
            <Link href="/" className="text-amber-900 underline font-bold flex-shrink-0">
              Back to Home
            </Link>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

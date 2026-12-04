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
  History,
  Laptop,
  Terminal,
  Sparkles,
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
  const [detectedOS, setDetectedOS] = useState('win');

  useEffect(() => {
    setIsElectron(Boolean(typeof window !== 'undefined' && window.desktop?.isElectron));
    setDetectedOS(detectClientOS());
  }, []);

  const latestRelease = desktopReleases.find((r) => r.latest) || desktopReleases[0];
  const detectedPlatformMeta = PLATFORMS.find((p) => p.key === detectedOS) || PLATFORMS[0];
  const detectedAsset = latestRelease?.platforms?.[detectedOS];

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
                  <span>Desktop App &bull; Windows, macOS &amp; Linux</span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-tight">
                  Vyapar Sathi for Desktop
                </h1>

                <p className="text-slate-600 font-medium text-base md:text-lg leading-relaxed">
                  Run your billing counter, inventory, and store operations in a dedicated native desktop app with persistent offline billing.
                </p>

                {isElectron && latestRelease && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>You are currently running Vyapar Sathi Desktop (v{latestRelease.version})</span>
                  </div>
                )}
              </div>

              {latestRelease && (
                <div className="flex-shrink-0 w-full md:w-auto flex flex-col items-stretch md:items-end gap-2.5">
                  {detectedAsset?.available ? (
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
                    Detected: {detectedPlatformMeta.name} &bull; v{latestRelease.version}
                    {detectedAsset?.available ? ` • ${detectedAsset.sizeLabel}` : ''}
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
                                {platform.ext} installer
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
                  <h3 className="text-sm font-black text-slate-900">Offline-Ready Billing</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Local IndexedDB storage persists across restarts so counter billing keeps working offline.
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-start gap-3">
                <HardDrive className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-black text-slate-900">Self-Contained Installer</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    No Node.js or extra runtime needed—run the installer and launch directly from your desktop.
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

          {/* Version History (Version-wise releases across platforms) */}
          <section className="rounded-[2rem] border border-slate-200 bg-white shadow-sm p-6 md:p-10">
            <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-slate-700" />
                <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                  Version History (All Releases)
                </h2>
              </div>
              <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
                {desktopReleases.length} {desktopReleases.length === 1 ? 'Release' : 'Releases'}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {desktopReleases.map((release) => (
                <div
                  key={release.version}
                  className="py-5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-lg font-black text-slate-900">v{release.version}</span>
                      {release.latest && (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-black uppercase tracking-wider">
                          Latest
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-500">
                        {release.releasedAt}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{release.notes}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {PLATFORMS.map((platform) => {
                      const asset = release.platforms?.[platform.key];
                      const isCurrent = detectedOS === platform.key;

                      if (!asset?.available) {
                        return (
                          <span
                            key={platform.key}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 text-xs font-bold"
                          >
                            {platform.name} {platform.ext} (N/A)
                          </span>
                        );
                      }

                      return (
                        <a
                          key={platform.key}
                          href={asset.downloadUrl}
                          download={asset.fileName}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                            isCurrent
                              ? 'bg-blue-600 hover:bg-blue-700 text-white'
                              : 'border border-slate-200 bg-slate-50 hover:bg-slate-900 hover:text-white text-slate-800'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {platform.name} ({platform.ext}) &bull; {asset.sizeLabel}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Quick Install Note */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              <strong>Windows SmartScreen note:</strong> If Windows shows &ldquo;Windows protected your PC&rdquo; on an unsigned installer, click{' '}
              <strong>More info &rarr; Run anyway</strong>.
            </p>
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

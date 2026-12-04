import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = pkg.version;

const args = process.argv.slice(2);
const baseUrlArg = args.find((a) => a.startsWith('--base-url='));
const baseUrl = baseUrlArg ? baseUrlArg.slice('--base-url='.length).replace(/\/+$/, '') : '';
const noteArgs = args.filter((a) => !a.startsWith('--base-url='));

const distDir = path.join(rootDir, 'dist-electron');
const downloadsDir = path.join(rootDir, 'desktop-releases');
const manifestPath = path.join(rootDir, 'src', 'config', 'desktopReleases.json');

const platformSpecs = [
  {
    key: 'win',
    label: 'Windows',
    arch: 'Windows 10 / 11 (64-bit)',
    targetFileName: `Vyapar-Sathi-Setup-${version}.exe`,
    candidates: [
      path.join(distDir, `Vyapar-Sathi-Setup-${version}.exe`),
      path.join(distDir, `Vyapar Sathi Setup ${version}.exe`),
    ],
  },
  {
    key: 'mac',
    label: 'macOS',
    arch: 'macOS (Universal / Apple Silicon & Intel)',
    targetFileName: `Vyapar-Sathi-${version}.dmg`,
    candidates: [
      path.join(distDir, `Vyapar-Sathi-${version}.dmg`),
      path.join(distDir, `Vyapar Sathi-${version}.dmg`),
    ],
  },
  {
    key: 'linux',
    label: 'Linux',
    arch: 'Linux (x86_64 AppImage)',
    targetFileName: `Vyapar-Sathi-${version}.AppImage`,
    candidates: [
      path.join(distDir, `Vyapar-Sathi-${version}.AppImage`),
      path.join(distDir, `Vyapar Sathi-${version}.AppImage`),
    ],
  },
];

if (!baseUrl) {
  fs.mkdirSync(downloadsDir, { recursive: true });
}

let releases = [];
if (fs.existsSync(manifestPath)) {
  try {
    releases = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    releases = [];
  }
}

const existingEntry = releases.find((r) => r.version === version);
const platforms = {};
let publishedCount = 0;

for (const spec of platformSpecs) {
  const sourceFile = spec.candidates.find((p) => fs.existsSync(p));
  const destFile = path.join(downloadsDir, spec.targetFileName);
  const downloadUrl = baseUrl
    ? `${baseUrl}/${spec.targetFileName}`
    : `/api/desktop-download/${spec.targetFileName}`;

  if (sourceFile) {
    if (!baseUrl) {
      fs.copyFileSync(sourceFile, destFile);
    }
    const stats = fs.statSync(baseUrl ? sourceFile : destFile);
    const sizeLabel = `${(stats.size / (1024 * 1024)).toFixed(1)} MB`;
    platforms[spec.key] = {
      available: true,
      fileName: spec.targetFileName,
      downloadUrl,
      sizeLabel,
      arch: spec.arch,
    };
    publishedCount += 1;
    console.log(`Published ${spec.label}: ${spec.targetFileName} (${sizeLabel}) -> ${downloadUrl}`);
  } else if (!baseUrl && fs.existsSync(destFile)) {
    const stats = fs.statSync(destFile);
    const sizeLabel = `${(stats.size / (1024 * 1024)).toFixed(1)} MB`;
    platforms[spec.key] = {
      available: true,
      fileName: spec.targetFileName,
      downloadUrl,
      sizeLabel,
      arch: spec.arch,
    };
    publishedCount += 1;
  } else if (existingEntry?.platforms?.[spec.key]?.available) {
    platforms[spec.key] = existingEntry.platforms[spec.key];
  } else {
    platforms[spec.key] = {
      available: false,
      fileName: spec.targetFileName,
      downloadUrl,
      sizeLabel: `Build on ${spec.label}`,
      arch: spec.arch,
    };
  }
}

if (publishedCount === 0 && !existingEntry) {
  console.error(`Error: No installers found for v${version} in dist-electron/. Run "npm run desktop:build" first.`);
  process.exit(1);
}

const releaseNote =
  noteArgs.join(' ').trim() ||
  existingEntry?.notes ||
  `Desktop release v${version} with offline billing and native desktop support.`;

const updatedEntry = {
  version,
  releasedAt: new Date().toISOString().slice(0, 10),
  notes: releaseNote,
  latest: true,
  platforms,
};

const filtered = releases
  .filter((r) => r.version !== version)
  .map((r) => ({ ...r, latest: false }));

const nextReleases = [updatedEntry, ...filtered];
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
fs.writeFileSync(manifestPath, JSON.stringify(nextReleases, null, 2) + '\n', 'utf8');

console.log(`Updated src/config/desktopReleases.json for v${version}`);

const { app, BrowserWindow, shell, dialog, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('fs');
const path = require('path');
const net = require('net');
const http = require('http');
const { spawn } = require('child_process');

const isDev = !app.isPackaged && (process.env.ELECTRON_DEV === 'true' || process.argv.includes('--dev'));
const PREFERRED_PORT = 34567;
const ICON_PATH = path.join(__dirname, 'icon.png');

let mainWindow = null;
let splashWindow = null;
let serverProcess = null;

// Native device-level offline store (persists in AppData\Roaming\Vyapar Sathi\offline-store)
function getOfflineStorePath() {
  const dir = path.join(app.getPath('userData'), 'offline-store');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'cloud-mirror.json');
}

let memoryStore = null;

function readOfflineStore() {
  if (memoryStore) return memoryStore;
  const filePath = getOfflineStorePath();
  if (!fs.existsSync(filePath)) {
    memoryStore = { cache: {}, meta: null };
    return memoryStore;
  }
  try {
    memoryStore = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return memoryStore;
  } catch {
    memoryStore = { cache: {}, meta: null };
    return memoryStore;
  }
}

function writeOfflineStore(store) {
  memoryStore = store;
  const filePath = getOfflineStorePath();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function registerOfflineStoreHandlers() {
  ipcMain.handle('desktop-store:get', (_event, cacheKey) => {
    const store = readOfflineStore();
    return store.cache?.[cacheKey] ?? null;
  });

  ipcMain.handle('desktop-store:getByUrl', (_event, { storeScope, url }) => {
    const store = readOfflineStore();
    const basePath = String(url || '').split('?')[0];
    const entries = Object.values(store.cache || {});
    const matched = entries
      .filter(
        (c) =>
          (c.storeId || 'global') === (storeScope || 'global') &&
          String(c.url || '').split('?')[0] === basePath
      )
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return matched[0] ?? null;
  });

  ipcMain.handle('desktop-store:set', (_event, { cacheKey, entry }) => {
    const store = readOfflineStore();
    if (!store.cache) store.cache = {};
    store.cache[cacheKey] = entry;
    writeOfflineStore(store);
    return true;
  });

  ipcMain.handle('desktop-store:getMeta', () => {
    const store = readOfflineStore();
    return store.meta ?? null;
  });

  ipcMain.handle('desktop-store:setMeta', (_event, meta) => {
    const store = readOfflineStore();
    store.meta = meta;
    writeOfflineStore(store);
    return true;
  });

  ipcMain.handle('desktop-store:path', () => getOfflineStorePath());
}

function sendUpdaterStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('desktop-updater:status', payload);
  }
}

function setupAutoUpdater() {
  ipcMain.handle('desktop-updater:version', () => app.getVersion());

  ipcMain.handle('desktop-updater:check', async () => {
    if (!app.isPackaged) {
      return { status: 'dev-mode', version: app.getVersion() };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { status: 'checked', version: result?.updateInfo?.version || app.getVersion() };
    } catch (err) {
      return { status: 'error', message: err?.message || 'Update check failed' };
    }
  });

  ipcMain.handle('desktop-updater:install', () => {
    if (app.isPackaged) {
      stopServer();
      autoUpdater.quitAndInstall(false, true);
    }
  });

  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterStatus({ state: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdaterStatus({ state: 'available', version: info?.version });
  });

  autoUpdater.on('update-not-available', (info) => {
    sendUpdaterStatus({ state: 'idle', version: info?.version });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({
      state: 'downloading',
      percent: Math.round(progress?.percent || 0),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdaterStatus({ state: 'downloaded', version: info?.version });
  });

  autoUpdater.on('error', (err) => {
    console.warn('[AutoUpdater] Error:', err?.message || err);
    sendUpdaterStatus({ state: 'error', message: err?.message || 'Update error' });
  });
}

// Ensure only one instance of the desktop app runs at a time
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    } else if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.focus();
    }
  });
}

function getAppPort(preferred = PREFERRED_PORT) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.on('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const { port } = fallback.address();
        fallback.close(() => resolve(port));
      });
    });
    srv.listen(preferred, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start >= timeoutMs) {
          reject(new Error(`Timed out waiting for Next.js server at ${url}`));
          return;
        }
        setTimeout(check, 150);
      });
    };
    check();
  });
}

function startStandaloneServer(port) {
  const standaloneDir = app.isPackaged
    ? path.join(process.resourcesPath, 'standalone')
    : path.join(__dirname, '..', '.next', 'standalone');

  const serverEntry = path.join(standaloneDir, 'server.js');

  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      PORT: String(port),
      HOSTNAME: 'localhost',
    },
    stdio: 'pipe',
  });

  serverProcess.stdout.on('data', (data) => {
    process.stdout.write(`[next] ${data}`);
  });
  serverProcess.stderr.on('data', (data) => {
    process.stderr.write(`[next] ${data}`);
  });
}

function isAllowedPopupUrl(rawUrl) {
  if (!rawUrl || rawUrl === 'about:blank') return true;
  try {
    const { hostname } = new URL(rawUrl);
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === 'accounts.google.com' ||
      hostname.endsWith('.google.com') ||
      hostname.endsWith('.firebaseapp.com') ||
      hostname.endsWith('.web.app')
    );
  } catch {
    return false;
  }
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 340,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    show: true,
    icon: ICON_PATH,
    backgroundColor: '#0f172a',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function closeSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
    splashWindow = null;
  }
}

function createWindow(startUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'Vyapar Sathi',
    icon: ICON_PATH,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(startUrl);

  mainWindow.once('ready-to-show', () => {
    closeSplashWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    if (app.isPackaged) {
      setTimeout(() => {
        autoUpdater.checkForUpdates().catch(() => {});
      }, 4000);
    }
  });

  // Allow local routes and Firebase/Google OAuth popups; open other links externally
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedPopupUrl(url)) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function stopServer() {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
    serverProcess = null;
  }
}

if (gotTheLock) {
  app.whenReady().then(async () => {
    try {
      registerOfflineStoreHandlers();
      setupAutoUpdater();
      createSplashWindow();
      if (isDev) {
        createWindow('http://localhost:3000');
      } else {
        const port = await getAppPort();
        const serverUrl = `http://localhost:${port}`;
        startStandaloneServer(port);
        await waitForServer(serverUrl);
        createWindow(serverUrl);
      }
    } catch (err) {
      console.error('Failed to start Vyapar Sathi desktop:', err);
      closeSplashWindow();
      dialog.showErrorBox('Vyapar Sathi Startup Error', err?.stack || String(err));
      stopServer();
      app.quit();
    }
  });
}

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && mainWindow === null && isDev) {
    createWindow('http://localhost:3000');
  }
});

app.on('will-quit', () => {
  stopServer();
});

app.on('window-all-closed', () => {
  stopServer();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

const { app, BrowserWindow, shell, dialog } = require('electron');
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

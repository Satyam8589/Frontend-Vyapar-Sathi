const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  isElectron: true,
  platform: process.platform,
  storage: {
    get: (cacheKey) => ipcRenderer.invoke('desktop-store:get', cacheKey),
    getByUrl: (storeScope, url) => ipcRenderer.invoke('desktop-store:getByUrl', { storeScope, url }),
    set: (cacheKey, entry) => ipcRenderer.invoke('desktop-store:set', { cacheKey, entry }),
    getMeta: () => ipcRenderer.invoke('desktop-store:getMeta'),
    setMeta: (meta) => ipcRenderer.invoke('desktop-store:setMeta', meta),
    getPath: () => ipcRenderer.invoke('desktop-store:path'),
  },
  updater: {
    getVersion: () => ipcRenderer.invoke('desktop-updater:version'),
    check: () => ipcRenderer.invoke('desktop-updater:check'),
    install: () => ipcRenderer.invoke('desktop-updater:install'),
    onStatus: (callback) => {
      const listener = (_event, payload) => callback(payload);
      ipcRenderer.on('desktop-updater:status', listener);
      return () => ipcRenderer.removeListener('desktop-updater:status', listener);
    },
  },
});

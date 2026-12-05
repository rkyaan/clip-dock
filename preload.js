'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// The renderer (the window) never gets direct access to Node or the filesystem.
// Everything it is allowed to do is listed here, explicitly.
contextBridge.exposeInMainWorld('api', {
  defaultFolder: () => ipcRenderer.invoke('default-folder'),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  openFolder: (folder) => ipcRenderer.invoke('open-folder', folder),
  start: (options) => ipcRenderer.invoke('start-download', options),
  cancel: () => ipcRenderer.invoke('cancel-download'),
  onProgress: (cb) => ipcRenderer.on('progress', (_event, data) => cb(data)),
  onLog: (cb) => ipcRenderer.on('log', (_event, line) => cb(line)),
});

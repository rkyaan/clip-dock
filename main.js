'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const os = require('node:os');
const { download } = require('./downloader');

let win = null;
let active = null;

function createWindow() {
  win = new BrowserWindow({
    width: 760,
    height: 580,
    minWidth: 620,
    minHeight: 500,
    backgroundColor: '#0f1115',
    show: false,
    autoHideMenuBar: true,
    title: 'Clip Dock',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (active) active.cancel();
});

ipcMain.handle('default-folder', () => path.join(os.homedir(), 'Downloads'));

ipcMain.handle('pick-folder', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: 'Choose where to save downloads',
    properties: ['openDirectory', 'createDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('open-folder', async (_event, folder) => {
  if (!folder) return false;
  await shell.openPath(folder);
  return true;
});

ipcMain.handle('start-download', async (event, options) => {
  if (active) return { ok: false, error: 'A download is already running.' };

  const sender = event.sender;
  const job = download(options);
  active = job;

  job.on('progress', (data) => sender.send('progress', data));
  job.on('log', (line) => sender.send('log', line));

  const result = await job.done;
  active = null;
  return result;
});

ipcMain.handle('cancel-download', () => {
  if (!active) return false;
  active.cancel();
  return true;
});

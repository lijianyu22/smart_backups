const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const url = require('url');
const Config = require('./config');
const Scheduler = require('./backup/scheduler');
const ManualSource = require('./backup/sources/manual');
const TaskManager = require('./taskmanager');

let mainWindow;
let scheduler;
let taskManager;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 640,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  const indexUrl = url.format({
    protocol: 'file',
    slashes: true,
    pathname: path.join(__dirname, 'renderer', 'index.html')
  });
  mainWindow.loadURL(indexUrl);
}

function initApp() {
  const config = Config.load();
  scheduler = new Scheduler(config);
  scheduler.registerSource('manual', new ManualSource());
  scheduler.start();

  taskManager = new TaskManager();
  taskManager.onLog = ({ id, line }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('task-log', { id, line });
    }
  };
  scheduler.onLog = (payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('backup-log', payload);
    }
  };
}

app.whenReady().then(() => {
  createWindow();
  initApp();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('get-config', () => {
  return Config.load();
});

ipcMain.handle('set-config', (event, data) => {
  const updated = Config.save(data);
  scheduler.updateConfig(updated);
  return updated;
});

ipcMain.handle('pick-dest', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: '选择备份存储位置',
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled) return null;
  return res.filePaths[0] || null;
});

ipcMain.handle('run-backup-now', async () => {
  return scheduler.runAllSourcesNow();
});

ipcMain.handle('backup-enable', () => {
  scheduler.enable();
  return { enabled: scheduler.isEnabled() };
});

ipcMain.handle('backup-disable', () => {
  scheduler.disable();
  return { enabled: scheduler.isEnabled() };
});

ipcMain.handle('backup-status', () => ({ enabled: scheduler.isEnabled() }));

ipcMain.handle('add-manual-path', (event, folderPath) => {
  const cfg = Config.load();
  cfg.manualPaths = cfg.manualPaths || [];
  if (folderPath && !cfg.manualPaths.includes(folderPath)) {
    cfg.manualPaths.push(folderPath);
    const updated = Config.save(cfg);
    scheduler.updateConfig(updated);
    return updated;
  }
  return cfg;
});

ipcMain.handle('tasks-list', () => taskManager.list());
ipcMain.handle('task-add', (e, t) => taskManager.add(t));
ipcMain.handle('task-update', (e, t) => taskManager.update(t));
ipcMain.handle('task-remove', (e, id) => taskManager.remove(id));
ipcMain.handle('task-start', (e, id) => taskManager.start(id));
ipcMain.handle('task-stop', (e, id) => taskManager.stop(id));
ipcMain.handle('task-status', (e, id) => taskManager.status(id));
ipcMain.handle('task-logs', (e, id) => taskManager.getLogs(id));
ipcMain.handle('tasks-set-ide-watch', (e, flag) => { taskManager.enableIdeWatch(flag); return { watching: !!flag }; });

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  setConfig: (data) => ipcRenderer.invoke('set-config', data),
  pickDest: () => ipcRenderer.invoke('pick-dest'),
  runBackupNow: () => ipcRenderer.invoke('run-backup-now'),
  addManualPath: (folderPath) => ipcRenderer.invoke('add-manual-path', folderPath),
  backup: {
    enable: () => ipcRenderer.invoke('backup-enable'),
    disable: () => ipcRenderer.invoke('backup-disable'),
    status: () => ipcRenderer.invoke('backup-status'),
    onLog: (cb) => {
      const handler = (_e, payload) => cb(payload);
      ipcRenderer.on('backup-log', handler);
      return () => ipcRenderer.removeListener('backup-log', handler);
    }
  },
  tasks: {
    list: () => ipcRenderer.invoke('tasks-list'),
    add: (t) => ipcRenderer.invoke('task-add', t),
    update: (t) => ipcRenderer.invoke('task-update', t),
    remove: (id) => ipcRenderer.invoke('task-remove', id),
    start: (id) => ipcRenderer.invoke('task-start', id),
    stop: (id) => ipcRenderer.invoke('task-stop', id),
    status: (id) => ipcRenderer.invoke('task-status', id),
    logs: (id) => ipcRenderer.invoke('task-logs', id),
    setIdeWatch: (flag) => ipcRenderer.invoke('tasks-set-ide-watch', flag),
    onLog: (cb) => {
      const handler = (_e, payload) => cb(payload);
      ipcRenderer.on('task-log', handler);
      return () => ipcRenderer.removeListener('task-log', handler);
    }
  }
});

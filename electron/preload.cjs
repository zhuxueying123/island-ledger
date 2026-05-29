const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ledgerApi', {
  load: () => ipcRenderer.invoke('ledger:load'),
  save: (records) => ipcRenderer.invoke('ledger:save', records),
});

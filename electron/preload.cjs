const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktopApp', { test: process.argv.includes('--rpf-test'), quit: () => ipcRenderer.send('quit') });

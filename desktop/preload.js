// The only bridge between the page and the app: the site can see it runs in the desktop app,
// and the offline screen can ask the app to try again.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("omlumarDesktop", {
  platform: process.platform,
  retry: (url) => ipcRenderer.send("omlumar:retry", String(url || "")),
});

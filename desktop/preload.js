// The only bridge between the page and the app: the site can see it runs in the desktop app,
// and the offline screen can ask the app to try again.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("omlumarDesktop", {
  platform: process.platform,
  retry: (url) => ipcRenderer.send("omlumar:retry", String(url || "")),
  // Offline viewing of bought videos (encrypted inside the app)
  offline: {
    device: () => ipcRenderer.invoke("omlumar:offline-device"),
    list: () => ipcRenderer.invoke("omlumar:offline-list"),
    save: (data) => ipcRenderer.invoke("omlumar:offline-save", data),
    remove: (id) => ipcRenderer.invoke("omlumar:offline-remove", String(id)),
    renew: (result) => ipcRenderer.invoke("omlumar:offline-renew", result),
    owner: (userId) => ipcRenderer.invoke("omlumar:offline-owner", userId ? String(userId) : null),
    open: () => ipcRenderer.invoke("omlumar:offline-open"),
    onProgress: (fn) => {
      const h = (_e, p) => fn(p);
      ipcRenderer.on("omlumar:offline-progress", h);
      return () => ipcRenderer.removeListener("omlumar:offline-progress", h);
    },
  },
  protect: (on) => ipcRenderer.invoke("omlumar:protect", !!on),
});

// Omlumar desktop app.
// A native window around www.omlumar.com: its own icon, menu and shortcuts, camera and microphone for live
// practices, notifications, the window remembers its size, and a calm offline screen when there is no internet.
const { app, BrowserWindow, Menu, shell, session, ipcMain, nativeTheme } = require("electron");
const path = require("path");
const fs = require("fs");
const offline = require("./offline");

const SITE = (process.env.OMLUMAR_URL || "https://www.omlumar.com").replace(/\/+$/, "");
const ORIGIN = new URL(SITE).origin;
// The site works on both www.omlumar.com and omlumar.com
const OWN = new Set([ORIGIN, ORIGIN.replace("://www.", "://"), ORIGIN.replace("://", "://www.")]);
const isOwn = (url) => { try { return OWN.has(new URL(url).origin); } catch { return false; } };

let win = null;
let pendingPath = null;

// ---------- one copy of the app at a time; omlumar:// links open inside it ----------
if (!app.requestSingleInstanceLock()) { app.quit(); }
if (process.defaultApp && process.argv.length >= 2) app.setAsDefaultProtocolClient("omlumar", process.execPath, [path.resolve(process.argv[1])]);
else app.setAsDefaultProtocolClient("omlumar");

function linkToPath(link) {
  // omlumar://teachers/t1  →  /teachers/t1
  try { const u = new URL(link); return "/" + (u.host + u.pathname).replace(/^\/+/, "") + u.search + u.hash; } catch { return "/"; }
}
function openPath(p) {
  if (!win) { pendingPath = p; return; }
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  win.loadURL(SITE + p);
}
app.on("second-instance", (_e, argv) => {
  const link = argv.find((a) => a.startsWith("omlumar://"));
  if (link) openPath(linkToPath(link)); else if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.on("open-url", (e, link) => { e.preventDefault(); openPath(linkToPath(link)); });

// ---------- the window remembers where it was ----------
const stateFile = () => path.join(app.getPath("userData"), "window.json");
function readState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")); } catch { return { width: 1440, height: 900 }; }
}
function saveState() {
  if (!win || win.isDestroyed()) return;
  const b = win.getNormalBounds();
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch {}
}

// The offline page: "no connection" with the videos saved for offline, or the library on its own.
function offlinePage(failedUrl, library) {
  const q = new URLSearchParams({ retry: failedUrl && isOwn(failedUrl) ? failedUrl : SITE });
  if (library) q.set("library", "1");
  win.loadFile(path.join(__dirname, "offline.html"), { search: q.toString() });
}
const isTrusted = (url) => isOwn(url) || (url.startsWith("file:") && decodeURI(url.split("?")[0]).replace(/\\/g, "/").endsWith("/offline.html"));

function createWindow() {
  const s = readState();
  win = new BrowserWindow({
    x: s.x, y: s.y, width: s.width || 1440, height: s.height || 900,
    minWidth: 380, minHeight: 600,
    title: "Omlumar",
    backgroundColor: "#d9c6a8",
    show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  if (s.maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  for (const ev of ["resize", "move", "close"]) win.on(ev, saveState);
  win.on("closed", () => { win = null; });

  const wc = win.webContents;
  wc.setUserAgent(wc.getUserAgent() + " OmlumarDesktop/" + app.getVersion());

  // Omlumar pages open in the app; every other site opens in the person's browser
  wc.setWindowOpenHandler(({ url }) => {
    if (isOwn(url)) { wc.loadURL(url); return { action: "deny" }; }
    if (/^(https?|mailto):/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    // Google and Apple sign-in go straight to the person's browser, where their accounts are
    if (isOwn(url) && /\/api\/auth\/(google|apple)(\?|$)/.test(new URL(url).pathname + new URL(url).search.slice(0, 1))) {
      e.preventDefault();
      const u = new URL(url);
      u.searchParams.set("desktop", "1");
      shell.openExternal(u.toString());
      return;
    }
    if (isOwn(url) || url.startsWith("file:")) return;
    e.preventDefault();
    if (/^(https?|mailto):/.test(url)) shell.openExternal(url);
  });
  wc.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    // -3 is a navigation the app itself cancelled, not a network problem
    if (isMain && code !== -3) offlinePage(url);
  });

  win.loadURL(SITE + (pendingPath || "/"));
  pendingPath = null;
}

// ---------- permissions: camera, microphone and notifications only for Omlumar ----------
function setupPermissions() {
  const allowed = new Set(["media", "notifications", "fullscreen", "clipboard-sanitized-write", "display-capture"]);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    cb(allowed.has(permission) && isOwn(details.requestingUrl || wc.getURL()));
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission, origin) => allowed.has(permission) && isOwn(origin));
  // a teacher can share a window or the screen in a live practice
  session.defaultSession.setDisplayMediaRequestHandler?.((_req, cb) => {
    const { desktopCapturer } = require("electron");
    desktopCapturer.getSources({ types: ["screen"] }).then((s) => cb({ video: s[0] })).catch(() => cb({}));
  });
}

// ---------- menu and shortcuts ----------
function go(p) { if (win) win.loadURL(SITE + p); else { pendingPath = p; createWindow(); } }
function buildMenu() {
  const mac = process.platform === "darwin";
  const template = [
    ...(mac ? [{ label: "Omlumar", submenu: [
      { role: "about" }, { type: "separator" },
      { role: "services" }, { type: "separator" },
      { role: "hide" }, { role: "hideOthers" }, { role: "unhide" }, { type: "separator" },
      { role: "quit" },
    ] }] : []),
    { label: "File", submenu: [mac ? { role: "close" } : { role: "quit" }] },
    { role: "editMenu" },
    { label: "View", submenu: [
      { label: "Back", accelerator: "CmdOrCtrl+[", click: () => win?.webContents.navigationHistory?.canGoBack() && win.webContents.navigationHistory.goBack() },
      { label: "Forward", accelerator: "CmdOrCtrl+]", click: () => win?.webContents.navigationHistory?.canGoForward() && win.webContents.navigationHistory.goForward() },
      { type: "separator" },
      { role: "reload" }, { role: "forceReload" },
      { type: "separator" },
      { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
      { type: "separator" },
      { role: "togglefullscreen" },
      ...(app.isPackaged ? [] : [{ role: "toggleDevTools" }]),
    ] },
    { label: "Go", submenu: [
      { label: "World", accelerator: "CmdOrCtrl+1", click: () => go("/world") },
      { label: "Live", accelerator: "CmdOrCtrl+2", click: () => go("/live") },
      { label: "Practices", accelerator: "CmdOrCtrl+3", click: () => go("/practices") },
      { label: "Teachers", accelerator: "CmdOrCtrl+4", click: () => go("/teachers") },
      { label: "My space", accelerator: "CmdOrCtrl+5", click: () => go("/me") },
      { label: "Messages", accelerator: "CmdOrCtrl+6", click: () => go("/messages") },
      { label: "Saved for offline", accelerator: "CmdOrCtrl+7", click: () => { if (win) offlinePage(null, true); } },
      { type: "separator" },
      { label: "Wallet", click: () => go("/wallet") },
      { label: "Account settings", click: () => go("/account") },
    ] },
    { role: "windowMenu" },
    { role: "help", submenu: [
      { label: "Open omlumar.com in the browser", click: () => shell.openExternal(SITE) },
      { label: "Write to Omlumar", click: () => shell.openExternal("mailto:omlumar.app@gmail.com") },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.on("omlumar:retry", (_e, url) => { if (win) win.loadURL(isOwn(url) ? url : SITE); });

app.setAboutPanelOptions?.({ applicationName: "Omlumar", applicationVersion: app.getVersion(), copyright: "© 2026 Omlumar", website: SITE });
nativeTheme.themeSource = "light";

app.whenReady().then(() => {
  setupPermissions();
  offline.setup({
    site: SITE,
    isTrusted,
    onOpenLibrary: () => win && offlinePage(null, true),
    // While a bought video plays, screenshots and screen recordings show a black window.
    onProtect: (on) => win && win.setContentProtection(on),
  });
  buildMenu();
  const link = process.argv.find((a) => a.startsWith("omlumar://"));
  if (link) pendingPath = linkToPath(link);
  createWindow();
  app.on("activate", () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });

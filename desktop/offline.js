// Offline viewing (level 1): bought videos saved inside the app, encrypted, playable only in Omlumar.
//
// - Each video is encrypted with its own random key (AES-256-CTR) while it downloads; no plain copy ever touches the disk.
// - The keys live in an index that the operating system's keychain protects (safeStorage), so the files are
//   useless outside this app and this user account on this computer.
// - The app plays them through its own omlumar-media:// address, decrypting only the bytes the player asks for.
// - Every copy has a date: after it, the app must go online and the server must confirm the purchase again.
const { app, net, protocol, safeStorage, ipcMain } = require("electron");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");

const SCHEME = "omlumar-media";
const dir = () => path.join(app.getPath("userData"), "offline");
const indexFile = () => path.join(dir(), "index.bin");
let index = null;
let SITE = "https://www.omlumar.com";

// The scheme must be declared before the app is ready, so <video> can stream from it with seeking.
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

// Without a keychain (rare on Linux) a key kept next to the index is used, which is weaker but still not a playable file.
function fallbackKey() {
  const file = path.join(dir(), ".k");
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32), { mode: 0o600 });
  return fs.readFileSync(file);
}
function seal(text) {
  if (safeStorage.isEncryptionAvailable()) return Buffer.concat([Buffer.from("S1"), safeStorage.encryptString(text)]);
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", fallbackKey(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([Buffer.from("F1"), iv, c.getAuthTag(), body]);
}
function unseal(buf) {
  const kind = buf.subarray(0, 2).toString();
  if (kind === "S1") return safeStorage.decryptString(buf.subarray(2));
  const iv = buf.subarray(2, 14), tag = buf.subarray(14, 30), d = crypto.createDecipheriv("aes-256-gcm", fallbackKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(buf.subarray(30)), d.final()]).toString("utf8");
}
function load() {
  if (index) return index;
  fs.mkdirSync(dir(), { recursive: true });
  try { index = JSON.parse(unseal(fs.readFileSync(indexFile()))); } catch { index = null; }
  if (!index || typeof index !== "object") index = { deviceId: crypto.randomBytes(16).toString("hex"), owner: null, items: {} };
  return index;
}
function save() {
  const tmp = indexFile() + ".tmp";
  fs.writeFileSync(tmp, seal(JSON.stringify(index)), { mode: 0o600 });
  fs.renameSync(tmp, indexFile());
}
const safeId = (id) => (/^[A-Za-z0-9_-]{1,80}$/.test(String(id)) ? String(id) : null);
function dropFiles(item) {
  for (const f of [item.file, item.poster]) if (f) fs.rm(path.join(dir(), path.basename(f)), { force: true }, () => {});
}
function remove(id) {
  const i = load(), item = i.items[id];
  if (!item) return;
  dropFiles(item);
  delete i.items[id];
  save();
}
function clear() {
  const i = load();
  for (const id of Object.keys(i.items)) dropFiles(i.items[id]);
  i.items = {};
  i.owner = null;
  save();
}
// What the pages may know: never the keys.
function publicList() {
  const now = Date.now();
  return Object.entries(load().items).map(([id, it]) => ({
    id, title: it.title, teacher: it.teacher, minutes: it.minutes, savedAt: it.savedAt, expiresAt: it.expiresAt,
    expired: it.expiresAt < now, size: it.size, poster: it.poster ? `${SCHEME}://poster/${id}` : null, src: `${SCHEME}://video/${id}`,
  }));
}

const downloading = new Map();
async function download(sender, { id, url, expiresAt, title, teacher, minutes, poster }) {
  const site = SITE;
  id = safeId(id);
  if (!id || downloading.has(id)) return { ok: false, error: downloading.has(id) ? "BUSY" : "INVALID" };
  let abs;
  try { abs = new URL(url, site); } catch { return { ok: false, error: "INVALID" }; }
  // only from Omlumar itself or its video service (Cloudflare Stream)
  const allowed = abs.origin === new URL(site).origin || /^https:\/\/[a-z0-9.-]+\.(cloudflarestream\.com|videodelivery\.net)$/.test(abs.origin);
  if (!allowed) return { ok: false, error: "INVALID" };
  abs = abs.toString();
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(16);
  const name = crypto.randomBytes(12).toString("hex") + ".bin";
  const target = path.join(dir(), name), part = target + ".part";
  const job = { aborted: false };
  downloading.set(id, job);
  try {
    load();
    const response = await net.fetch(abs);
    if (!response.ok || !response.body) throw new Error("HTTP " + response.status);
    const total = Number(response.headers.get("content-length")) || 0;
    const cipher = crypto.createCipheriv("aes-256-ctr", key, iv);
    const out = fs.createWriteStream(part, { mode: 0o600 });
    let done = 0, last = 0;
    for await (const chunk of Readable.fromWeb(response.body)) {
      if (job.aborted) throw new Error("ABORTED");
      done += chunk.length;
      if (!out.write(cipher.update(chunk))) await new Promise((r) => out.once("drain", r));
      if (total && Date.now() - last > 250) { last = Date.now(); sender.send("omlumar:offline-progress", { id, pct: Math.round((done / total) * 100) }); }
    }
    out.write(cipher.final());
    await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
    fs.renameSync(part, target);
    let posterName = null;
    if (poster) {
      try {
        const p = await net.fetch(new URL(poster, site).toString());
        const type = p.headers.get("content-type") || "";
        if (p.ok && /^image\//.test(type)) {
          posterName = crypto.randomBytes(8).toString("hex") + ".img";
          fs.writeFileSync(path.join(dir(), posterName), Buffer.from(await p.arrayBuffer()));
        }
      } catch {}
    }
    const i = load();
    if (i.items[id]) dropFiles(i.items[id]);
    i.items[id] = {
      title: String(title || "").slice(0, 200), teacher: String(teacher || "").slice(0, 120), minutes: Number(minutes) || 0,
      file: name, poster: posterName, key: key.toString("hex"), iv: iv.toString("hex"), size: done,
      savedAt: Date.now(), expiresAt: Number(expiresAt) || 0,
    };
    save();
    sender.send("omlumar:offline-progress", { id, pct: 100, done: true });
    return { ok: true };
  } catch (e) {
    fs.rm(part, { force: true }, () => {});
    sender.send("omlumar:offline-progress", { id, error: true });
    return { ok: false, error: String(e.message || e) };
  } finally {
    downloading.delete(id);
  }
}

// CTR mode: byte N of the file uses counter block N/16, so any range can be decrypted on its own.
function decipherAt(item, start) {
  const iv = Buffer.from(item.iv, "hex");
  let block = BigInt("0x" + iv.toString("hex")) + BigInt(Math.floor(start / 16));
  block &= (1n << 128n) - 1n;
  const counter = Buffer.from(block.toString(16).padStart(32, "0"), "hex");
  const d = crypto.createDecipheriv("aes-256-ctr", Buffer.from(item.key, "hex"), counter);
  const skip = start % 16;
  if (skip) d.update(Buffer.alloc(skip));
  return d;
}
function serveVideo(request, id) {
  const item = load().items[id];
  if (!item) return new Response("Not found", { status: 404 });
  if (item.expiresAt < Date.now()) return new Response("Expired", { status: 403 });
  const file = path.join(dir(), item.file), size = item.size;
  const range = /bytes=(\d*)-(\d*)/.exec(request.headers.get("range") || "");
  let start = 0, end = size - 1, status = 200;
  if (range) {
    status = 206;
    if (range[1] !== "") { start = Number(range[1]); if (range[2] !== "") end = Math.min(Number(range[2]), size - 1); }
    else if (range[2] !== "") start = Math.max(0, size - Number(range[2]));
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  const d = decipherAt(item, start);
  const plain = fs.createReadStream(file, { start, end }).pipe(d);
  const headers = { "Content-Type": "video/mp4", "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
  if (status === 206) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  return new Response(Readable.toWeb(plain), { status, headers });
}

// isTrusted(url): only Omlumar's own pages and the app's own offline page may use these.
function setup({ site, isTrusted, onOpenLibrary, onProtect }) {
  if (site) SITE = site;
  protocol.handle(SCHEME, (request) => {
    const u = new URL(request.url), id = safeId(u.pathname.replace(/^\/+/, ""));
    if (!id) return new Response("Not found", { status: 404 });
    if (u.host === "video") return serveVideo(request, id);
    if (u.host === "poster") {
      const item = load().items[id];
      if (!item?.poster) return new Response("Not found", { status: 404 });
      return new Response(fs.readFileSync(path.join(dir(), item.poster)), { headers: { "Content-Type": "image/jpeg" } });
    }
    return new Response("Not found", { status: 404 });
  });
  const guard = (fn) => (event, ...args) => {
    if (!isTrusted(event.senderFrame?.url || "")) throw new Error("NOT_ALLOWED");
    return fn(event, ...args);
  };
  ipcMain.handle("omlumar:offline-device", guard(() => ({ deviceId: load().deviceId, name: require("os").hostname().slice(0, 60) })));
  ipcMain.handle("omlumar:offline-list", guard(() => publicList()));
  ipcMain.handle("omlumar:offline-save", guard((event, data) => download(event.sender, data || {})));
  ipcMain.handle("omlumar:offline-remove", guard((_e, id) => { if (safeId(id)) remove(id); return publicList(); }));
  // After the server's answer on renewal: new dates for videos still bought, the rest removed.
  ipcMain.handle("omlumar:offline-renew", guard((_e, { valid = {}, revoked = [] } = {}) => {
    const i = load();
    for (const [id, until] of Object.entries(valid)) if (i.items[id] && Number(until) > 0) i.items[id].expiresAt = Number(until);
    save();
    for (const id of revoked) if (safeId(id)) remove(id);
    return publicList();
  }));
  // Saved videos belong to one account: another account signing in on this computer starts empty.
  ipcMain.handle("omlumar:offline-owner", guard((_e, owner) => {
    const i = load();
    if (!owner) { clear(); return publicList(); }
    if (i.owner && i.owner !== owner) clear();
    i.owner = String(owner);
    save();
    return publicList();
  }));
  ipcMain.handle("omlumar:offline-open", guard(() => { onOpenLibrary(); return true; }));
  ipcMain.handle("omlumar:protect", guard((_e, on) => { onProtect(!!on); return true; }));
}

module.exports = { setup, SCHEME };

"use strict";
const fileInput = document.getElementById("fileInput");
const playlistEl = document.getElementById("playlist");
const player = document.getElementById("player");
const currentTitleEl = document.getElementById("currentTitle");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const playPauseBtn = document.getElementById("playPauseBtn");
const shuffleBtn = document.getElementById("shuffleBtn");
const volumeSlider = document.getElementById("volume");
const urlInput = document.getElementById("urlInput");
const addUrlBtn = document.getElementById("addUrlBtn");
const loadFreeBtn = document.getElementById("loadFreeBtn");
const clearBtn = document.getElementById("clearBtn");
const clearLibraryBtn = document.getElementById("clearLibraryBtn");
const dedupeLibraryBtn = document.getElementById("dedupeLibraryBtn");
const libraryInfoEl = document.getElementById("libraryInfo");
const libraryStatusEl = document.getElementById("libraryStatus");
const spotifyBtn = document.getElementById("spotifyBtn");
const themePicker = document.getElementById("themePicker");
const coverInput = document.getElementById("coverInput");
const coverPendingEl = document.getElementById("coverPending");
const coverInfoEl = document.getElementById("coverInfo");
const coverStatusEl = document.getElementById("coverStatus");
const coverGalleryEl = document.getElementById("coverGallery");
const coverEditorEl = document.getElementById("coverEditor");
const clearCoversBtn = document.getElementById("clearCoversBtn");
const currentCoverEl = document.getElementById("currentCover");
let tracks = [];
let covers = [];
let pendingCovers = [];
let editingCoverId = null;
let currentIndex = -1;
let currentObjectUrl = null;
let persistRequested = false;
const THEMES = [
  { bg: "#e3f2ff", accent: "#3c7dff" }, { bg: "#ffe3f4", accent: "#ff4fa3" },
  { bg: "#f3e3ff", accent: "#a34dff" }, { bg: "#ffe9d9", accent: "#ff7a3c" },
  { bg: "#f0ffd9", accent: "#8bbd24" }, { bg: "#d9fff2", accent: "#00c39a" },
  { bg: "#d9f5ff", accent: "#0092ff" }, { bg: "#ffd9d9", accent: "#ff3c3c" },
  { bg: "#e2d9ff", accent: "#5b5bff" }, { bg: "#d9fffb", accent: "#00b9b0" },
  { bg: "#fffbd9", accent: "#ffb400" }, { bg: "#ffd9f0", accent: "#ff5bb8" },
  { bg: "#d9e6ff", accent: "#3c6dff" }, { bg: "#d9fff0", accent: "#00b86b" },
  { bg: "#ffe1d9", accent: "#ff6a4d" }, { bg: "#f2d9ff", accent: "#b44dff" },
  { bg: "#d9f0ff", accent: "#2b9cff" }, { bg: "#e7ffd9", accent: "#6abf00" },
  { bg: "#ffd9e7", accent: "#ff4d7a" }, { bg: "#d9fff9", accent: "#00a89c" }
];
function applyTheme(theme) {
  document.documentElement.style.setProperty("--bg-color", theme.bg);
  document.documentElement.style.setProperty("--accent-color", theme.accent);
  document.documentElement.style.setProperty("--accent-soft", hexToSoft(theme.accent));
  localStorage.setItem("kgb_theme", JSON.stringify(theme));
}
function hexToSoft(hex) {
  try {
    const h = hex.replace("#", "");
    const mix = (c) => Math.round((c + 255 * 2) / 3);
    return `rgb(${mix(parseInt(h.substring(0,2),16))}, ${mix(parseInt(h.substring(2,4),16))}, ${mix(parseInt(h.substring(4,6),16))})`;
  } catch { return "#dde5ff"; }
}
function initThemes() {
  themePicker.innerHTML = "";
  let current = THEMES[0];
  try { const s = localStorage.getItem("kgb_theme"); if (s) current = JSON.parse(s); } catch {}
  THEMES.forEach((theme) => {
    const dot = document.createElement("div");
    dot.className = "theme-dot";
    dot.style.background = theme.accent;
    dot.onclick = () => { applyTheme(theme); updateThemeSelection(theme); };
    themePicker.appendChild(dot);
  });
  applyTheme(current); updateThemeSelection(current);
}
function updateThemeSelection(theme) {
  const dots = themePicker.querySelectorAll(".theme-dot");
  dots.forEach((d) => d.classList.remove("selected"));
  const idx = THEMES.findIndex((t) => t.bg === theme.bg && t.accent === theme.accent);
  if (idx >= 0 && dots[idx]) dots[idx].classList.add("selected");
}
const STORAGE_KEY = "kgb_jukebox_tracks";
function loadStoredTracks() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(stored)) tracks = stored.filter((t) => t && t.type !== "local" && typeof t.url === "string");
  } catch { tracks = []; }
}
function saveStoredTracks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(
    tracks.filter((t) => t.type !== "local").map((t) => ({ type: t.type, name: t.name, url: t.url }))));
}
const DB_NAME = "kgb-jukebox";
const DB_STORE = "tracks";
const COVER_STORE = "covers";
let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error("IndexedDB niet beschikbaar")); return; }
    // Versie 2 voegt alleen de covers-store toe; bestaande tracks blijven staan.
    const req = window.indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE, { keyPath: "id" });
      if (!req.result.objectStoreNames.contains(COVER_STORE)) req.result.createObjectStore(COVER_STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Database openen mislukt"));
  });
  return dbPromise;
}
function idbRequest(makeRequest, storeName) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName || DB_STORE, "readwrite");
    const req = makeRequest(tx.objectStore(storeName || DB_STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Databasefout"));
    tx.onerror = () => reject(tx.error || new Error("Databasefout"));
  }));
}
const library = {
  all: () => idbRequest((s) => s.getAll()),
  put: (r) => idbRequest((s) => s.put(r)),
  remove: (id) => idbRequest((s) => s.delete(id)),
  clear: () => idbRequest((s) => s.clear()),
};
const coverDb = {
  all: () => idbRequest((s) => s.getAll(), COVER_STORE),
  put: (r) => idbRequest((s) => s.put(r), COVER_STORE),
  remove: (id) => idbRequest((s) => s.delete(id), COVER_STORE),
  clear: () => idbRequest((s) => s.clear(), COVER_STORE),
};
function newId() {
  return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
    : Date.now() + "-" + Math.random().toString(16).slice(2);
}
function setStatus(msg) { if (libraryStatusEl) libraryStatusEl.textContent = msg; }
function formatSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let n = bytes, i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return (i === 0 ? n : n.toFixed(1).replace(".", ",")) + " " + units[i];
}
async function updateLibraryInfo() {
  const local = tracks.filter((t) => t.type === "local");
  const total = local.reduce((s, t) => s + (t.size || 0), 0);
  let text = local.length
    ? `Bibliotheek: ${local.length} eigen nummer${local.length === 1 ? "" : "s"} · ${formatSize(total)} op dit toestel`
    : "Bibliotheek is leeg. Kies bestanden om je eigen muziek blijvend te bewaren.";
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est && est.quota) text += ` · browseropslag: ${formatSize(est.usage || 0)} van ${formatSize(est.quota)} gebruikt`;
    }
  } catch {}
  if (libraryInfoEl) libraryInfoEl.textContent = text;
}
async function requestPersistence() {
  if (persistRequested) return;
  persistRequested = true;
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch {}
}
async function loadLibrary() {
  try {
    const records = await library.all();
    const local = (records || []).filter((r) => r && r.blob)
      .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))
      .map((r) => ({ type: "local", id: r.id, name: r.name, size: r.size, blob: r.blob }));
    tracks = [...local, ...tracks.filter((t) => t.type !== "local")];
  } catch {
    setStatus("Bibliotheek laden lukte niet in deze browser. Online nummers werken nog wel.");
  }
  renderPlaylist(); updateLibraryInfo();
}
async function addFilesToLibrary(files) {
  if (!files.length) return;
  await requestPersistence();
  const existing = new Set(tracks.filter((t) => t.type === "local").map((t) => t.name + "|" + t.size));
  let added = 0, skipped = 0, failed = 0, quota = false;
  for (const file of files) {
    const key = file.name + "|" + file.size;
    if (existing.has(key)) { skipped++; continue; }
    const record = { id: newId(), name: file.name, size: file.size, type: file.type || "audio/*", addedAt: Date.now(), blob: file };
    try {
      await library.put(record);
      existing.add(key);
      tracks.push({ type: "local", id: record.id, name: record.name, size: record.size, blob: file });
      added++;
    } catch (err) {
      failed++;
      if (err && (err.name === "QuotaExceededError" || /quota/i.test(String(err.message || "")))) { quota = true; break; }
    }
  }
  renderPlaylist(); updateLibraryInfo();
  if (quota) {
    setStatus("Opslag vol: niet alle nummers konden bewaard worden. Verwijder eerst nummers uit de bibliotheek.");
  } else if (added || skipped || failed) {
    const parts = [];
    if (added) parts.push(`${added} nummer${added === 1 ? "" : "s"} toegevoegd aan je bibliotheek`);
    if (skipped) parts.push(`${skipped} al aanwezig, overgeslagen`);
    if (failed) parts.push(`${failed} niet gelukt`);
    setStatus(parts.join(" · ") + ".");
  }
}
async function removeFromLibrary(index) {
  const track = tracks[index];
  if (!track || track.type !== "local") return;
  try { await library.remove(track.id); } catch {}
  if (index === currentIndex) stopPlayback();
  tracks.splice(index, 1);
  if (currentIndex > index) currentIndex--;
  renderPlaylist(); updateLibraryInfo();
  setStatus("Nummer verwijderd uit je bibliotheek.");
}
async function clearLibrary() {
  const count = tracks.filter((t) => t.type === "local").length;
  if (!count) { setStatus("Je bibliotheek is al leeg."); return; }
  if (!window.confirm(`Alle ${count} eigen nummers uit de bibliotheek op dit toestel verwijderen?`)) return;
  try { await library.clear(); } catch {}
  if (tracks[currentIndex] && tracks[currentIndex].type === "local") stopPlayback();
  tracks = tracks.filter((t) => t.type !== "local");
  currentIndex = -1;
  renderPlaylist(); updateLibraryInfo();
  setStatus("Bibliotheek gewist. Online nummers zijn blijven staan.");
}

async function dedupeLibrary() {
  const local = tracks.filter((t) => t.type === "local");
  if (!local.length) { setStatus("Je bibliotheek is leeg."); return; }
  const seen = new Map(); const dupes = [];
  for (const t of local) {
    const key = t.name.toLowerCase().replace(/\.[a-z0-9]+$/i, "").replace(/\s+/g, " ").trim();
    if (seen.has(key)) dupes.push(t); else seen.set(key, t);
  }
  if (!dupes.length) { setStatus("Geen dubbele nummers gevonden."); return; }
  if (!window.confirm(`${dupes.length} dubbele nummer${dupes.length === 1 ? "" : "s"} gevonden. Van elk nummer blijft één exemplaar staan. Dubbels verwijderen?`)) return;
  const dupeIds = new Set(dupes.map((t) => t.id));
  for (const t of dupes) { try { await library.remove(t.id); } catch {} }
  if (tracks[currentIndex] && dupeIds.has(tracks[currentIndex].id)) stopPlayback();
  tracks = tracks.filter((t) => !dupeIds.has(t.id));
  currentIndex = -1;
  renderPlaylist(); updateLibraryInfo();
  setStatus(`${dupes.length} dubbele nummer${dupes.length === 1 ? "" : "s"} verwijderd.`);
}
function normalizeText(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function coverForTrack(track) {
  const name = normalizeText(track && track.name);
  if (!name) return null;
  let best = null;
  for (const c of covers) {
    const kw = normalizeText(c.keyword);
    if (kw && name.includes(kw) && (!best || kw.length > normalizeText(best.keyword).length)) best = c;
  }
  return best;
}
function linkedCount(cover) {
  const kw = normalizeText(cover.keyword);
  if (!kw) return 0;
  return tracks.filter((t) => normalizeText(t.name).includes(kw)).length;
}
function setCoverStatus(msg) { if (coverStatusEl) coverStatusEl.textContent = msg; }
function updateCoverInfo() {
  if (!coverInfoEl) return;
  if (!covers.length) { coverInfoEl.textContent = "Nog geen hoezen. Kies foto's van je CD-hoezen om te beginnen."; return; }
  const total = covers.reduce((s, c) => s + (c.size || 0), 0);
  const unlinked = covers.filter((c) => linkedCount(c) === 0).length;
  coverInfoEl.textContent = `${covers.length} hoes${covers.length === 1 ? "" : "en"} · ${formatSize(total)} op dit toestel` +
    (unlinked ? ` · ${unlinked} nog niet gekoppeld aan een nummer` : " · allemaal gekoppeld");
}
function renderCovers() {
  if (coverGalleryEl) {
    coverGalleryEl.innerHTML = "";
    covers.forEach((c) => {
      const count = linkedCount(c);
      const item = document.createElement("div");
      item.className = "cover-item" + (count === 0 ? " unlinked" : "");
      item.title = "Tik om trefwoord te wijzigen of hoes te verwijderen";
      const img = document.createElement("img");
      img.src = c.url; img.alt = c.keyword || c.name;
      const kw = document.createElement("div");
      kw.className = "cover-keyword";
      kw.textContent = c.keyword || "(geen trefwoord)";
      const cnt = document.createElement("div");
      cnt.className = "cover-count";
      cnt.textContent = count === 0 ? "nog niet gekoppeld" : `${count} nummer${count === 1 ? "" : "s"}`;
      item.append(img, kw, cnt);
      item.onclick = () => { editingCoverId = c.id; renderCoverEditor(); };
      coverGalleryEl.appendChild(item);
    });
  }
  updateCoverInfo();
  renderCoverEditor();
}
function renderCoverEditor() {
  if (!coverEditorEl) return;
  coverEditorEl.innerHTML = "";
  const cover = covers.find((c) => c.id === editingCoverId);
  if (!cover) return;
  const box = document.createElement("div");
  box.className = "cover-editor-box";
  const img = document.createElement("img");
  img.src = cover.url; img.alt = cover.keyword || cover.name;
  const label = document.createElement("label");
  label.textContent = "Trefwoord (artiest of album)";
  const input = document.createElement("input");
  input.type = "text"; input.value = cover.keyword || "";
  input.placeholder = "Bijv. Corry Konings";
  label.appendChild(input);
  box.append(img, label);
  const actions = document.createElement("div");
  actions.className = "cover-actions";
  const saveBtn = document.createElement("button");
  saveBtn.type = "button"; saveBtn.className = "primary-btn"; saveBtn.textContent = "Bewaren";
  saveBtn.onclick = async () => {
    cover.keyword = input.value.trim();
    try { await coverDb.put({ id: cover.id, name: cover.name, size: cover.size, origSize: cover.origSize, keyword: cover.keyword, addedAt: cover.addedAt, blob: cover.blob }); } catch {}
    editingCoverId = null;
    renderCovers(); renderPlaylist(); updateNowPlayingCover();
    setCoverStatus(cover.keyword ? `Hoes gekoppeld aan ${linkedCount(cover)} nummer(s) met "${cover.keyword}".` : "Trefwoord gewist; deze hoes hangt nu nergens aan.");
  };
  const delBtn = document.createElement("button");
  delBtn.type = "button"; delBtn.className = "ghost-btn"; delBtn.textContent = "Hoes verwijderen";
  delBtn.onclick = async () => {
    if (!window.confirm("Deze hoes verwijderen? Je muziek blijft staan.")) return;
    try { await coverDb.remove(cover.id); } catch {}
    URL.revokeObjectURL(cover.url);
    covers = covers.filter((c) => c.id !== cover.id);
    editingCoverId = null;
    renderCovers(); renderPlaylist(); updateNowPlayingCover();
    setCoverStatus("Hoes verwijderd.");
  };
  const closeBtn = document.createElement("button");
  closeBtn.type = "button"; closeBtn.className = "ghost-btn"; closeBtn.textContent = "Sluiten";
  closeBtn.onclick = () => { editingCoverId = null; renderCoverEditor(); };
  actions.append(saveBtn, delBtn, closeBtn);
  coverEditorEl.append(box, actions);
  input.focus();
}
async function loadCovers() {
  try {
    const records = await coverDb.all();
    covers = (records || []).filter((r) => r && r.blob)
      .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))
      .map((r) => ({ id: r.id, name: r.name, size: r.size, origSize: r.origSize, keyword: r.keyword || "", addedAt: r.addedAt, blob: r.blob, url: URL.createObjectURL(r.blob) }));
  } catch {
    setCoverStatus("Hoezen laden lukte niet in deze browser.");
  }
  renderCovers(); renderPlaylist(); updateNowPlayingCover();
}
function keywordFromFilename(name) {
  const base = String(name || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
  if (!base || /^(img|dsc|pxl|photo|foto|image|afbeelding|scan|screenshot)[\s\d]*$/i.test(base)) return "";
  if (/^[\d\s]+$/.test(base)) return "";
  if (/[0-9a-f]{8,}[\s-][0-9a-f]{4,}/i.test(base)) return "";
  return base;
}
function renderPendingCovers() {
  if (!coverPendingEl) return;
  coverPendingEl.innerHTML = "";
  if (!pendingCovers.length) return;
  pendingCovers.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "cover-pending-item";
    const img = document.createElement("img");
    img.src = p.previewUrl; img.alt = p.file.name;
    const label = document.createElement("label");
    label.textContent = "Trefwoord voor deze hoes";
    const input = document.createElement("input");
    input.type = "text"; input.value = p.keyword;
    input.placeholder = "Bijv. Corry Konings";
    input.oninput = () => { pendingCovers[i].keyword = input.value; };
    label.appendChild(input);
    row.append(img, label);
    coverPendingEl.appendChild(row);
  });
  const actions = document.createElement("div");
  actions.className = "cover-actions";
  const saveBtn = document.createElement("button");
  saveBtn.type = "button"; saveBtn.className = "primary-btn";
  saveBtn.textContent = pendingCovers.length === 1 ? "Hoes bewaren" : `${pendingCovers.length} hoezen bewaren`;
  saveBtn.onclick = savePendingCovers;
  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button"; cancelBtn.className = "ghost-btn"; cancelBtn.textContent = "Annuleren";
  cancelBtn.onclick = () => {
    pendingCovers.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    pendingCovers = []; renderPendingCovers();
  };
  actions.append(saveBtn, cancelBtn);
  coverPendingEl.appendChild(actions);
}
function resizeImage(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const max = 800;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      if (scale >= 1 && file.size < 400000) { resolve(file); return; }
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}
async function savePendingCovers() {
  if (!pendingCovers.length) return;
  await requestPersistence();
  const existing = new Set(covers.map((c) => c.name + "|" + (c.origSize || c.size)));
  let added = 0, skipped = 0, failed = 0;
  for (const p of pendingCovers) {
    const key = p.file.name + "|" + p.file.size;
    if (existing.has(key)) { skipped++; continue; }
    try {
      const blob = await resizeImage(p.file);
      const record = { id: newId(), name: p.file.name, size: blob.size, origSize: p.file.size, keyword: (p.keyword || "").trim(), addedAt: Date.now(), blob };
      await coverDb.put(record);
      existing.add(key);
      covers.push({ ...record, url: URL.createObjectURL(blob) });
      added++;
    } catch { failed++; }
    URL.revokeObjectURL(p.previewUrl);
  }
  pendingCovers = [];
  renderPendingCovers(); renderCovers(); renderPlaylist(); updateNowPlayingCover();
  const parts = [];
  if (added) parts.push(`${added} hoes${added === 1 ? "" : "en"} bewaard`);
  if (skipped) parts.push(`${skipped} al aanwezig, overgeslagen`);
  if (failed) parts.push(`${failed} niet gelukt`);
  setCoverStatus(parts.join(" · ") + (added ? ". Tik op een hoes om het trefwoord aan te passen." : "."));
}
function updateNowPlayingCover() {
  if (!currentCoverEl) return;
  const track = tracks[currentIndex];
  const cover = track ? coverForTrack(track) : null;
  if (cover) {
    currentCoverEl.src = cover.url;
    currentCoverEl.alt = cover.keyword || "";
    currentCoverEl.hidden = false;
  } else {
    currentCoverEl.hidden = true;
    currentCoverEl.removeAttribute("src");
  }
}
function renderPlaylist() {
  playlistEl.innerHTML = "";
  if (!tracks.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Nog geen nummers. Kies eigen bestanden of voeg een online nummer toe.";
    playlistEl.appendChild(li);
    return;
  }
  tracks.forEach((t, i) => {
    const li = document.createElement("li");
    li.dataset.index = i;
    li.className = i === currentIndex ? "active" : "";
    const cover = coverForTrack(t);
    if (cover) {
      const thumb = document.createElement("img");
      thumb.className = "track-thumb";
      thumb.src = cover.url;
      thumb.alt = "";
      thumb.loading = "lazy";
      li.appendChild(thumb);
    }
    const name = document.createElement("span");
    name.className = "track-name";
    name.textContent = t.name;
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = t.type === "local" ? "eigen" : t.type === "free" ? "free" : "url";
    li.append(name, badge);
    if (t.type === "local") {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.textContent = "Verwijder";
      del.setAttribute("aria-label", "Verwijder uit bibliotheek: " + t.name);
      del.onclick = (e) => { e.stopPropagation(); removeFromLibrary(i); };
      li.appendChild(del);
    }
    li.onclick = () => playTrack(i);
    playlistEl.appendChild(li);
  });
}
function stopPlayback() {
  player.pause();
  player.removeAttribute("src");
  if (currentObjectUrl) { URL.revokeObjectURL(currentObjectUrl); currentObjectUrl = null; }
  currentTitleEl.textContent = "Nog niets gekozen";
  if (currentCoverEl) { currentCoverEl.hidden = true; currentCoverEl.removeAttribute("src"); }
}
function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const track = tracks[index];
  if (currentObjectUrl) { URL.revokeObjectURL(currentObjectUrl); currentObjectUrl = null; }
  if (track.type === "local" && track.blob) {
    currentObjectUrl = URL.createObjectURL(track.blob);
    player.src = currentObjectUrl;
  } else {
    player.src = track.url;
  }
  player.play().catch(() => {});
  currentTitleEl.textContent = track.name;
  updateNowPlayingCover();
  renderPlaylist();
}
fileInput.onchange = async () => {
  const files = Array.from(fileInput.files || []);
  fileInput.value = "";
  await addFilesToLibrary(files);
};
addUrlBtn.onclick = () => {
  const url = urlInput.value.trim();
  if (!url) return;
  let name = "Online nummer";
  try { name = decodeURIComponent(url.split("/").filter(Boolean).pop() || name); } catch {}
  tracks.push({ type: "url", name, url });
  urlInput.value = "";
  saveStoredTracks(); renderPlaylist();
};
urlInput.addEventListener("keydown", (e) => { if (e.key === "Enter") addUrlBtn.onclick(); });
const FREE_TRACKS = [
  { name: "Free Sample 1 (3s)", url: "https://samplelib.com/lib/preview/mp3/sample-3s.mp3" },
  { name: "Free Sample 2 (12s)", url: "https://samplelib.com/lib/preview/mp3/sample-12s.mp3" },
  { name: "Free Sample 3 (30s)", url: "https://samplelib.com/lib/preview/mp3/sample-30s.mp3" },
];
loadFreeBtn.onclick = () => {
  FREE_TRACKS.forEach((ft) => {
    if (!tracks.some((t) => t.url === ft.url)) tracks.push({ type: "free", name: ft.name, url: ft.url });
  });
  saveStoredTracks(); renderPlaylist();
};
clearBtn.onclick = () => {
  if (tracks[currentIndex] && tracks[currentIndex].type !== "local") stopPlayback();
  tracks = tracks.filter((t) => t.type === "local");
  currentIndex = -1;
  saveStoredTracks(); renderPlaylist();
  setStatus("Online playlist gewist. Je eigen bibliotheek is blijven staan.");
};
if (clearLibraryBtn) clearLibraryBtn.onclick = clearLibrary;
if (dedupeLibraryBtn) dedupeLibraryBtn.onclick = dedupeLibrary;
if (coverInput) coverInput.onchange = () => {
  const files = Array.from(coverInput.files || []).filter((f) => f.type.startsWith("image/"));
  coverInput.value = "";
  pendingCovers = files.map((file) => ({ file, keyword: keywordFromFilename(file.name), previewUrl: URL.createObjectURL(file) }));
  renderPendingCovers();
  if (files.length) setCoverStatus("Vul per hoes een trefwoord in en tik op bewaren.");
};
if (clearCoversBtn) clearCoversBtn.onclick = async () => {
  if (!covers.length) { setCoverStatus("Er zijn nog geen hoezen."); return; }
  if (!window.confirm(`Alle ${covers.length} hoezen verwijderen? Je muziek blijft staan.`)) return;
  try { await coverDb.clear(); } catch {}
  covers.forEach((c) => URL.revokeObjectURL(c.url));
  covers = []; editingCoverId = null;
  renderCovers(); renderPlaylist(); updateNowPlayingCover();
  setCoverStatus("Alle hoezen verwijderd. Je muziek is blijven staan.");
};
prevBtn.onclick = () => { if (tracks.length) playTrack(currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1); };
nextBtn.onclick = () => { if (tracks.length) playTrack((currentIndex + 1) % tracks.length); };
shuffleBtn.onclick = () => { if (tracks.length) playTrack(Math.floor(Math.random() * tracks.length)); };
playPauseBtn.onclick = () => {
  if (!player.src && tracks.length) { playTrack(0); return; }
  if (player.paused) player.play().catch(() => {}); else player.pause();
};
volumeSlider.oninput = (e) => { player.volume = parseFloat(e.target.value); };
player.addEventListener("ended", () => { if (tracks.length) playTrack((currentIndex + 1) % tracks.length); });
spotifyBtn.onclick = () => {
  window.location.href = "spotify://";
  setTimeout(() => { window.location.href = "https://open.spotify.com"; }, 1200);
};
initThemes();
loadStoredTracks();
renderPlaylist();
player.volume = 0.8;
loadLibrary();
loadCovers();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js").catch(() => {});

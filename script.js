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
const coverRetryBtn = document.getElementById("coverRetryBtn");
const coverPackageInput = document.getElementById("coverPackageInput");
const clearKeywordlessCoversBtn = document.getElementById("clearKeywordlessCoversBtn");
const fetchArtistPhotosBtn = document.getElementById("fetchArtistPhotosBtn");
const cancelArtistPhotosBtn = document.getElementById("cancelArtistPhotosBtn");
const currentCoverEl = document.getElementById("currentCover");
let tracks = [];
let covers = [];
let pendingCovers = [];
let editingCoverId = null;
let currentIndex = -1;
let currentObjectUrl = null;
let persistRequested = false;
let decadeFilter = "all";
let trackYearsCache = null;
let yearFetchState = null;
let playQueue = [];
let playHistory = [];
let partyMode = false;
let quizState = { active: false, score: 0, total: 0, timer: null, answer: "", answered: true };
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
// Pastelkleuren: zelfde palet als SmartCalendar (SmartShop-kleuren)
const PASTEL_BG_CHOICES = ["#FCE4EC","#E1BEE7","#BBDEFB","#C8E6C9","#FFF9C4","#FFE0B2","#B2EBF2","#FFFFFF",
  "#F8BBD0","#B3E5FC","#B2DFDB","#F0F4C3","#FFCDD2","#EEEEEE","#FFC1E3","#D1C4E9","#D7CCC8",
  "#DCEDC8","#FFF59D","#A5D6A7","#FFAB91","#CE93D8","#80DEEA","#B0BEC5","#CFD8DC","#FFFDE7",
  "#FFE57F","#FFCCBC","#E6EE9C","#C5CAE9","#FFF8E1"];
const PASTEL_BORDER_CHOICES = ["#F48FB1","#CE93D8","#90CAF9","#A5D6A7","#FFF59D","#FFAB91","#80DEEA",
  "#F8BBD0","#E1BEE7","#BBDEFB","#B3E5FC","#B2DFDB","#C8E6C9","#F0F4C3","#FFF9C4","#FFE0B2",
  "#FFCDD2","#EEEEEE","#FFC1E3","#B2EBF2","#D1C4E9","#D7CCC8","#DCEDC8","#B0BEC5","#CFD8DC",
  "#FFFDE7","#FFE57F","#FFCCBC","#E6EE9C","#C5CAE9","#FFF8E1"];
let pastelColors = { bg: "#FCE4EC", border: "#F48FB1" };
function hexRgb(hex) {
  const h = String(hex || "").replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.substring(i, i + 2), 16));
}
function rgbHex(rgb) {
  return "#" + rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("").toUpperCase();
}
function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  if (!A || !B) return a;
  return rgbHex(A.map((c, i) => c + (B[i] - c) * t));
}
function luminance(hex) {
  const rgb = hexRgb(hex); if (!rgb) return 1;
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}
function contrastRatio(a, b) {
  const l1 = luminance(a), l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
// Maak van de randkleur een accent dat met witte tekst leesbaar blijft (>= 4,5:1)
function accentFromBorder(border) {
  let accent = border;
  for (let i = 0; i < 24 && contrastRatio(accent, "#FFFFFF") < 4.5; i++) accent = mixHex(accent, "#000000", 0.12);
  return accent;
}
// Eigen achtergrondkleur wordt zacht pastel gemaakt, zodat donkere tekst leesbaar blijft
function softenBg(hex) {
  let bg = hex;
  for (let i = 0; i < 24 && contrastRatio(bg, "#263238") < 7; i++) bg = mixHex(bg, "#FFFFFF", 0.18);
  return bg;
}
function applyPastelColors() {
  if (themeMode !== "pastel") return;
  const bg = softenBg(pastelColors.bg);
  const border = pastelColors.border;
  const root = document.documentElement.style;
  root.setProperty("--bg-color", bg);
  root.setProperty("--bg-gradient", `linear-gradient(160deg, ${bg} 0%, ${mixHex(bg, border, 0.35)} 55%, ${mixHex(bg, "#FFFFFF", 0.45)} 100%)`);
  root.setProperty("--border-soft", border);
  root.setProperty("--arch-border", border);
  root.setProperty("--accent-2", border);
  root.setProperty("--accent-color", accentFromBorder(border));
  root.setProperty("--on-accent", "#FFFFFF");
  root.setProperty("--accent-soft", mixHex(border, "#FFFFFF", 0.55));
  root.setProperty("--surface-soft", mixHex(bg, "#FFFFFF", 0.35));
  root.setProperty("--surface-faint", mixHex(bg, "#FFFFFF", 0.75));
  const rgb = hexRgb(border);
  if (rgb) root.setProperty("--arch-glow", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},.45)`);
  root.setProperty("--pastel-1", mixHex(bg, "#FFFFFF", 0.25));
  root.setProperty("--pastel-2", mixHex(border, "#FFFFFF", 0.65));
  root.setProperty("--pastel-3", mixHex(bg, border, 0.3));
  root.setProperty("--pastel-4", mixHex(border, "#FFFFFF", 0.82));
  const meta = document.getElementById("themeColorMeta");
  if (meta) meta.setAttribute("content", border);
  updatePastelSelection();
}
function savePastelColors() {
  try { localStorage.setItem("kgb_jukebox_pastel_colors", JSON.stringify(pastelColors)); } catch {}
}
function updatePastelSelection() {
  document.querySelectorAll("[data-pastel-bg]").forEach((b) =>
    b.classList.toggle("selected", b.dataset.pastelBg.toUpperCase() === pastelColors.bg.toUpperCase()));
  document.querySelectorAll("[data-pastel-border]").forEach((b) =>
    b.classList.toggle("selected", b.dataset.pastelBorder.toUpperCase() === pastelColors.border.toUpperCase()));
  const bgCustom = document.getElementById("pastelBgCustom");
  const borderCustom = document.getElementById("pastelBorderCustom");
  if (bgCustom && hexRgb(pastelColors.bg)) bgCustom.value = pastelColors.bg;
  if (borderCustom && hexRgb(pastelColors.border)) borderCustom.value = pastelColors.border;
}
function initPastelColors() {
  try {
    const s = JSON.parse(localStorage.getItem("kgb_jukebox_pastel_colors") || "null");
    if (s && hexRgb(s.bg) && hexRgb(s.border)) pastelColors = { bg: s.bg, border: s.border };
  } catch {}
  const bgBox = document.getElementById("pastelBgSwatches");
  const borderBox = document.getElementById("pastelBorderSwatches");
  if (bgBox) PASTEL_BG_CHOICES.forEach((c) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pastel-swatch"; b.style.background = c;
    b.dataset.pastelBg = c; b.title = c; b.setAttribute("aria-label", "Achtergrondkleur " + c);
    b.onclick = () => { pastelColors.bg = c; savePastelColors(); applyPastelColors(); };
    bgBox.appendChild(b);
  });
  if (borderBox) PASTEL_BORDER_CHOICES.forEach((c) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "pastel-swatch"; b.style.background = c;
    b.dataset.pastelBorder = c; b.title = c; b.setAttribute("aria-label", "Randkleur " + c);
    b.onclick = () => { pastelColors.border = c; savePastelColors(); applyPastelColors(); };
    borderBox.appendChild(b);
  });
  const bgCustom = document.getElementById("pastelBgCustom");
  if (bgCustom) bgCustom.addEventListener("input", () => { pastelColors.bg = bgCustom.value.toUpperCase(); savePastelColors(); applyPastelColors(); });
  const borderCustom = document.getElementById("pastelBorderCustom");
  if (borderCustom) borderCustom.addEventListener("input", () => { pastelColors.border = borderCustom.value.toUpperCase(); savePastelColors(); applyPastelColors(); });
}
let currentDotTheme = THEMES[0];
let themeMode = "pastel";
function applyTheme(theme) {
  currentDotTheme = theme;
  try { localStorage.setItem("kgb_theme", JSON.stringify(theme)); } catch {}
  if (themeMode !== "klassiek") return;
  ["--accent-2", "--on-accent", "--border-soft", "--arch-border", "--arch-glow", "--surface-soft", "--surface-faint", "--pastel-1", "--pastel-2", "--pastel-3", "--pastel-4"].forEach((v) => document.documentElement.style.removeProperty(v));
  document.documentElement.style.setProperty("--bg-color", theme.bg);
  document.documentElement.style.setProperty("--bg-gradient", `linear-gradient(180deg, ${theme.bg}, ${theme.bg})`);
  document.documentElement.style.setProperty("--accent-color", theme.accent);
  document.documentElement.style.setProperty("--accent-soft", hexToSoft(theme.accent));
}
function applyThemeMode(mode) {
  themeMode = ["klassiek", "pastel", "donker"].includes(mode) ? mode : "pastel";
  document.documentElement.dataset.theme = themeMode;
  try { localStorage.setItem("kgb_jukebox_theme_mode", themeMode); } catch {}
  const meta = document.getElementById("themeColorMeta");
  if (meta) meta.setAttribute("content", themeMode === "pastel" ? pastelColors.border : themeMode === "donker" ? "#121826" : currentDotTheme.bg);
  document.querySelectorAll("[data-theme-mode]").forEach((b) => {
    const sel = b.dataset.themeMode === themeMode;
    b.classList.toggle("selected", sel);
    b.setAttribute("aria-pressed", sel ? "true" : "false");
  });
  if (themeMode === "klassiek") applyTheme(currentDotTheme);
  else if (themeMode === "pastel") applyPastelColors();
  else ["--bg-color", "--bg-gradient", "--accent-color", "--accent-soft", "--accent-2", "--on-accent", "--border-soft", "--arch-border", "--arch-glow", "--surface-soft", "--surface-faint", "--pastel-1", "--pastel-2", "--pastel-3", "--pastel-4"].forEach((v) => document.documentElement.style.removeProperty(v));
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
  currentDotTheme = current;
  // Professionele standaard (2026-12-29): donker met pastel/neon lichtjes.
  // Alleen voor wie nog geen keuze bewaarde; een bestaande keuze blijft staan.
  let mode = "donker";
  try { mode = localStorage.getItem("kgb_jukebox_theme_mode") || "donker"; } catch {}
  initPastelColors();
  document.querySelectorAll("[data-theme-mode]").forEach((b) => {
    b.onclick = () => applyThemeMode(b.dataset.themeMode);
  });
  applyThemeMode(mode);
  updateThemeSelection(current);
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
// Hoezen staan in een eigen database, los van de (grote) muziekbibliotheek,
// zodat hoezen laden nooit hoeft te wachten op duizenden nummers.
const COVER_DB_NAME = "kgb-jukebox-covers";
const COVER_STORE = "covers";
function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(message || "Time-out")), ms)),
  ]);
}
function openNamedDb(name, version, stores) {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error("IndexedDB niet beschikbaar")); return; }
    const req = version ? window.indexedDB.open(name, version) : window.indexedDB.open(name);
    req.onupgradeneeded = () => {
      (stores || []).forEach((store) => {
        if (!req.result.objectStoreNames.contains(store)) req.result.createObjectStore(store, { keyPath: "id" });
      });
    };
    req.onsuccess = () => {
      const db = req.result;
      // Geef de verbinding vrij als een ander tabblad/venster een upgrade nodig heeft.
      db.onversionchange = () => { try { db.close(); } catch {} };
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error("Database openen mislukt"));
    req.onblocked = () => reject(new Error("Database geblokkeerd door een ander venster van de jukebox"));
  });
}
let dbPromise = null;
function openDb() {
  if (!dbPromise) {
    // Versie 2 voegde de covers-store toe; bestaande tracks blijven staan.
    dbPromise = withTimeout(openNamedDb(DB_NAME, 2, [DB_STORE, COVER_STORE]), 15000, "Bibliotheek openen duurde te lang")
      .catch((err) => { dbPromise = null; throw err; });
  }
  return dbPromise;
}
let coverDbPromise = null;
function openCoverDb() {
  if (!coverDbPromise) {
    coverDbPromise = withTimeout(openNamedDb(COVER_DB_NAME, 1, [COVER_STORE]), 10000, "Hoezen-database openen duurde te lang")
      .catch((err) => { coverDbPromise = null; throw err; });
  }
  return coverDbPromise;
}
function idbRequest(openFn, storeName, mode, makeRequest, timeoutMs) {
  const work = openFn().then((db) => new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(storeName, mode || "readwrite"); }
    catch (err) { reject(err); return; }
    const req = makeRequest(tx.objectStore(storeName));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Databasefout"));
    tx.onerror = () => reject(tx.error || new Error("Databasefout"));
    tx.onabort = () => reject(tx.error || new Error("Databasebewerking afgebroken"));
  }));
  return withTimeout(work, timeoutMs || 15000, "Databasebewerking duurde te lang");
}
const library = {
  get: (id) => idbRequest(openDb, DB_STORE, "readonly", (s) => s.get(id)),
  put: (r) => idbRequest(openDb, DB_STORE, "readwrite", (s) => s.put(r), 30000),
  remove: (id) => idbRequest(openDb, DB_STORE, "readwrite", (s) => s.delete(id)),
  clear: () => idbRequest(openDb, DB_STORE, "readwrite", (s) => s.clear(), 30000),
};
async function loadLibraryMeta() {
  const db = await openDb();
  const work = new Promise((resolve, reject) => {
    const out = [];
    let tx;
    try { tx = db.transaction(DB_STORE, "readonly"); }
    catch (err) { reject(err); return; }
    const req = tx.objectStore(DB_STORE).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        const r = cursor.value || {};
        if (r.blob) out.push({ id: r.id, name: r.name, size: r.size, addedAt: r.addedAt });
        cursor.continue();
      } else resolve(out);
    };
    req.onerror = () => reject(req.error || new Error("Databasefout"));
    tx.onerror = () => reject(tx.error || new Error("Databasefout"));
    tx.onabort = () => reject(tx.error || new Error("Databasebewerking afgebroken"));
  });
  return withTimeout(work, 60000, "Bibliotheek laden duurde te lang");
}
const coverDb = {
  all: () => idbRequest(openCoverDb, COVER_STORE, "readonly", (s) => s.getAll(), 10000),
  put: (r) => idbRequest(openCoverDb, COVER_STORE, "readwrite", (s) => s.put(r), 15000),
  remove: (id) => idbRequest(openCoverDb, COVER_STORE, "readwrite", (s) => s.delete(id)),
  clear: () => idbRequest(openCoverDb, COVER_STORE, "readwrite", (s) => s.clear()),
};
// Eenmalige overname van hoezen uit de oude gedeelde database (versie 2),
// als die er zijn. Faalt dit, dan blijft de nieuwe database gewoon werken.
async function migrateOldCovers() {
  try {
    if (localStorage.getItem("kgb_covers_migrated") === "1") return;
  } catch {}
  const existing = await coverDb.all();
  if (existing && existing.length) {
    try { localStorage.setItem("kgb_covers_migrated", "1"); } catch {}
    return;
  }
  const oldDb = await withTimeout(openNamedDb(DB_NAME, null, []), 8000, "Oude database openen duurde te lang");
  try {
    if (!oldDb.objectStoreNames.contains(COVER_STORE)) {
      try { localStorage.setItem("kgb_covers_migrated", "1"); } catch {}
      return;
    }
    const records = await withTimeout(new Promise((resolve, reject) => {
      const req = oldDb.transaction(COVER_STORE, "readonly").objectStore(COVER_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error || new Error("Databasefout"));
    }), 8000, "Oude hoezen lezen duurde te lang");
    for (const r of records) {
      if (r && r.blob) await coverDb.put(r);
    }
    try { localStorage.setItem("kgb_covers_migrated", "1"); } catch {}
  } finally {
    try { oldDb.close(); } catch {}
  }
}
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
    // Alleen titels/groottes laden; de audio zelf blijft in de database
    // tot een nummer echt wordt afgespeeld.
    const records = await loadLibraryMeta();
    const local = (records || [])
      .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))
      .map((r) => ({ type: "local", id: r.id, name: r.name, size: r.size }));
    tracks = [...local, ...tracks.filter((t) => t.type !== "local")];
  } catch {
    setStatus("Bibliotheek laden lukte niet in deze browser. Online nummers werken nog wel. Wis geen sitegegevens; sluit de app en open hem opnieuw.");
  }
  renderPlaylist(); updateLibraryInfo();
  // Hoezen opnieuw koppelen nu de titels bekend zijn.
  renderCovers(); updateNowPlayingCover();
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
      tracks.push({ type: "local", id: record.id, name: record.name, size: record.size });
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
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
// Woorden die op zichzelf te generiek zijn om een hoes aan een nummer te
// koppelen; ze tellen alleen mee als onderdeel van een langere match.
const COVER_STOPWORDS = new Set(["the", "and", "en", "of", "van", "de", "het", "een",
  "best", "hits", "greatest", "super", "oldies", "gold", "collection", "collectie",
  "verzamel", "album", "cd", "vol", "volume", "disc", "essential", "ultimate",
  "complete", "definitive", "anthology", "klassiekers", "successen", "feat", "ft",
  "presents", "presenteert", "top", "alle", "goed"]);
const TOKEN_ALIASES = { en: "and", featuring: "feat", ft: "feat", mister: "mr", saint: "st" };
function matchTokens(s) {
  let raw = String(s || "");
  // Haakjes-teksten die niets over de artiest zeggen weghalen,
  // bijv. (remix), [live], (radio edit); andere haakjes blijven staan.
  raw = raw.replace(/[\(\[][^\)\]]*(remix|live|radio edit|edit|version|versie|remaster\w*|acoustic|akoestisch|instrumental|karaoke|bonus|explicit|clean|mono|stereo|single|album version|original)[^\)\]]*[\)\]]/gi, " ");
  // CamelCase en bestandsnaam-achtige titels uit elkaar halen.
  raw = raw.replace(/([a-z])([A-Z])/g, "$1 $2");
  const toks = normalizeText(raw).split(" ").filter(Boolean)
    .map((t) => TOKEN_ALIASES[t] || t);
  // Tracknummers vooraan negeren: "004 Barry White", "06 Big City Nights", "CD1 ...".
  while (toks.length > 1 && (/^\d{1,3}$/.test(toks[0]) || /^(cd|disc|kant)\d*$/.test(toks[0]))) toks.shift();
  if (toks[0] === "the") toks.shift();
  return toks;
}
function trackNorm(track) {
  if (!track) return "";
  if (track._norm === undefined) track._norm = matchTokens(track.name).join(" ");
  return track._norm;
}
function trackTokens(track) {
  if (!track) return new Set();
  if (track._tokens === undefined) track._tokens = new Set(matchTokens(track.name));
  return track._tokens;
}
function coverKw(cover) {
  if (cover._kw === undefined || cover._kwSource !== cover.keyword) {
    cover._kwTokens = matchTokens(cover.keyword);
    cover._kw = cover._kwTokens.join(" ");
    cover._kwSource = cover.keyword;
  }
  return cover._kw;
}
function coverKwTokens(cover) { coverKw(cover); return cover._kwTokens || []; }
// Kleine typefout: één letter verschil of twee letters omgewisseld.
// Alleen voor langere woorden, anders wordt het gokken.
function nearWord(a, b) {
  if (a === b) return true;
  if (a.length < 6 || b.length < 6) return false;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const diff = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i);
    if (diff.length === 1) return true;
    if (diff.length === 2 && diff[1] === diff[0] + 1 &&
        a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]]) return true;
    return false;
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0, j = 0, skipped = false;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) { i++; j++; }
    else if (!skipped) { skipped = true; j++; }
    else return false;
  }
  return true;
}
// Score hoe goed een hoes bij een nummer past; 0 = geen koppeling.
// Volledige naam in de titel wint van alleen de achternaam, en die wint
// weer van een ander kenmerkend deelwoord.
function coverMatchScore(cover, track) {
  const kwToks = coverKwTokens(cover);
  if (!kwToks.length || !track) return 0;
  const name = trackNorm(track);
  const toks = trackTokens(track);
  if (!name) return 0;
  const kw = kwToks.join(" ");
  // Eén kort trefwoord (bijv. K3, Snap) alleen als heel woord;
  // een langer eenwoordig trefwoord mag een kleine typefout hebben.
  if (kwToks.length === 1) {
    if (toks.has(kwToks[0])) return 90;
    if (kwToks[0].length >= 6 && [...toks].some((tt) => nearWord(kwToks[0], tt))) return 70;
    return 0;
  }
  if ((" " + name + " ").includes(" " + kw + " ")) return 100 + kw.length;
  const content = kwToks.filter((t) => !COVER_STOPWORDS.has(t));
  if (content.length && content.every((t) => toks.has(t))) return 80 + kw.length;
  // Aaneengeschreven in de titel, bijv. "withintemptation".
  const joined = content.join("");
  if (joined.length >= 8 && [...toks].some((t) => t === joined)) return 78;
  // Initialen: "J. J. Cale" tegen "JJ Cale", of "S. Twain" tegen "Shania Twain".
  const surname = kwToks[kwToks.length - 1];
  if (surname && surname.length >= 4 && toks.has(surname)) {
    const initials = kwToks.slice(0, -1).filter((t) => t.length === 1).join("");
    if (initials && toks.has(initials)) return 85;
    const firstNames = kwToks.slice(0, -1).filter((t) => t.length > 1);
    if (firstNames.length && firstNames.every((t) => toks.has(t[0]))) return 75;
  }
  // Deelwoord: achternaam (laatste woord) of ander kenmerkend woord.
  // Ook met een kleine typefout in de titel, maar dat scoort lager dan exact.
  let best = 0;
  kwToks.forEach((t, i) => {
    if (t.length < 4 || COVER_STOPWORDS.has(t)) return;
    const isSurname = i === kwToks.length - 1;
    if (toks.has(t)) {
      best = Math.max(best, isSurname ? 60 + t.length : 45 + t.length);
    } else if (t.length >= 6 && [...toks].some((tt) => nearWord(t, tt))) {
      best = Math.max(best, isSurname ? 52 + t.length : 38 + t.length);
    }
  });
  return best;
}
function coverForTrack(track) {
  if (!track || !covers.length) return null;
  let best = null, bestScore = 0;
  for (const c of covers) {
    const score = coverMatchScore(c, track);
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}
function linkedCount(cover) {
  if (!coverKw(cover)) return 0;
  let n = 0;
  for (const t of tracks) if (coverMatchScore(cover, t) > 0) n++;
  return n;
}
function linkedCoverCount() {
  return covers.filter((c) => linkedCount(c) > 0).length;
}
// Suggesties voor een niet-gekoppelde hoes: nummertitels die er het meest
// op lijken (woordoverlap, ook bijna-gelijke woorden). Alleen tonen;
// Kurt tikt zelf om een suggestie over te nemen.
function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}
function coverSuggestions(cover, max) {
  const kwToks = coverKwTokens(cover).filter((t) => t.length >= 3);
  if (!kwToks.length) return [];
  const scored = [];
  for (const t of tracks) {
    let score = 0; const reasons = [];
    for (const kt of kwToks) {
      let bestFor = 0, reason = "";
      for (const tt of trackTokens(t)) {
        if (tt === kt) {
          const v = COVER_STOPWORDS.has(kt) ? 1 : 4;
          if (v > bestFor) { bestFor = v; reason = `"${kt}" staat in de titel`; }
        } else if (kt.length >= 5 && tt.length >= 5 && editDistance(kt, tt) <= 1) {
          if (3 > bestFor) { bestFor = 3; reason = `"${tt}" lijkt op "${kt}"`; }
        } else if (kt.length >= 5 && tt.length >= 5 && (tt.startsWith(kt.slice(0, 5)) || kt.startsWith(tt.slice(0, 5)))) {
          if (2 > bestFor) { bestFor = 2; reason = `"${tt}" begint als "${kt}"`; }
        }
      }
      score += bestFor;
      if (reason && bestFor >= 2) reasons.push(reason);
    }
    if (score > 0) scored.push({ track: t, score, reason: reasons.join(", ") });
  }
  scored.sort((a, b) => b.score - a.score);
  const seen = new Set(); const out = [];
  for (const s of scored) {
    // Voorgesteld trefwoord: het deel van de titel (gesplitst op " - ")
    // dat het best bij het trefwoord past, anders het eerste deel.
    const raw = String(s.track.name || "").replace(/\.[a-z0-9]+$/i, "");
    const parts = raw.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
    let suggestion = parts[0] || raw;
    let bestPart = -1;
    for (const part of parts) {
      const pt = new Set(matchTokens(part));
      let v = 0;
      for (const kt of kwToks) {
        if (pt.has(kt)) v += 4;
        else if (kt.length >= 5 && [...pt].some((tt) => editDistance(kt, tt) <= 1)) v += 3;
      }
      if (v > bestPart) { bestPart = v; suggestion = part; }
    }
    if (suggestion.length > 40) suggestion = raw;
    const key = normalizeText(suggestion);
    if (!suggestion || seen.has(key)) continue;
    seen.add(key);
    out.push({ title: raw, keyword: suggestion, reason: s.reason || "" });
    if (out.length >= (max || 3)) break;
  }
  return out;
}
function setCoverStatus(msg) { if (coverStatusEl) coverStatusEl.textContent = msg; }
function hoesWoord(n) { return n === 1 ? "hoes" : "hoezen"; }
function updateCoverInfo() {
  if (!coverInfoEl) return;
  if (coversLoading && !covers.length) { coverInfoEl.textContent = "Hoezen laden…"; return; }
  if (!covers.length) { coverInfoEl.textContent = "Nog geen hoezen. Kies foto's van je CD-hoezen om te beginnen."; return; }
  const total = covers.reduce((s, c) => s + (c.size || 0), 0);
  const linked = linkedCoverCount();
  const unlinked = covers.length - linked;
  coverInfoEl.textContent = `${covers.length} ${hoesWoord(covers.length)} · ${linked} van ${covers.length} gekoppeld · ${formatSize(total)} op dit toestel` +
    (unlinked ? ` · ${unlinked} nog niet gekoppeld aan een nummer` : " · allemaal gekoppeld");
}
function renderCovers() {
  if (coverGalleryEl) {
    coverGalleryEl.innerHTML = "";
    [...covers].sort((a, b) => (linkedCount(a) === 0 ? 0 : 1) - (linkedCount(b) === 0 ? 0 : 1)).forEach((c) => {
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
      if (c.source) {
        const src = document.createElement("div");
        src.className = "cover-count";
        src.textContent = "Bron: " + c.source;
        item.appendChild(src);
      }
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
    try { await coverDb.put({ id: cover.id, name: cover.name, size: cover.size, origSize: cover.origSize, keyword: cover.keyword, addedAt: cover.addedAt, blob: cover.blob, source: cover.source || "", sourceUrl: cover.sourceUrl || "" }); } catch {}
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
  if (cover.source) {
    const srcLine = document.createElement("p");
    srcLine.className = "hint";
    srcLine.textContent = "Bron: " + cover.source + (cover.sourceUrl ? " · " + cover.sourceUrl : "");
    coverEditorEl.appendChild(srcLine);
  }
  // Bij een niet-gekoppelde hoes: lijkende nummertitels als suggestie.
  if (cover.keyword && linkedCount(cover) === 0) {
    const suggestions = coverSuggestions(cover, 3);
    if (suggestions.length) {
      const sugBox = document.createElement("div");
      sugBox.className = "cover-suggestions";
      const sugTitle = document.createElement("div");
      sugTitle.className = "cover-suggestions-title";
      sugTitle.textContent = "Bedoel je een van deze nummers? Tik om dat trefwoord te gebruiken:";
      sugBox.appendChild(sugTitle);
      suggestions.forEach((s) => {
        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "ghost-btn cover-suggestion-btn";
        btn.textContent = `${s.title}  →  "${s.keyword}"` + (s.reason ? ` (${s.reason})` : "");
        btn.onclick = async () => {
          cover.keyword = s.keyword;
          try { await coverDb.put({ id: cover.id, name: cover.name, size: cover.size, origSize: cover.origSize, keyword: cover.keyword, addedAt: cover.addedAt, blob: cover.blob, source: cover.source || "", sourceUrl: cover.sourceUrl || "" }); } catch {}
          editingCoverId = null;
          renderCovers(); renderPlaylist(); updateNowPlayingCover();
          setCoverStatus(`Hoes gekoppeld aan ${linkedCount(cover)} nummer(s) met "${cover.keyword}".`);
        };
        sugBox.appendChild(btn);
      });
      coverEditorEl.appendChild(sugBox);
    }
  }
  input.focus();
}
let coversLoading = false;
async function loadCovers() {
  if (coversLoading) return;
  coversLoading = true;
  if (coverRetryBtn) coverRetryBtn.hidden = true;
  if (coverInfoEl) coverInfoEl.textContent = "Hoezen laden…";
  let failed = false;
  try {
    let records = await coverDb.all();
    if (!records || !records.length) {
      try { await migrateOldCovers(); records = await coverDb.all(); } catch {}
    }
    covers.forEach((c) => { if (c.url) URL.revokeObjectURL(c.url); });
    covers = (records || []).filter((r) => r && r.blob)
      .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))
      .map((r) => ({ id: r.id, name: r.name, size: r.size, origSize: r.origSize, keyword: r.keyword || "", addedAt: r.addedAt, blob: r.blob, source: r.source || "", sourceUrl: r.sourceUrl || "", url: URL.createObjectURL(r.blob) }));
    setCoverStatus(covers.length
      ? "Tik op een hoes om het trefwoord in te vullen of aan te passen."
      : "");
  } catch (err) {
    failed = true;
    setCoverStatus("Hoezen laden lukte niet. Je muziek en hoezen staan nog op dit toestel; wis geen sitegegevens. Sluit andere vensters van de jukebox en probeer opnieuw.");
    if (coverRetryBtn) coverRetryBtn.hidden = false;
  } finally {
    coversLoading = false;
    tracks.forEach((t) => { delete t._decade; delete t._year; });
    try { renderCovers(); } catch {}
    try { renderPlaylist(); } catch {}
    try { updateNowPlayingCover(); } catch {}
    if (failed && coverInfoEl && !covers.length) coverInfoEl.textContent = "Hoezen konden niet geladen worden.";
  }
}
function keywordFromFilename(name) {
  const base = String(name || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").trim();
  if (!base || /^(img|dsc|pxl|photo|foto|image|afbeelding|scan|screenshot)[\s\d_-]*$/i.test(base)) return "";
  if (/^[\d\s_-]+$/.test(base)) return "";
  if (/[0-9a-f]{8,}[\s-][0-9a-f]{4,}/i.test(base)) return "";
  return base;
}
// Kort trefwoord voorstellen: alleen de artiest. "Abba gold" -> "Abba",
// "Corry Konings - Mooi was die tijd" -> "Corry Konings".
function suggestKeyword(name) {
  let base = keywordFromFilename(name);
  if (!base) return "";
  // Deel vóór " - " (artiest - album) of vóór haakjes.
  base = base.split(/\s[-\u2013\u2014]\s/)[0].split(/[\(\[]/)[0].trim();
  // Knip af vóór verzamelwoorden.
  const stop = /\s+(gold|greatest hits|best of|the best|collection|collectie|verzamel\w*|hits|album|cd\s?\d*|vol\.?\s?\d*|volume\s?\d*|disc\s?\d*|kant\s?\d*|voorkant|achterkant|front|back|cover|hoes|essential|ultimate|complete|definitive|anthology|klassiekers|successen)\b.*$/i;
  const cut = base.replace(stop, "").trim();
  // Niet inkorten als er alleen een nummer/titel overblijft ("20 Daverende Successen").
  if (cut && !/^\d/.test(cut)) base = cut;
  // Losse jaartallen/nummers aan het einde weg.
  base = base.replace(/[\s-]+(19|20)\d{2}$/, "").replace(/[\s-]+\d+$/, "").replace(/[\s\-\u2013\u2014]+$/, "").trim();
  return base || keywordFromFilename(name);
}
function renderPendingCovers() {
  if (!coverPendingEl) return;
  coverPendingEl.innerHTML = "";
  if (!pendingCovers.length) return;
  const head = document.createElement("div");
  head.className = "cover-pending-head";
  const title = document.createElement("strong");
  title.textContent = `${pendingCovers.length} ${hoesWoord(pendingCovers.length)} klaar om te bewaren`;
  const hint = document.createElement("span");
  hint.textContent = "Trefwoord is al ingekort tot de artiest. Pas alleen aan wat niet klopt.";
  head.append(title, hint);
  coverPendingEl.appendChild(head);
  const list = document.createElement("div");
  list.className = "cover-pending-list";
  pendingCovers.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "cover-pending-item";
    const img = document.createElement("img");
    img.src = p.previewUrl; img.alt = p.file.name; img.loading = "lazy";
    const fields = document.createElement("div");
    fields.className = "cover-pending-fields";
    const fname = document.createElement("div");
    fname.className = "cover-pending-name";
    fname.textContent = p.file.name;
    const input = document.createElement("input");
    input.type = "text"; input.value = p.keyword;
    input.placeholder = "Artiest (trefwoord)";
    input.setAttribute("aria-label", "Trefwoord voor " + p.file.name);
    input.dataset.pendingIndex = i;
    input.className = "cover-pending-keyword";
    input.oninput = () => { pendingCovers[i].keyword = input.value; };
    fields.append(fname, input);
    const removeBtn = document.createElement("button");
    removeBtn.type = "button"; removeBtn.className = "cover-pending-remove";
    removeBtn.textContent = "\u00d7";
    removeBtn.title = "Deze hoes niet toevoegen";
    removeBtn.setAttribute("aria-label", "Deze hoes niet toevoegen: " + p.file.name);
    removeBtn.onclick = () => {
      URL.revokeObjectURL(p.previewUrl);
      pendingCovers.splice(i, 1);
      renderPendingCovers();
    };
    row.append(img, fields, removeBtn);
    list.appendChild(row);
  });
  coverPendingEl.appendChild(list);
  const actions = document.createElement("div");
  actions.className = "cover-actions";
  const shortenBtn = document.createElement("button");
  shortenBtn.type = "button"; shortenBtn.className = "ghost-btn";
  shortenBtn.textContent = "Alle trefwoorden inkorten tot artiest";
  shortenBtn.onclick = () => {
    pendingCovers.forEach((p) => { p.keyword = suggestKeyword(p.file.name); });
    renderPendingCovers();
    setCoverStatus("Alle trefwoorden ingekort tot de artiest. Controleer de lijst en tik op bewaren.");
  };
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
  actions.append(shortenBtn, saveBtn, cancelBtn);
  coverPendingEl.appendChild(actions);
}
function resizeImage(file) {
  const work = new Promise((resolve) => {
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
  // Blijft het verkleinen hangen, bewaar dan gewoon het origineel.
  return withTimeout(work, 8000, "Verkleinen duurde te lang").catch(() => file);
}
async function savePendingCovers() {
  if (!pendingCovers.length) return;
  // Lees de velden rechtstreeks uit het scherm: sommige telefoons vuren
  // geen input-event af, en dan zou het getypte trefwoord verloren gaan.
  if (coverPendingEl) {
    coverPendingEl.querySelectorAll(".cover-pending-keyword").forEach((input) => {
      const i = Number(input.dataset.pendingIndex);
      if (pendingCovers[i]) pendingCovers[i].keyword = input.value;
    });
  }
  const items = pendingCovers;
  pendingCovers = [];
  renderPendingCovers();
  const total = items.length;
  setCoverStatus(`Hoezen bewaren\u2026 0 van ${total}`);
  await requestPersistence();
  const existing = new Set(covers.map((c) => c.name + "|" + (c.origSize || c.size)));
  let added = 0, skipped = 0, failed = 0, done = 0;
  // Vier tegelijk verkleinen/bewaren: veel sneller bij een hele stapel hoezen.
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const p = items[next++];
      const key = p.file.name + "|" + p.file.size;
      if (existing.has(key)) { skipped++; }
      else {
        existing.add(key);
        try {
          const blob = await resizeImage(p.file);
          const record = { id: newId(), name: p.file.name, size: blob.size, origSize: p.file.size, keyword: (p.keyword || "").trim(), addedAt: Date.now(), blob };
          await coverDb.put(record);
          covers.push({ ...record, url: URL.createObjectURL(blob) });
          added++;
        } catch { failed++; }
      }
      URL.revokeObjectURL(p.previewUrl);
      done++;
      setCoverStatus(`Hoezen bewaren\u2026 ${done} van ${total}`);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  renderCovers(); renderPlaylist(); updateNowPlayingCover();
  const parts = [];
  if (added) parts.push(`${added} ${hoesWoord(added)} bewaard`);
  if (skipped) parts.push(`${skipped} al aanwezig, overgeslagen`);
  if (failed) parts.push(`${failed} niet gelukt`);
  const unlinked = covers.filter((c) => linkedCount(c) === 0).length;
  setCoverStatus(parts.join(" \u00b7 ") + (added
    ? (unlinked ? `. ${unlinked} hoes${unlinked === 1 ? "" : "en"} nog niet gekoppeld \u2014 die staan vooraan in de galerij met een gele rand; tik erop om het trefwoord aan te passen.` : ". Alle hoezen zijn gekoppeld.")
    : "."));
}
// --- Hoezenpakket importeren -------------------------------------------------
// Eén .json-bestand met { "covers": [{ "keyword": "ABBA", "image": "data:image/jpeg;base64,..." }] }
// (ook "imageBase64" zonder data:-prefix en een kale lijst worden aanvaard).
// Zo hangt niets af van bestandsnamen die de fotokiezer van de telefoon doorgeeft.
function coverImageHash(str) {
  let h = 5381;
  const step = Math.max(1, Math.floor(str.length / 4096));
  for (let i = 0; i < str.length; i += step) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return str.length + ":" + h.toString(16);
}
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Afbeelding lezen mislukt"));
    reader.readAsDataURL(blob);
  });
}
async function existingCoverKeys() {
  const keys = new Set();
  for (const c of covers) {
    const kw = normalizeText(c.keyword);
    if (!kw || !c.blob) continue;
    try { keys.add(kw + "|" + coverImageHash(await blobToDataUrl(c.blob))); } catch {}
  }
  return keys;
}
function parseCoverPackage(text) {
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error("Dit bestand is geen geldig hoezenpakket (geen JSON). Kies het .json-bestand van het pakket."); }
  const list = Array.isArray(data) ? data : (data && Array.isArray(data.covers) ? data.covers : null);
  if (!list) throw new Error("In dit bestand zit geen hoezenlijst. Kies het .json-bestand van het hoezenpakket.");
  if (!list.length) throw new Error("Dit hoezenpakket is leeg.");
  if (list.length > 500) throw new Error("Dit pakket bevat meer dan 500 hoezen; dat is te veel in één keer.");
  return list.map((item, i) => {
    const keyword = item && typeof item.keyword === "string" ? item.keyword.trim() : "";
    let image = item && (typeof item.image === "string" ? item.image
      : typeof item.imageBase64 === "string" ? item.imageBase64
      : typeof item.dataUrl === "string" ? item.dataUrl : "");
    if (!keyword) throw new Error(`Hoes ${i + 1} in het pakket heeft geen trefwoord. Het pakket is niet geïmporteerd.`);
    if (!image) throw new Error(`Hoes "${keyword}" in het pakket heeft geen afbeelding. Het pakket is niet geïmporteerd.`);
    if (!image.startsWith("data:")) image = "data:image/jpeg;base64," + image;
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(image)) {
      throw new Error(`De afbeelding van "${keyword}" in het pakket is ongeldig. Het pakket is niet geïmporteerd.`);
    }
    return { keyword, image };
  });
}
async function importCoverPackage(file) {
  if (!file) return;
  setCoverStatus("Hoezenpakket lezen…");
  let items;
  try {
    if (file.size > 30 * 1024 * 1024) throw new Error("Dit pakket is groter dan 30 MB; dat is te groot om te importeren.");
    items = parseCoverPackage(await file.text());
  } catch (err) {
    setCoverStatus(err && err.message ? err.message : "Hoezenpakket lezen lukte niet.");
    return;
  }
  await requestPersistence();
  const existing = await existingCoverKeys();
  let added = 0, skipped = 0, failed = 0, done = 0;
  const total = items.length;
  setCoverStatus(`Hoezenpakket importeren… 0 van ${total}`);
  for (const item of items) {
    const key = normalizeText(item.keyword) + "|" + coverImageHash(item.image);
    if (existing.has(key)) { skipped++; }
    else {
      existing.add(key);
      try {
        const blob = await (await fetch(item.image)).blob();
        if (!blob.size) throw new Error("leeg");
        const record = { id: newId(), name: item.keyword + ".jpg", size: blob.size, origSize: blob.size, keyword: item.keyword, addedAt: Date.now(), blob };
        await coverDb.put(record);
        covers.push({ ...record, url: URL.createObjectURL(blob) });
        added++;
      } catch { failed++; }
    }
    done++;
    setCoverStatus(`Hoezenpakket importeren… ${done} van ${total}`);
  }
  renderCovers(); renderPlaylist(); updateNowPlayingCover();
  const parts = [];
  if (added) parts.push(`${added} ${hoesWoord(added)} geïmporteerd met trefwoord`);
  if (skipped) parts.push(`${skipped} al aanwezig, overgeslagen`);
  if (failed) parts.push(`${failed} niet gelukt`);
  const unlinked = covers.filter((c) => linkedCount(c) === 0).length;
  setCoverStatus(parts.join(" · ") + "." + (unlinked
    ? ` ${unlinked} ${hoesWoord(unlinked)} nog niet gekoppeld aan een nummer (gele rand vooraan in de galerij).`
    : " Alle hoezen zijn gekoppeld."));
}
async function clearKeywordlessCovers() {
  const targets = covers.filter((c) => !(c.keyword || "").trim());
  if (!targets.length) { setCoverStatus("Er zijn geen hoezen zonder trefwoord."); return; }
  if (!window.confirm(`${targets.length} ${hoesWoord(targets.length)} zonder trefwoord verwijderen? Hoezen met trefwoord en je muziek blijven staan.`)) return;
  let removed = 0, failed = 0;
  const removedIds = new Set();
  for (const c of targets) {
    try { await coverDb.remove(c.id); URL.revokeObjectURL(c.url); removed++; removedIds.add(c.id); }
    catch { failed++; }
  }
  covers = covers.filter((c) => !removedIds.has(c.id));
  if (editingCoverId && removedIds.has(editingCoverId)) editingCoverId = null;
  renderCovers(); renderPlaylist(); updateNowPlayingCover();
  setCoverStatus(`${removed} ${hoesWoord(removed)} zonder trefwoord verwijderd.` +
    (failed ? ` ${failed} verwijderen lukte niet; probeer het opnieuw.` : " Hoezen met trefwoord en je muziek zijn blijven staan."));
}

// --- Artiestenfoto's ophalen van internet -----------------------------------
// Gratis, zonder account of API-key. Live getest vanuit de browser (CORS *):
// iTunes Search API + mzstatic-afbeeldingen, en Wikipedia pageimages +
// Wikimedia-afbeeldingen. MusicBrainz gaf tijdens het testen 503 en wordt
// daarom niet gebruikt. Alleen de artiestennaam gaat naar de zoekdienst;
// muziek/bibliotheek blijft op het toestel. Opgehaalde foto's worden lokale
// hoezen met trefwoord = artiest; bestaande hoezen hebben altijd voorrang.
let artistFetchState = null;
function artistFromTrackName(name) {
  let raw = String(name || "").replace(/\.[a-z0-9]+$/i, "").trim();
  raw = raw.replace(/^\s*(?:cd|disc|kant)?\s*\d{1,3}\s*[-.)]\s*/i, "").trim();
  const parts = raw.split(/\s+[-–—]\s+/);
  if (parts.length < 2) return "";
  let artist = parts[0].trim().replace(/\s+/g, " ");
  artist = artist.replace(/^\d{1,3}\s+/, "").trim();
  if (artist.length < 2 || artist.length > 60) return "";
  if (/^\d+$/.test(artist)) return "";
  const norm = matchTokens(artist).join(" ");
  if (!norm) return "";
  if (["various artists", "various", "va", "unknown artist", "unknown", "onbekend", "onbekende artiest", "diverse artiesten"].includes(norm)) return "";
  return artist;
}
function artistsWithoutCover() {
  const byNorm = new Map();
  for (const t of tracks) {
    const artist = artistFromTrackName(t.name);
    if (!artist) continue;
    const norm = matchTokens(artist).join(" ");
    if (!byNorm.has(norm)) byNorm.set(norm, { artist, norm, tracks: [] });
    byNorm.get(norm).tracks.push(t);
  }
  const existingKw = covers.map((c) => matchTokens(c.keyword).join(" ")).filter(Boolean);
  const out = [];
  for (const entry of byNorm.values()) {
    // Bestaande hoes heeft voorrang: al gekoppeld, of trefwoord is/lijkt deze artiest.
    if (entry.tracks.some((t) => coverForTrack(t))) continue;
    if (existingKw.some((kw) => kw === entry.norm || kw.startsWith(entry.norm + " ") || entry.norm.startsWith(kw + " "))) continue;
    out.push(entry);
  }
  out.sort((a, b) => b.tracks.length - a.tracks.length || a.artist.localeCompare(b.artist, "nl"));
  return out;
}
function fetchWithTimeout(url, ms, signal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 12000);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return fetch(url, { signal: ctrl.signal }).finally(() => {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  });
}
function artistNameMatches(candidate, found) {
  const a = matchTokens(candidate), b = matchTokens(found);
  if (!a.length || !b.length) return false;
  if (a.join(" ") === b.join(" ")) return true;
  const contentA = a.filter((t) => !COVER_STOPWORDS.has(t));
  const setB = new Set(b);
  return contentA.length > 0 && contentA.every((t) => setB.has(t));
}
async function findItunesArtwork(artist, signal) {
  const url = "https://itunes.apple.com/search?term=" + encodeURIComponent(artist) +
    "&media=music&entity=album&limit=10&country=BE";
  const res = await fetchWithTimeout(url, 12000, signal);
  if (res.status === 429) { const e = new Error("iTunes-limiet"); e.rateLimited = true; throw e; }
  if (!res.ok) throw new Error("iTunes gaf " + res.status);
  const data = await res.json();
  const hit = (data.results || []).find((r) => r.artworkUrl100 && artistNameMatches(artist, r.artistName));
  if (!hit) return null;
  return {
    imageUrl: hit.artworkUrl100.replace(/\/\d+x\d+bb\./, "/600x600bb."),
    source: "iTunes",
    sourceUrl: hit.collectionViewUrl || hit.artistViewUrl || "",
  };
}
async function findWikipediaPhoto(artist, signal) {
  for (const lang of ["nl", "en"]) {
    const url = "https://" + lang + ".wikipedia.org/w/api.php?action=query&format=json" +
      "&prop=pageimages&piprop=thumbnail&pithumbsize=600&redirects=1&origin=*&titles=" +
      encodeURIComponent(artist);
    const res = await fetchWithTimeout(url, 12000, signal);
    if (!res.ok) continue;
    const data = await res.json();
    const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
    const page = pages.find((p) => p && p.thumbnail && p.thumbnail.source && artistNameMatches(artist, p.title));
    if (page) {
      return {
        imageUrl: page.thumbnail.source.split("?")[0],
        source: "Wikipedia",
        sourceUrl: "https://" + lang + ".wikipedia.org/wiki/" + encodeURIComponent(String(page.title).replace(/ /g, "_")),
      };
    }
  }
  return null;
}
function sleepCancellable(ms, signal) {
  return new Promise((resolve) => {
    if (signal && signal.aborted) { resolve(); return; }
    const timer = setTimeout(done, ms);
    function done() { cleanup(); resolve(); }
    function onAbort() { clearTimeout(timer); cleanup(); resolve(); }
    function cleanup() { if (signal) signal.removeEventListener("abort", onAbort); }
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
  });
}
async function fetchArtistPhotos() {
  if (artistFetchState) return;
  if (coversLoading) { setCoverStatus("Wacht even tot de hoezen geladen zijn en probeer opnieuw."); return; }
  const candidates = artistsWithoutCover();
  if (!candidates.length) {
    setCoverStatus(tracks.length
      ? "Alle artiesten uit je titels (Artiest - Nummer) hebben al een hoes, of er staat geen artiest in de titels."
      : "Je bibliotheek is nog leeg, dus er zijn geen artiesten om foto's voor op te halen.");
    return;
  }
  if (navigator.onLine === false) {
    setCoverStatus("Je bent offline. Verbind met internet en tik opnieuw op Artiestenfoto's ophalen.");
    return;
  }
  const examples = candidates.slice(0, 8).map((c) => c.artist).join(", ");
  const ok = window.confirm(
    `${candidates.length} artiest${candidates.length === 1 ? "" : "en"} zonder hoes gevonden` +
    (examples ? ` (${examples}${candidates.length > 8 ? ", …" : ""})` : "") + ".\n\n" +
    "Per artiest wordt een albumhoes of foto van internet gehaald (iTunes, anders Wikipedia) " +
    "en lokaal op dit toestel bewaard. Alleen artiestennamen gaan naar die zoekdiensten; " +
    "je muziek wordt niet geüpload. Bestaande hoezen blijven staan.\n\n" +
    "Dit kan enkele minuten duren; je kunt tussendoor stoppen, opgehaalde foto's blijven bewaard. Doorgaan?");
  if (!ok) return;
  await requestPersistence();
  const ctrl = new AbortController();
  artistFetchState = { ctrl, cancelled: false };
  if (fetchArtistPhotosBtn) fetchArtistPhotosBtn.disabled = true;
  if (cancelArtistPhotosBtn) cancelArtistPhotosBtn.hidden = false;
  let added = 0, notFound = 0, failed = 0, done = 0, itunesBlocked = false, offline = false;
  const total = candidates.length;
  try {
    for (const entry of candidates) {
      if (artistFetchState.cancelled) break;
      setCoverStatus(`Artiestenfoto's ophalen… ${done} van ${total} · ${entry.artist}`);
      try {
        // Dubbele voorkomen als er intussen al een hoes voor deze artiest is.
        if (covers.some((c) => matchTokens(c.keyword).join(" ") === entry.norm)) { done++; continue; }
        let found = null;
        if (!itunesBlocked) {
          try { found = await findItunesArtwork(entry.artist, ctrl.signal); }
          catch (err) {
            if (artistFetchState.cancelled) break;
            if (err && err.rateLimited) itunesBlocked = true;
            else if (navigator.onLine === false) { offline = true; break; }
            // Andere iTunes-fout: probeer hieronder Wikipedia.
          }
        }
        if (!found && !artistFetchState.cancelled) {
          try { found = await findWikipediaPhoto(entry.artist, ctrl.signal); }
          catch (err) {
            if (artistFetchState.cancelled) break;
            if (navigator.onLine === false) { offline = true; break; }
          }
        }
        if (artistFetchState.cancelled) break;
        if (!found) { notFound++; }
        else {
          const imgRes = await fetchWithTimeout(found.imageUrl, 15000, ctrl.signal);
          if (!imgRes.ok) throw new Error("Afbeelding gaf " + imgRes.status);
          let blob = await imgRes.blob();
          if (!blob.size || blob.size > 8 * 1024 * 1024 || !/^image\//.test(blob.type || "image/jpeg")) {
            throw new Error("Ongeldige afbeelding");
          }
          blob = await resizeImage(blob);
          const record = {
            id: newId(), name: entry.artist + ".jpg", size: blob.size, origSize: blob.size,
            keyword: entry.artist, addedAt: Date.now(), blob,
            source: found.source, sourceUrl: found.sourceUrl || "",
          };
          await coverDb.put(record);
          covers.push({ ...record, url: URL.createObjectURL(blob) });
          added++;
        }
      } catch (err) {
        if (artistFetchState.cancelled) break;
        if (navigator.onLine === false) { offline = true; break; }
        failed++;
      }
      done++;
      setCoverStatus(`Artiestenfoto's ophalen… ${done} van ${total} · ${added} gevonden`);
      if (done % 5 === 0) { renderCovers(); renderPlaylist(); updateNowPlayingCover(); }
      // Netjes tempo: iTunes staat ongeveer 20 zoekopdrachten per minuut toe.
      if (done < total && !artistFetchState.cancelled) {
        await sleepCancellable(itunesBlocked ? 400 : 3200, ctrl.signal);
      }
    }
  } finally {
    const wasCancelled = artistFetchState && artistFetchState.cancelled;
    artistFetchState = null;
    if (fetchArtistPhotosBtn) fetchArtistPhotosBtn.disabled = false;
    if (cancelArtistPhotosBtn) cancelArtistPhotosBtn.hidden = true;
    renderCovers(); renderPlaylist(); updateNowPlayingCover();
    const parts = [];
    if (added) parts.push(`${added} artiestenfoto${added === 1 ? "" : "'s"} opgehaald en lokaal bewaard`);
    if (notFound) parts.push(`${notFound} niet gevonden`);
    if (failed) parts.push(`${failed} mislukt`);
    if (offline) parts.push("gestopt omdat je offline bent; probeer later opnieuw voor de rest");
    else if (wasCancelled) parts.push("gestopt op jouw verzoek; opgehaalde foto's blijven bewaard");
    setCoverStatus(parts.length ? parts.join(" · ") + "." : "Geen artiestenfoto's opgehaald.");
  }
}

function updateNowPlayingCover() {
  if (!currentCoverEl) return;
  const track = tracks[currentIndex];
  const cover = track ? coverForTrack(track) : null;
  const placeholder = document.getElementById("currentCoverPlaceholder");
  if (cover) {
    currentCoverEl.src = cover.url;
    currentCoverEl.alt = cover.keyword || "";
    currentCoverEl.hidden = false;
    if (placeholder) placeholder.hidden = true;
  } else {
    currentCoverEl.hidden = true;
    currentCoverEl.removeAttribute("src");
    if (placeholder) placeholder.hidden = false;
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
  const visible = tracks.map((t, i) => ({ t, i })).filter(({ t }) =>
    typeof decadeFilter === "undefined" || decadeFilter === "all" ||
    (decadeFilter === "unknown" ? trackDecade(t) === null : trackDecade(t) === decadeFilter));
  if (!visible.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Geen nummers in dit decennium gevonden. Jaartallen staan niet in alle titels.";
    playlistEl.appendChild(li);
    if (typeof updateDecadeInfo === "function") updateDecadeInfo();
    return;
  }
  visible.forEach(({ t, i }) => {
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
    li.appendChild(name);
    const year = trackYear(t);
    if (year) {
      const yearBadge = document.createElement("span");
      yearBadge.className = "track-year";
      yearBadge.textContent = year;
      const fetched = fetchedYearEntry(t);
      yearBadge.title = fetched ? "Jaartal opgehaald via " + fetched.source : "Jaartal uit titel of hoes";
      li.appendChild(yearBadge);
    }
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = t.type === "local" ? "eigen" : t.type === "free" ? "free" : "url";
    li.appendChild(badge);
    const req = document.createElement("button");
    req.type = "button";
    req.className = "request-btn";
    req.textContent = "+ Verzoek";
    req.setAttribute("aria-label", "Zet in wachtrij: " + t.name);
    req.onclick = (e) => { e.stopPropagation(); addToQueue(t); };
    li.appendChild(req);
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
  if (typeof updateDecadeInfo === "function") updateDecadeInfo();
}
function stopPlayback() {
  player.pause();
  player.removeAttribute("src");
  if (currentObjectUrl) { URL.revokeObjectURL(currentObjectUrl); currentObjectUrl = null; }
  currentTitleEl.textContent = "Nog niets gekozen";
  if (currentCoverEl) { currentCoverEl.hidden = true; currentCoverEl.removeAttribute("src"); }
}
async function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  if (currentIndex >= 0 && currentIndex !== index && tracks[currentIndex] &&
      typeof pushHistory === "function") pushHistory(tracks[currentIndex].name);
  currentIndex = index;
  const partyTitle = document.getElementById("partyTitle");
  if (partyTitle) partyTitle.textContent = tracks[index].name;
  const track = tracks[index];
  if (currentObjectUrl) { URL.revokeObjectURL(currentObjectUrl); currentObjectUrl = null; }
  currentTitleEl.textContent = track.name;
  updateNowPlayingCover();
  renderPlaylist();
  if (track.type === "local") {
    // Audio pas nu uit de database halen (alleen dit ene nummer).
    try {
      const record = track.blob ? track : await library.get(track.id);
      if (currentIndex !== index) return;
      if (!record || !record.blob) { setStatus("Dit nummer kon niet uit de bibliotheek geladen worden."); return; }
      currentObjectUrl = URL.createObjectURL(record.blob);
      player.src = currentObjectUrl;
    } catch {
      setStatus("Dit nummer kon niet uit de bibliotheek geladen worden. Wis geen sitegegevens; probeer het opnieuw.");
      return;
    }
  } else {
    player.src = track.url;
  }
  player.play().catch(() => {});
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
  pendingCovers = pendingCovers.concat(files.map((file) => ({ file, keyword: suggestKeyword(file.name), previewUrl: URL.createObjectURL(file) })));
  renderPendingCovers();
  if (files.length) setCoverStatus(`${pendingCovers.length} ${hoesWoord(pendingCovers.length)} in de lijst, trefwoorden al ingekort tot de artiest. Controleer en tik op bewaren.`);
  if (coverPendingEl) coverPendingEl.scrollIntoView({ behavior: "smooth", block: "start" });
};
if (coverRetryBtn) coverRetryBtn.onclick = () => { loadCovers(); };
if (coverPackageInput) coverPackageInput.onchange = async () => {
  const file = coverPackageInput.files && coverPackageInput.files[0];
  coverPackageInput.value = "";
  await importCoverPackage(file);
};
if (clearKeywordlessCoversBtn) clearKeywordlessCoversBtn.onclick = clearKeywordlessCovers;
if (fetchArtistPhotosBtn) fetchArtistPhotosBtn.onclick = fetchArtistPhotos;
if (cancelArtistPhotosBtn) cancelArtistPhotosBtn.onclick = () => {
  if (artistFetchState) { artistFetchState.cancelled = true; artistFetchState.ctrl.abort(); }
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
nextBtn.onclick = () => { if (typeof nextTrack === "function") nextTrack(); else if (tracks.length) playTrack((currentIndex + 1) % tracks.length); };
shuffleBtn.onclick = () => { if (tracks.length) playTrack(Math.floor(Math.random() * tracks.length)); };
playPauseBtn.onclick = () => {
  if (!player.src && tracks.length) { playTrack(0); return; }
  if (player.paused) player.play().catch(() => {}); else player.pause();
};
volumeSlider.oninput = (e) => { player.volume = parseFloat(e.target.value); };
player.addEventListener("ended", () => {
  if (typeof quizState !== "undefined" && quizState.active) return;
  if (typeof nextTrack === "function") nextTrack();
  else if (tracks.length) playTrack((currentIndex + 1) % tracks.length);
});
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

// --- Jukebox-look: lichtjesboog -------------------------------------------
(function initLights() {
  const wrap = document.getElementById("archLights");
  if (wrap) {
    for (let i = 0; i < 15; i++) {
      const bulb = document.createElement("span");
      bulb.style.setProperty("--i", i);
      bulb.style.setProperty("--hue", String((i * 47) % 360));
      // Boogvorm: middelste lampjes hoger.
      bulb.style.transform = "translateY(" + Math.round(Math.abs(i - 7) * 3.2) + "px)";
      wrap.appendChild(bulb);
    }
  }
  let lightsOn = true;
  try { lightsOn = localStorage.getItem("kgb_jukebox_lights") !== "off"; } catch {}
  const btn = document.getElementById("lightsToggleBtn");
  function apply() {
    document.body.classList.toggle("lights-on", lightsOn);
    if (btn) btn.textContent = lightsOn ? "Lichtjes uit" : "Lichtjes aan";
  }
  if (btn) btn.onclick = () => {
    lightsOn = !lightsOn;
    try { localStorage.setItem("kgb_jukebox_lights", lightsOn ? "on" : "off"); } catch {}
    apply();
  };
  apply();
  player.addEventListener("play", () => document.body.classList.add("playing"));
  player.addEventListener("pause", () => document.body.classList.remove("playing"));
  player.addEventListener("ended", () => document.body.classList.remove("playing"));
})();

// --- Verzoekjes / wachtrij + geschiedenis ----------------------------------
function addToQueue(track) {
  playQueue.push(track);
  renderQueue();
  setStatus(`"${track.name}" staat in de wachtrij (plek ${playQueue.length}).`);
}
function renderQueue() {
  const el = document.getElementById("queueList");
  if (!el) return;
  el.innerHTML = "";
  if (!playQueue.length) {
    el.innerHTML = '<p class="hint">Wachtrij is leeg.</p>';
    return;
  }
  playQueue.forEach((t, qi) => {
    const row = document.createElement("div");
    row.className = "queue-item";
    const name = document.createElement("span");
    name.className = "track-name";
    name.textContent = (qi + 1) + ". " + t.name;
    row.appendChild(name);
    const mk = (label, title, fn) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "queue-btn"; b.textContent = label; b.title = title;
      b.setAttribute("aria-label", title + ": " + t.name);
      b.onclick = fn;
      return b;
    };
    row.append(
      mk("↑", "Naar voren", () => { if (qi > 0) { [playQueue[qi - 1], playQueue[qi]] = [playQueue[qi], playQueue[qi - 1]]; renderQueue(); } }),
      mk("↓", "Naar achteren", () => { if (qi < playQueue.length - 1) { [playQueue[qi + 1], playQueue[qi]] = [playQueue[qi], playQueue[qi + 1]]; renderQueue(); } }),
      mk("✕", "Uit wachtrij", () => { playQueue.splice(qi, 1); renderQueue(); })
    );
    el.appendChild(row);
  });
}
function pushHistory(name) {
  if (!name || playHistory[0] === name) return;
  playHistory.unshift(name);
  playHistory = playHistory.slice(0, 10);
  renderHistory();
}
function renderHistory() {
  const el = document.getElementById("historyList");
  if (!el) return;
  el.innerHTML = "";
  if (!playHistory.length) { el.innerHTML = '<p class="hint">Nog niets gespeeld.</p>'; return; }
  playHistory.forEach((name) => {
    const row = document.createElement("div");
    row.className = "history-item";
    const span = document.createElement("span");
    span.className = "track-name";
    span.textContent = name;
    row.appendChild(span);
    el.appendChild(row);
  });
}
function nextTrack() {
  if (!tracks.length) return;
  while (playQueue.length) {
    const next = playQueue.shift();
    renderQueue();
    const idx = tracks.indexOf(next);
    if (idx >= 0) { playTrack(idx); return; }
  }
  if (partyMode) {
    let idx = Math.floor(Math.random() * tracks.length);
    if (tracks.length > 1 && idx === currentIndex) idx = (idx + 1) % tracks.length;
    playTrack(idx);
    return;
  }
  playTrack((currentIndex + 1) % tracks.length);
}
(function initQueue() {
  const clear = document.getElementById("clearQueueBtn");
  if (clear) clear.onclick = () => { playQueue = []; renderQueue(); };
  renderQueue(); renderHistory();
})();

// --- Decennia ---------------------------------------------------------------
function decadeFromText(text) {
  const s = String(text || "");
  const year = s.match(/\b(19[5-9]\d)\b/);
  if (year) return Math.floor(parseInt(year[1], 10) / 10) * 10;
  const short = s.match(/(?:^|[\s(\['’"])([5-9]0)['’]s\b/i) || s.match(/\b([5-9]0)s\b/i);
  if (short) return 1900 + parseInt(short[1], 10);
  return null;
}
function yearFromText(text) {
  const m = String(text || "").match(/\b(19\d{2}|20[0-2]\d)\b/);
  return m ? parseInt(m[1], 10) : null;
}
// Exact jaartal: eerst uit titel of hoes, anders het opgehaalde jaar.
function trackYear(track) {
  if (!track) return null;
  if (track._year !== undefined) return track._year;
  let y = yearFromText(track.name);
  if (y === null) {
    const cover = coverForTrack(track);
    if (cover) y = yearFromText(cover.keyword) ?? yearFromText(cover.name);
  }
  if (y === null) {
    const fetched = fetchedYearEntry(track);
    if (fetched) y = fetched.year;
  }
  track._year = y;
  return y;
}
function trackDecade(track) {
  if (track._decade !== undefined) return track._decade;
  let d = null;
  const y = trackYear(track);
  if (y !== null) d = Math.floor(y / 10) * 10;
  else {
    d = decadeFromText(track.name);
    if (d === null) {
      const cover = coverForTrack(track);
      if (cover) d = decadeFromText(cover.keyword) ?? decadeFromText(cover.name);
    }
  }
  track._decade = d;
  return d;
}
function updateDecadeInfo() {
  const el = document.getElementById("decadeInfo");
  if (!el) return;
  if (!tracks.length) { el.textContent = ""; return; }
  let known = 0;
  for (const t of tracks) if (trackYear(t) !== null || trackDecade(t) !== null) known++;
  const unknown = tracks.length - known;
  if (!unknown) {
    el.textContent = `Jaartal bekend bij alle ${tracks.length} nummers (uit titel, hoes of opgehaald).`;
  } else if (known) {
    el.textContent = `Jaartal bekend bij ${known} van ${tracks.length} nummers (uit titel, hoes of opgehaald). Bij ${unknown} nummers is het jaartal nog onbekend; die staan onder "Onbekend". Tik op "Jaartallen ophalen" om ze op te zoeken.`;
  } else {
    el.textContent = "Er staan geen jaartallen in je titels of hoezen. Tik op \"Jaartallen ophalen\" om ze per artiest op te zoeken; tot dan staan alle nummers onder \"Onbekend\".";
  }
}
(function initDecades() {
  const row = document.getElementById("decadeRow");
  if (!row) return;
  const options = [["all", "Alles"], [1950, "50"], [1960, "60"], [1970, "70"], [1980, "80"], [1990, "90"], ["unknown", "Onbekend"]];
  options.forEach(([value, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "decade-btn" + (value === decadeFilter ? " selected" : "");
    b.textContent = label;
    b.onclick = () => {
      decadeFilter = value;
      row.querySelectorAll(".decade-btn").forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected");
      renderPlaylist();
    };
    row.appendChild(b);
  });
})();

// --- Quiz -------------------------------------------------------------------
function quizLabel(track) {
  const artist = artistFromTrackName(track.name);
  return artist || String(track.name || "").replace(/\.[a-z0-9]+$/i, "");
}
function setQuizStatus(msg) {
  const el = document.getElementById("quizStatus");
  if (el) el.textContent = msg;
}
async function quizQuestion() {
  const choicesEl = document.getElementById("quizChoices");
  const nextBtn = document.getElementById("quizNextBtn");
  if (nextBtn) nextBtn.hidden = true;
  if (choicesEl) choicesEl.innerHTML = "";
  const pool = tracks.filter((t) => quizLabel(t));
  const labels = [...new Set(pool.map(quizLabel))];
  if (pool.length < 4 || labels.length < 4) {
    setQuizStatus("Voor de quiz zijn minstens 4 nummers van verschillende artiesten nodig.");
    return;
  }
  const track = pool[Math.floor(Math.random() * pool.length)];
  const answer = quizLabel(track);
  const distractors = labels.filter((l) => l !== answer)
    .sort(() => Math.random() - 0.5).slice(0, 3);
  const options = [...distractors, answer].sort(() => Math.random() - 0.5);
  quizState.answer = answer;
  quizState.answered = false;
  quizState.total++;
  setQuizStatus(`Vraag ${quizState.total} · Score ${quizState.score} · Luister naar het fragment…`);
  options.forEach((opt) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "quiz-choice";
    b.textContent = opt;
    b.onclick = () => {
      if (quizState.answered) return;
      quizState.answered = true;
      if (quizState.timer) { clearTimeout(quizState.timer); quizState.timer = null; }
      player.pause();
      const right = opt === answer;
      if (right) quizState.score++;
      choicesEl.querySelectorAll(".quiz-choice").forEach((x) => {
        x.disabled = true;
        if (x.textContent === answer) x.classList.add("correct");
        else if (x === b) x.classList.add("wrong");
      });
      setQuizStatus((right ? "Goed! " : `Helaas, het was ${answer}. `) +
        `Het nummer was "${track.name}". Score: ${quizState.score} van ${quizState.total}.`);
      if (nextBtn) nextBtn.hidden = false;
    };
    choicesEl.appendChild(b);
  });
  // Fragment: 10 seconden vanaf een willekeurig punt (niet helemaal aan het begin).
  await playTrack(tracks.indexOf(track));
  const seek = () => {
    if (!quizState.active || quizState.answered) return;
    const dur = player.duration;
    if (isFinite(dur) && dur > 25) {
      player.currentTime = 10 + Math.random() * Math.max(1, dur - 30);
    }
  };
  if (isFinite(player.duration) && player.duration > 0) seek();
  else player.addEventListener("loadedmetadata", seek, { once: true });
  if (quizState.timer) clearTimeout(quizState.timer);
  quizState.timer = setTimeout(() => {
    if (quizState.active && !quizState.answered) {
      player.pause();
      setQuizStatus(`Vraag ${quizState.total} · Score ${quizState.score} · Fragment afgelopen, kies je antwoord.`);
    }
  }, 10000);
}
(function initQuiz() {
  const start = document.getElementById("quizStartBtn");
  const stop = document.getElementById("quizStopBtn");
  const next = document.getElementById("quizNextBtn");
  if (start) start.onclick = () => {
    quizState = { active: true, score: 0, total: 0, timer: null, answer: "", answered: true };
    start.hidden = true;
    if (stop) stop.hidden = false;
    quizQuestion();
  };
  if (next) next.onclick = () => { if (quizState.active) quizQuestion(); };
  if (stop) stop.onclick = () => {
    const score = quizState.score, total = quizState.total;
    quizState.active = false;
    if (quizState.timer) { clearTimeout(quizState.timer); quizState.timer = null; }
    player.pause();
    const choicesEl = document.getElementById("quizChoices");
    if (choicesEl) choicesEl.innerHTML = "";
    if (next) next.hidden = true;
    start.hidden = false;
    stop.hidden = true;
    setQuizStatus(total ? `Quiz gestopt. Eindscore: ${score} van ${total}.` : "Quiz gestopt.");
  };
})();

// --- Feestmodus -------------------------------------------------------------
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen");
  } catch { wakeLock = null; }
}
function releaseWakeLock() {
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}
document.addEventListener("visibilitychange", () => {
  if (partyMode && document.visibilityState === "visible") requestWakeLock();
});
(function initParty() {
  const btn = document.getElementById("partyBtn");
  const panel = document.getElementById("partyPanel");
  const stop = document.getElementById("partyStopBtn");
  const playPause = document.getElementById("partyPlayPauseBtn");
  const next = document.getElementById("partyNextBtn");
  if (btn) btn.onclick = async () => {
    if (!tracks.length) { setStatus("Je bibliotheek is nog leeg."); return; }
    partyMode = true;
    document.body.classList.add("party");
    btn.hidden = true;
    if (panel) panel.hidden = false;
    await requestWakeLock();
    nextTrack();
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  if (stop) stop.onclick = () => {
    partyMode = false;
    document.body.classList.remove("party");
    releaseWakeLock();
    if (panel) panel.hidden = true;
    if (btn) btn.hidden = false;
  };
  if (playPause) playPause.onclick = () => {
    if (!player.src && tracks.length) { nextTrack(); return; }
    if (player.paused) player.play().catch(() => {}); else player.pause();
  };
  if (next) next.onclick = () => nextTrack();
})();

// --- Opruimen: eigen albumhoezen weg waar een artiestenfoto voor is --------
async function coverBlobHash(cover) {
  try {
    if (cover.blob && crypto && crypto.subtle) {
      const buf = await cover.blob.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", buf);
      return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {}
  return "size:" + (cover.size || 0);
}
async function cleanupCovers() {
  if (!covers.length) { setCoverStatus("Er zijn nog geen hoezen."); return; }
  if (artistFetchState) {
    setCoverStatus("Wacht tot het ophalen van artiestenfoto's klaar is en ruim daarna pas op.");
    return;
  }
  const fetched = covers.filter((c) => c.source === "iTunes" || c.source === "Wikipedia");
  const fetchedKw = new Set(fetched.map((c) => matchTokens(c.keyword).join(" ")).filter(Boolean));
  const ownReplaced = covers.filter((c) => !c.source &&
    fetchedKw.has(matchTokens(c.keyword).join(" ")));
  // Dubbele hoezen: zelfde genormaliseerd trefwoord + zelfde beeld.
  const seen = new Map();
  const duplicates = [];
  for (const c of covers) {
    if (ownReplaced.includes(c)) continue;
    const key = matchTokens(c.keyword).join(" ") + "|" + await coverBlobHash(c);
    if (seen.has(key)) duplicates.push(c);
    else seen.set(key, c);
  }
  const targets = [...ownReplaced, ...duplicates];
  if (!targets.length) {
    setCoverStatus(fetched.length
      ? "Niets op te ruimen: geen eigen albumhoezen met een artiestenfoto erbij en geen dubbele hoezen."
      : "Er zijn nog geen opgehaalde artiestenfoto's. Haal die eerst op en ruim daarna pas op.");
    return;
  }
  const ok = window.confirm(
    `${targets.length} ${hoesWoord(targets.length)} verwijderen?\n\n` +
    `• ${ownReplaced.length} eigen albumhoezen waarvoor een artiestenfoto bestaat\n` +
    `• ${duplicates.length} dubbele hoezen (zelfde trefwoord en beeld)\n\n` +
    "Artiestenfoto's en je muziek blijven staan.");
  if (!ok) return;
  let removed = 0, failed = 0;
  const removedIds = new Set();
  for (const c of targets) {
    try { await coverDb.remove(c.id); URL.revokeObjectURL(c.url); removed++; removedIds.add(c.id); }
    catch { failed++; }
  }
  covers = covers.filter((c) => !removedIds.has(c.id));
  if (editingCoverId && removedIds.has(editingCoverId)) editingCoverId = null;
  renderCovers(); renderPlaylist(); updateNowPlayingCover();
  setCoverStatus(`${removed} ${hoesWoord(removed)} opgeruimd.` +
    (failed ? ` ${failed} verwijderen lukte niet; probeer het opnieuw.` : " Artiestenfoto's en je muziek zijn blijven staan."));
}
(function initCleanup() {
  const btn = document.getElementById("cleanupCoversBtn");
  if (btn) btn.onclick = cleanupCovers;
})();

// --- Jaartallen ophalen van internet ----------------------------------------
// Gratis, zonder account of API-key: iTunes Search API (CORS *, live getest,
// releaseDate per nummer). Per artiest één zoekopdracht met entity=song en
// ruime limit; titels worden genormaliseerd gematcht (zelfde normalisatie als
// de hoezenkoppeling) en het vroegste releasejaar wint. Alleen matchen als de
// artiestnaam klopt; bij twijfel geen jaar invullen. Snelheid: één iTunes-
// zoekopdracht duurt zelf al ±3 s, dus vroeger (één artiest + 3,2 s pauze)
// was dat maar ±10 artiesten/minuut. Nu zoeken 6 artiesten tegelijk met
// 100 ms tussen de starts (live getest: 40 artiesten in ±16 s, geen 429).
// Vraagt iTunes toch pauze (429), dan schakelt de app automatisch terug
// naar 1 tegelijk met 3,2 s pauze en wacht ze eerst 30-60 s; gevonden
// jaren blijven altijd bewaard. MusicBrainz gaf 503 tijdens het
// testen en Deezer-zoekresultaten hebben geen releasedatum, dus alleen iTunes.
// Resultaten + al gecontroleerde nummers staan in localStorage, zodat
// stoppen/hervatten kan zonder opnieuw te zoeken. Alleen artiest- en
// titelnamen gaan naar iTunes; muziek wordt niet geüpload.
const YEARS_STORAGE_KEY = "kgb_jukebox_track_years";
function loadTrackYears() {
  if (trackYearsCache) return trackYearsCache;
  let data = null;
  try { data = JSON.parse(localStorage.getItem(YEARS_STORAGE_KEY) || "null"); } catch {}
  trackYearsCache = {
    years: data && typeof data.years === "object" && data.years ? data.years : {},
    checked: data && typeof data.checked === "object" && data.checked ? data.checked : {},
  };
  return trackYearsCache;
}
function saveTrackYears() {
  try { localStorage.setItem(YEARS_STORAGE_KEY, JSON.stringify(loadTrackYears())); } catch {}
}
function trackYearKey(track) {
  if (track && track.type === "local" && track.id) return "id:" + track.id;
  return "name:" + matchTokens(track && track.name).join(" ");
}
function fetchedYearEntry(track) {
  const entry = loadTrackYears().years[trackYearKey(track)];
  return entry && entry.year ? entry : null;
}
function titleFromTrackName(name) {
  let raw = String(name || "").replace(/\.[a-z0-9]+$/i, "").trim();
  raw = raw.replace(/^\s*(?:cd|disc|kant)?\s*\d{1,3}\s*[-.)]\s*/i, "").trim();
  const parts = raw.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) return parts.slice(1).join(" - ").trim();
  return raw;
}
function songTitleNorm(title) {
  let raw = String(title || "");
  raw = raw.replace(/[\(\[][^\)\]]*(feat\.?|ft\.?|featuring)[^\)\]]*[\)\]]/gi, " ");
  const toks = matchTokens(raw);
  const cut = toks.findIndex((t) => t === "feat" || t === "ft" || t === "featuring");
  return (cut > 0 ? toks.slice(0, cut) : toks).join(" ");
}
function yearCandidates() {
  const store = loadTrackYears();
  const byNorm = new Map();
  let noArtist = 0, alreadyChecked = 0, trackCount = 0;
  for (const t of tracks) {
    if (trackYear(t) !== null || trackDecade(t) !== null) continue;
    const artist = artistFromTrackName(t.name);
    if (!artist) { noArtist++; continue; }
    if (store.checked[trackYearKey(t)]) { alreadyChecked++; continue; }
    const norm = matchTokens(artist).join(" ");
    if (!byNorm.has(norm)) byNorm.set(norm, { artist, norm, tracks: [] });
    byNorm.get(norm).tracks.push(t);
    trackCount++;
  }
  const groups = [...byNorm.values()]
    .sort((a, b) => b.tracks.length - a.tracks.length || a.artist.localeCompare(b.artist, "nl"));
  return { groups, noArtist, alreadyChecked, trackCount };
}
async function findItunesYears(artist, signal) {
  const url = "https://itunes.apple.com/search?term=" + encodeURIComponent(artist) +
    "&media=music&entity=song&limit=200&country=BE";
  const res = await fetchWithTimeout(url, 15000, signal);
  if (res.status === 429) { const e = new Error("iTunes-limiet"); e.rateLimited = true; throw e; }
  if (!res.ok) throw new Error("iTunes gaf " + res.status);
  const data = await res.json();
  const maxYear = new Date().getFullYear() + 1;
  const byTitle = new Map();
  for (const r of data.results || []) {
    if (!r || !r.trackName || !artistNameMatches(artist, r.artistName)) continue;
    const year = parseInt(String(r.releaseDate || "").slice(0, 4), 10);
    if (!year || year < 1900 || year > maxYear) continue;
    const key = songTitleNorm(r.trackName);
    if (!key) continue;
    if (!byTitle.has(key) || year < byTitle.get(key)) byTitle.set(key, year);
  }
  return byTitle;
}
function setYearsStatus(msg) {
  const el = document.getElementById("yearsStatus");
  if (el) el.textContent = msg;
}
async function fetchTrackYears() {
  if (yearFetchState) return;
  const fetchBtn = document.getElementById("fetchYearsBtn");
  const cancelBtn = document.getElementById("cancelYearsBtn");
  const { groups, noArtist, alreadyChecked, trackCount } = yearCandidates();
  if (!groups.length) {
    if (!tracks.length) setYearsStatus("Je bibliotheek is nog leeg, dus er zijn geen jaartallen op te halen.");
    else if (alreadyChecked) setYearsStatus(`Alle nummers zonder jaartal zijn al gecontroleerd bij iTunes (${alreadyChecked} niet gevonden${noArtist ? `, ${noArtist} zonder artiest in de titel` : ""}). Die blijven onder "Onbekend" staan.`);
    else setYearsStatus("Alle nummers hebben al een jaartal, of er staat geen artiest in de titels (Artiest - Nummer).");
    return;
  }
  if (navigator.onLine === false) {
    setYearsStatus("Je bent offline. Verbind met internet en tik opnieuw op Jaartallen ophalen.");
    return;
  }
  const minutes = Math.max(1, Math.ceil(groups.length / 70));
  const ok = window.confirm(
    `Jaartallen zoeken voor ${trackCount} nummer${trackCount === 1 ? "" : "s"} van ${groups.length} artiest${groups.length === 1 ? "" : "en"}.\n\n` +
    "Per artiest wordt bij iTunes gezocht naar het jaartal van je nummers. Alleen artiest- en " +
    "titelnamen gaan naar iTunes; je muziek wordt niet geüpload. Gevonden jaren worden lokaal " +
    "op dit toestel bewaard.\n\n" +
    `Dit duurt ongeveer ${minutes} minuut${minutes === 1 ? "" : "en"}; je kunt tussendoor stoppen ` +
    "en later verdergaan, opgehaalde jaren blijven bewaard. Niet elk nummer wordt gegarandeerd " +
    "gevonden. Doorgaan?");
  if (!ok) return;
  await requestPersistence();
  const ctrl = new AbortController();
  yearFetchState = { ctrl, cancelled: false };
  if (fetchBtn) fetchBtn.disabled = true;
  if (cancelBtn) cancelBtn.hidden = false;
  const store = loadTrackYears();
  let found = 0, notFound = 0, failed = 0, done = 0, ratePauses = 0;
  let offline = false, rateStopped = false;
  const total = groups.length;
  // Adaptief tempo: snel parallel starten, bij 429 terugschakelen.
  const queue = groups.slice();
  let throttled = false;
  let pauseUntil = 0;
  let nextStartAt = 0;
  let lastRender = 0;
  const progress = (artist) => {
    setYearsStatus(`Jaartallen ophalen… ${done} van ${total} artiesten${artist ? " · " + artist : ""} · ${found} gevonden`);
    const now = Date.now();
    if (now - lastRender > 2000) { lastRender = now; renderPlaylist(); }
  };
  async function waitForTurn(workerId) {
    while (!yearFetchState.cancelled && !offline && !rateStopped) {
      if (throttled && workerId > 0) return false;
      const now = Date.now();
      const startAt = Math.max(nextStartAt, pauseUntil);
      if (now >= startAt) {
        nextStartAt = now + (throttled ? 3200 : 100);
        return true;
      }
      await sleepCancellable(Math.min(startAt - now, 1000), ctrl.signal);
    }
    return false;
  }
  async function yearsWorker(workerId) {
    while (!yearFetchState.cancelled && !offline && !rateStopped) {
      if (throttled && workerId > 0) return; // na 429 nog maar één zoeker
      const entry = queue.shift();
      if (!entry) return;
      progress(entry.artist);
      if (!(await waitForTurn(workerId))) { queue.unshift(entry); return; }
      let byTitle = null;
      try {
        byTitle = await findItunesYears(entry.artist, ctrl.signal);
      } catch (err) {
        if (yearFetchState.cancelled) return;
        if (err && err.rateLimited) {
          throttled = true;
          // Meerdere zoekers kunnen tegelijk 429 krijgen: dat is één pauze.
          if (Date.now() < pauseUntil) { queue.unshift(entry); continue; }
          if (ratePauses >= 3) { rateStopped = true; queue.unshift(entry); return; }
          ratePauses++;
          const waitSec = ratePauses === 1 ? 30 : 60;
          pauseUntil = Date.now() + waitSec * 1000;
          setYearsStatus(`iTunes vraagt even pauze (te veel zoekopdrachten). ${waitSec} seconden wachten en dan rustiger verder… Je kunt ook stoppen; opgehaalde jaren blijven bewaard.`);
          queue.unshift(entry);
          continue;
        }
        if (navigator.onLine === false) { offline = true; queue.unshift(entry); return; }
        failed += entry.tracks.length;
      }
      if (byTitle !== null) {
        for (const t of entry.tracks) {
          const key = trackYearKey(t);
          const year = byTitle.get(songTitleNorm(titleFromTrackName(t.name)));
          if (year) {
            store.years[key] = { year, source: "iTunes" };
            found++;
          } else {
            notFound++;
          }
          store.checked[key] = Date.now();
          delete t._year; delete t._decade;
        }
        saveTrackYears();
      }
      done++;
      progress("");
    }
  }
  try {
    await Promise.all([0, 1, 2, 3, 4, 5].map((i) => yearsWorker(i)));
  } finally {
    const wasCancelled = yearFetchState && yearFetchState.cancelled;
    yearFetchState = null;
    if (fetchBtn) fetchBtn.disabled = false;
    if (cancelBtn) cancelBtn.hidden = true;
    renderPlaylist();
    const parts = [];
    if (found) parts.push(`${found} jaartal${found === 1 ? "" : "len"} gevonden en lokaal bewaard`);
    if (notFound) parts.push(`${notFound} niet gevonden bij iTunes`);
    if (failed) parts.push(`${failed} mislukt`);
    if (offline) parts.push("gestopt omdat je offline bent; tik later opnieuw op Jaartallen ophalen voor de rest");
    else if (rateStopped) parts.push("gestopt omdat iTunes een langere pauze vraagt; probeer het over een tijdje opnieuw, de rest wordt dan verder opgehaald");
    else if (wasCancelled) parts.push("gestopt op jouw verzoek; opgehaalde jaren blijven bewaard en de rest kan later verder");
    setYearsStatus(parts.length ? parts.join(" · ") + "." : "Geen jaartallen opgehaald.");
  }
}
(function initYears() {
  const fetchBtn = document.getElementById("fetchYearsBtn");
  const cancelBtn = document.getElementById("cancelYearsBtn");
  if (fetchBtn) fetchBtn.onclick = fetchTrackYears;
  if (cancelBtn) cancelBtn.onclick = () => {
    if (yearFetchState) { yearFetchState.cancelled = true; yearFetchState.ctrl.abort(); }
  };
})();

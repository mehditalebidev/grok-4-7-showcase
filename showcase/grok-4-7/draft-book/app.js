"use strict";

const SHAFTS = 8;
const TREADLES = 8;
const ENDS = 24;
const PICKS = 24;
const BITS = 208;
const STORAGE_KEY = "grok-4-7:draft-book:draft";
const DEFAULT_WARP = "#1e3a6e";
const DEFAULT_WEFT = "#9c3b3b";

function emptyTieup() {
  const tie = [];
  for (let t = 0; t < TREADLES; t += 1) tie.push(Array(SHAFTS).fill(false));
  return tie;
}

function twillTieup() {
  const tie = emptyTieup();
  for (let t = 0; t < 4; t += 1) {
    tie[t][t] = true;
    tie[t][(t + 1) % 4] = true;
  }
  return tie;
}

function plainWeave() {
  const threading = [];
  const treadling = [];
  for (let i = 0; i < ENDS; i += 1) {
    threading.push(i % 2);
    treadling.push(i % 2);
  }
  const tieup = emptyTieup();
  tieup[0][0] = true;
  tieup[1][1] = true;
  return { threading, tieup, treadling };
}

function twill22() {
  const threading = [];
  const treadling = [];
  for (let i = 0; i < ENDS; i += 1) {
    threading.push(i % 4);
    treadling.push(i % 4);
  }
  return { threading, tieup: twillTieup(), treadling };
}

function pointTwill() {
  const turn = [0, 1, 2, 3, 3, 2, 1, 0];
  const threading = [];
  const treadling = [];
  for (let i = 0; i < ENDS; i += 1) {
    threading.push(turn[i % 8]);
    treadling.push(i % 4);
  }
  return { threading, tieup: twillTieup(), treadling };
}

const PRESETS = {
  plain: plainWeave(),
  twill: twill22(),
  point: pointTwill(),
};

const PRESET_LABEL = {
  plain: "Plain weave",
  twill: "2/2 twill",
  point: "Point twill",
};

function cloneDraft(draft) {
  return {
    threading: draft.threading.slice(),
    treadling: draft.treadling.slice(),
    tieup: draft.tieup.map((row) => row.slice()),
  };
}

function sameStructure(a, b) {
  for (let i = 0; i < ENDS; i += 1) {
    if (a.threading[i] !== b.threading[i]) return false;
  }
  for (let i = 0; i < PICKS; i += 1) {
    if (a.treadling[i] !== b.treadling[i]) return false;
  }
  for (let t = 0; t < TREADLES; t += 1) {
    for (let s = 0; s < SHAFTS; s += 1) {
      if (Boolean(a.tieup[t][s]) !== Boolean(b.tieup[t][s])) return false;
    }
  }
  return true;
}

function warpUp(draft, pick, end) {
  return Boolean(draft.tieup[draft.treadling[pick]][draft.threading[end]]);
}

function presetId(draft) {
  if (sameStructure(draft, PRESETS.twill)) return "twill";
  if (sameStructure(draft, PRESETS.plain)) return "plain";
  if (sameStructure(draft, PRESETS.point)) return "point";
  return "";
}

function presetLabel(draft) {
  const id = presetId(draft);
  return id ? PRESET_LABEL[id] : "Custom draft";
}

function pushBits(bits, value, width) {
  for (let shift = width - 1; shift >= 0; shift -= 1) {
    bits.push((value >>> shift) & 1);
  }
}

/* 208 bits, MSB first: threading (24 x 3), treadling (24 x 3), tie-up (treadle, then shaft). */
function encodeDraft(draft) {
  const bits = [];
  for (let i = 0; i < ENDS; i += 1) pushBits(bits, draft.threading[i], 3);
  for (let i = 0; i < PICKS; i += 1) pushBits(bits, draft.treadling[i], 3);
  for (let t = 0; t < TREADLES; t += 1) {
    for (let s = 0; s < SHAFTS; s += 1) bits.push(draft.tieup[t][s] ? 1 : 0);
  }
  let n = 0n;
  for (let i = 0; i < BITS; i += 1) n = (n << 1n) | BigInt(bits[i]);
  return n.toString(36);
}

function decodeDraft(text) {
  if (!text || !/^[0-9a-z]+$/.test(text)) return null;
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  let n = 0n;
  for (let i = 0; i < text.length; i += 1) {
    const v = alphabet.indexOf(text[i]);
    if (v < 0) return null;
    n = n * 36n + BigInt(v);
  }
  if (n >= 1n << BigInt(BITS)) return null;
  const bits = new Array(BITS);
  for (let k = 0; k < BITS; k += 1) {
    bits[k] = Number((n >> BigInt(BITS - 1 - k)) & 1n);
  }
  let cursor = 0;
  function take(width) {
    let value = 0;
    for (let i = 0; i < width; i += 1) {
      value = (value << 1) | bits[cursor];
      cursor += 1;
    }
    return value;
  }
  const threading = [];
  const treadling = [];
  for (let i = 0; i < ENDS; i += 1) threading.push(take(3));
  for (let i = 0; i < PICKS; i += 1) treadling.push(take(3));
  const tieup = emptyTieup();
  for (let t = 0; t < TREADLES; t += 1) {
    for (let s = 0; s < SHAFTS; s += 1) tieup[t][s] = take(1) === 1;
  }
  return { threading, tieup, treadling };
}

function validColor(value) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

function validDraft(data) {
  if (!data || typeof data !== "object") return false;
  if (!Array.isArray(data.threading) || data.threading.length !== ENDS) return false;
  if (!Array.isArray(data.treadling) || data.treadling.length !== PICKS) return false;
  if (!Array.isArray(data.tieup) || data.tieup.length !== TREADLES) return false;
  for (let i = 0; i < ENDS; i += 1) {
    const shaft = data.threading[i];
    const treadle = data.treadling[i];
    if (!Number.isInteger(shaft) || shaft < 0 || shaft > 7) return false;
    if (!Number.isInteger(treadle) || treadle < 0 || treadle > 7) return false;
  }
  for (let t = 0; t < TREADLES; t += 1) {
    const row = data.tieup[t];
    if (!Array.isArray(row) || row.length !== SHAFTS) return false;
    for (let s = 0; s < SHAFTS; s += 1) {
      if (typeof row[s] !== "boolean") return false;
    }
  }
  return true;
}

/* END PURE */

const state = {
  threading: [],
  tieup: [],
  treadling: [],
  warp: DEFAULT_WARP,
  weft: DEFAULT_WEFT,
};

const clothEl = document.getElementById("cloth");
const threadingEl = document.getElementById("threading");
const tieupEl = document.getElementById("tieup");
const treadlingEl = document.getElementById("treadling");
const captionEl = document.getElementById("caption");
const statusEl = document.getElementById("status");
const warpInput = document.getElementById("warp-color");
const weftInput = document.getElementById("weft-color");
const downloadBtn = document.getElementById("download");
const copyBtn = document.getElementById("copy-link");

let noteTimer = 0;
let storageNoteShown = false;

function note(text, sticky) {
  statusEl.textContent = text;
  window.clearTimeout(noteTimer);
  if (!sticky && text) {
    noteTimer = window.setTimeout(() => {
      statusEl.textContent = "";
    }, 4000);
  }
}

function storageFailed() {
  if (storageNoteShown) return;
  storageNoteShown = true;
  note("This browser did not keep the draft.", true);
}

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!validDraft(data)) return null;
    return data;
  } catch (err) {
    storageFailed();
    return null;
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      threading: state.threading,
      tieup: state.tieup,
      treadling: state.treadling,
      warp: state.warp,
      weft: state.weft,
    }));
  } catch (err) {
    storageFailed();
  }
}

function hashPayload() {
  const raw = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  if (!raw) return "";
  const parts = raw.split("&");
  for (let i = 0; i < parts.length; i += 1) {
    const eq = parts[i].indexOf("=");
    if (eq === -1) continue;
    if (parts[i].slice(0, eq) === "d") return parts[i].slice(eq + 1).toLowerCase();
  }
  return "";
}

function setStructure(draft) {
  const next = cloneDraft(draft);
  state.threading = next.threading;
  state.tieup = next.tieup;
  state.treadling = next.treadling;
}

function applyColors() {
  const warp = validColor(state.warp) ? state.warp.toLowerCase() : DEFAULT_WARP;
  const weft = validColor(state.weft) ? state.weft.toLowerCase() : DEFAULT_WEFT;
  state.warp = warp;
  state.weft = weft;
  document.documentElement.style.setProperty("--warp", warp);
  document.documentElement.style.setProperty("--weft", weft);
  warpInput.value = warp;
  weftInput.value = weft;
}

function syncChrome() {
  const label = presetLabel(state);
  captionEl.textContent = label + ". Click a cell to change the cloth.";
  clothEl.setAttribute("aria-label", "Cloth drawdown, " + label + ", 24 ends by 24 picks");
  const buttons = document.querySelectorAll("[data-preset]");
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    const on = presetId(state) === btn.dataset.preset;
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function paintThreading() {
  const buttons = threadingEl.children;
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    const on = state.threading[Number(btn.dataset.end)] === Number(btn.dataset.shaft);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function paintTieup() {
  const buttons = tieupEl.children;
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    const on = state.tieup[Number(btn.dataset.treadle)][Number(btn.dataset.shaft)];
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function paintTreadling() {
  const buttons = treadlingEl.children;
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    const on = state.treadling[Number(btn.dataset.pick)] === Number(btn.dataset.treadle);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function paintCloth() {
  const cells = clothEl.children;
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    const up = warpUp(state, Number(cell.dataset.pick), Number(cell.dataset.end));
    cell.classList.toggle("up", up);
  }
}

function paintAll() {
  applyColors();
  paintThreading();
  paintTieup();
  paintTreadling();
  paintCloth();
  syncChrome();
}

function makeButton(label) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.tabIndex = -1;
  btn.setAttribute("aria-label", label);
  btn.setAttribute("aria-pressed", "false");
  return btn;
}

function buildGrids() {
  for (let row = 0; row < SHAFTS; row += 1) {
    const shaft = SHAFTS - 1 - row;
    for (let end = 0; end < ENDS; end += 1) {
      const btn = makeButton("End " + (end + 1) + " shaft " + (shaft + 1));
      btn.dataset.end = String(end);
      btn.dataset.shaft = String(shaft);
      btn.dataset.r = String(row);
      btn.dataset.c = String(end);
      threadingEl.appendChild(btn);
    }
  }
  for (let row = 0; row < SHAFTS; row += 1) {
    const shaft = SHAFTS - 1 - row;
    for (let treadle = 0; treadle < TREADLES; treadle += 1) {
      const btn = makeButton("Treadle " + (treadle + 1) + " shaft " + (shaft + 1));
      btn.dataset.treadle = String(treadle);
      btn.dataset.shaft = String(shaft);
      btn.dataset.r = String(row);
      btn.dataset.c = String(treadle);
      tieupEl.appendChild(btn);
    }
  }
  for (let pick = 0; pick < PICKS; pick += 1) {
    for (let treadle = 0; treadle < TREADLES; treadle += 1) {
      const btn = makeButton("Pick " + (pick + 1) + " treadle " + (treadle + 1));
      btn.dataset.pick = String(pick);
      btn.dataset.treadle = String(treadle);
      btn.dataset.r = String(pick);
      btn.dataset.c = String(treadle);
      treadlingEl.appendChild(btn);
    }
  }
  threadingEl.children[0].tabIndex = 0;
  tieupEl.children[0].tabIndex = 0;
  treadlingEl.children[0].tabIndex = 0;

  const cloth = document.createDocumentFragment();
  for (let pick = 0; pick < PICKS; pick += 1) {
    for (let end = 0; end < ENDS; end += 1) {
      const cell = document.createElement("span");
      cell.dataset.pick = String(pick);
      cell.dataset.end = String(end);
      cell.setAttribute("aria-hidden", "true");
      cloth.appendChild(cell);
    }
  }
  clothEl.appendChild(cloth);
}

function parkFocus(btn) {
  const grid = btn.closest(".grid");
  const current = grid.querySelector('[tabindex="0"]');
  if (current && current !== btn) current.tabIndex = -1;
  btn.tabIndex = 0;
}

function onGridKey(event) {
  const btn = event.target;
  if (!(btn instanceof HTMLButtonElement)) return;
  const grid = btn.closest(".grid");
  if (!grid) return;
  let dr = 0;
  let dc = 0;
  if (event.key === "ArrowUp") dr = -1;
  else if (event.key === "ArrowDown") dr = 1;
  else if (event.key === "ArrowLeft") dc = -1;
  else if (event.key === "ArrowRight") dc = 1;
  else return;
  event.preventDefault();
  const rows = Number(grid.dataset.rows);
  const cols = Number(grid.dataset.cols);
  const r = Number(btn.dataset.r);
  const c = Number(btn.dataset.c);
  const nr = Math.min(rows - 1, Math.max(0, r + dr));
  const nc = Math.min(cols - 1, Math.max(0, c + dc));
  if (nr === r && nc === c) return;
  const next = grid.querySelector('[data-r="' + nr + '"][data-c="' + nc + '"]');
  if (!next) return;
  btn.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

function afterEdit() {
  paintAll();
  persist();
}

function bindGrids() {
  threadingEl.addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn || !threadingEl.contains(btn)) return;
    parkFocus(btn);
    const end = Number(btn.dataset.end);
    const shaft = Number(btn.dataset.shaft);
    if (state.threading[end] === shaft) return;
    state.threading[end] = shaft;
    afterEdit();
  });
  tieupEl.addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn || !tieupEl.contains(btn)) return;
    parkFocus(btn);
    const treadle = Number(btn.dataset.treadle);
    const shaft = Number(btn.dataset.shaft);
    state.tieup[treadle][shaft] = !state.tieup[treadle][shaft];
    afterEdit();
  });
  treadlingEl.addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn || !treadlingEl.contains(btn)) return;
    parkFocus(btn);
    const pick = Number(btn.dataset.pick);
    const treadle = Number(btn.dataset.treadle);
    if (state.treadling[pick] === treadle) return;
    state.treadling[pick] = treadle;
    afterEdit();
  });
  threadingEl.addEventListener("keydown", onGridKey);
  tieupEl.addEventListener("keydown", onGridKey);
  treadlingEl.addEventListener("keydown", onGridKey);
}

function bindControls() {
  const presets = document.querySelectorAll("[data-preset]");
  for (let i = 0; i < presets.length; i += 1) {
    presets[i].addEventListener("click", () => {
      const id = presets[i].dataset.preset;
      if (!PRESETS[id]) return;
      setStructure(PRESETS[id]);
      afterEdit();
    });
  }
  function onColor(input, key) {
    const value = input.value;
    if (!validColor(value)) return;
    state[key] = value.toLowerCase();
    applyColors();
    persist();
  }
  warpInput.addEventListener("input", () => onColor(warpInput, "warp"));
  weftInput.addEventListener("input", () => onColor(weftInput, "weft"));
  downloadBtn.addEventListener("click", downloadCloth);
  copyBtn.addEventListener("click", copyLink);
}

function downloadCloth() {
  const cell = 20;
  const canvas = document.createElement("canvas");
  canvas.width = ENDS * cell;
  canvas.height = PICKS * cell;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    note("This browser did not make the image.");
    return;
  }
  for (let pick = 0; pick < PICKS; pick += 1) {
    for (let end = 0; end < ENDS; end += 1) {
      ctx.fillStyle = warpUp(state, pick, end) ? state.warp : state.weft;
      ctx.fillRect(end * cell, pick * cell, cell, cell);
    }
  }
  const link = document.createElement("a");
  link.download = "draft-book-cloth.png";
  function clickUrl(url) {
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  if (canvas.toBlob) {
    canvas.toBlob((blob) => {
      if (!blob) {
        clickUrl(canvas.toDataURL("image/png"));
        return;
      }
      const url = URL.createObjectURL(blob);
      clickUrl(url);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
    return;
  }
  clickUrl(canvas.toDataURL("image/png"));
}

function fallbackCopy(text) {
  const active = document.activeElement;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "0";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (err) {
    ok = false;
  }
  area.remove();
  if (active && active.focus) active.focus();
  if (!ok) return Promise.reject(new Error("copy"));
  return Promise.resolve();
}

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return fallbackCopy(text);
}

function copyLink() {
  const encoded = encodeDraft(state);
  const url = new URL(location.href);
  url.hash = "d=" + encoded;
  history.replaceState(null, "", url.hash);
  copyText(url.toString()).then(
    () => note("Link copied."),
    () => note("The link is in the address bar. Copy it from there.")
  );
}

function adoptHash(payload, announce) {
  const draft = decodeDraft(payload);
  if (!draft) {
    if (announce) note("This link did not hold a draft.", true);
    return false;
  }
  setStructure(draft);
  return true;
}

function boot() {
  buildGrids();
  const stored = readStored();
  const payload = hashPayload();
  let fromHash = false;
  if (payload) fromHash = adoptHash(payload, true);
  if (!fromHash) {
    if (stored) setStructure(stored);
    else setStructure(PRESETS.twill);
  }
  if (stored && validColor(stored.warp)) state.warp = stored.warp;
  if (stored && validColor(stored.weft)) state.weft = stored.weft;
  if (!stored) {
    state.warp = DEFAULT_WARP;
    state.weft = DEFAULT_WEFT;
  }
  paintAll();
  bindGrids();
  bindControls();
  window.addEventListener("hashchange", () => {
    const next = hashPayload();
    if (!next) return;
    if (!adoptHash(next, true)) return;
    paintAll();
    persist();
  });
}

boot();

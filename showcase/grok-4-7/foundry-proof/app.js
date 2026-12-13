/* House stack matches --face in style.css. Checksums are not verified. */
const HOUSE_STACK = 'Palatino, "Palatino Linotype", Georgia, serif';
const UI_STACK = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const KEY_SENTENCE = "grok-4-7:foundry-proof:sentence";
const KEY_LAST = "grok-4-7:foundry-proof:last-family";
const SENTENCES = {
  fox: "The quick brown fox jumps over the lazy dog",
  sphinx: "Sphinx of black quartz, judge my vow",
};
const SFNT_MAGICS = new Set([0x00010000, 0x4f54544f, 0x74727565, 0x74797031]);

const state = {
  sentence: "fox",
  proofNo: 1,
  label: "House sample · system font",
  canvasStack: HOUSE_STACK,
  loadedFace: null,
  meta: {
    full: "House sample",
    family: "Palatino",
    sub: "",
    ps: "",
    glyphs: "",
    file: "",
    tables: "",
  },
};

function formatNo(n) {
  const text = n < 1000 ? String(n).padStart(3, "0") : String(n);
  return `No. ${text}`;
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function dash(value) {
  const text = String(value ?? "").trim();
  return text ? text : "—";
}

function parseFont(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) {
    throw new Error("This file is too small to be a font. The specimen on the page stays.");
  }
  const view = new DataView(buffer);
  const version = view.getUint32(0, false);
  if (!SFNT_MAGICS.has(version)) {
    throw new Error("This file is not a font Foundry Proof can read. The specimen on the page stays.");
  }
  const numTables = view.getUint16(4, false);
  if (numTables < 1 || numTables > 512 || 12 + numTables * 16 > buffer.byteLength) {
    throw new Error("The font table list is not valid. The specimen on the page stays.");
  }
  const tables = new Map();
  for (let i = 0; i < numTables; i += 1) {
    const rec = 12 + i * 16;
    let tag = "";
    for (let c = 0; c < 4; c += 1) tag += String.fromCharCode(view.getUint8(rec + c));
    if (!tables.has(tag)) {
      tables.set(tag, {
        offset: view.getUint32(rec + 8, false),
        length: view.getUint32(rec + 12, false),
      });
    }
  }
  return {
    numTables,
    names: readNames(buffer, view, tables.get("name")),
    glyphCount: readGlyphCount(buffer, view, tables.get("maxp")),
  };
}

function readGlyphCount(buffer, view, table) {
  if (!table || table.length < 6) return null;
  const start = table.offset;
  if (start < 0 || start + 6 > buffer.byteLength) return null;
  return view.getUint16(start + 4, false);
}

function readNames(buffer, view, table) {
  const empty = { family: "", sub: "", full: "", ps: "" };
  if (!table || table.length < 6) return empty;
  const start = table.offset;
  if (start < 0 || start + 6 > buffer.byteLength) return empty;
  const tableEnd = Math.min(buffer.byteLength, start + table.length);
  const count = view.getUint16(start + 2, false);
  const stringOffset = view.getUint16(start + 4, false);
  const records = [];
  const maxRecords = Math.min(count, 4096);
  for (let i = 0; i < maxRecords; i += 1) {
    const rec = start + 6 + i * 12;
    if (rec + 12 > tableEnd) break;
    records.push({
      platformID: view.getUint16(rec, false),
      languageID: view.getUint16(rec + 4, false),
      nameID: view.getUint16(rec + 6, false),
      length: view.getUint16(rec + 8, false),
      offset: view.getUint16(rec + 10, false),
    });
  }

  function textOf(rec) {
    const abs = start + stringOffset + rec.offset;
    if (rec.length <= 0 || abs < start || abs + rec.length > tableEnd) return "";
    const bytes = new Uint8Array(buffer, abs, rec.length);
    let raw = "";
    if (rec.platformID === 3 || rec.platformID === 0) {
      const chars = [];
      for (let i = 0; i + 1 < bytes.length; i += 2) {
        chars.push(String.fromCharCode((bytes[i] << 8) | bytes[i + 1]));
      }
      raw = chars.join("");
    } else {
      raw = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    }
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
    return raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  }

  function scoreOf(rec) {
    const lang = rec.languageID;
    const english = (lang & 0x3ff) === 0x09;
    if (rec.platformID === 3 && lang === 0x0409) return 0;
    if (rec.platformID === 3 && english) return 1;
    if (rec.platformID === 3 && lang === 0) return 2;
    if (rec.platformID === 3) return 3;
    if (rec.platformID === 0) return 4;
    if (rec.platformID === 1 && lang === 0) return 5;
    if (rec.platformID === 1) return 6;
    return 7;
  }

  function pick(id) {
    let best = "";
    let bestScore = 99;
    for (const rec of records) {
      if (rec.nameID !== id) continue;
      const score = scoreOf(rec);
      if (score > bestScore) continue;
      if (score === bestScore && best) continue;
      const text = textOf(rec);
      if (!text) continue;
      best = text;
      bestScore = score;
    }
    return best;
  }

  return {
    family: pick(1),
    sub: pick(2),
    full: pick(4),
    ps: pick(6),
  };
}

function init() {
  buildAlphabet();
  restoreStorage();
  renderRecord();
  renderIdentity();
  paintSentence();
  bindSentences();
  bindDrop();
  document.getElementById("download").addEventListener("click", downloadSpecimen);
}

function buildAlphabet() {
  const root = document.getElementById("alphabet");
  root.replaceChildren();
  for (const code of [65, 97]) {
    const row = document.createElement("p");
    row.className = "letters specimen-type";
    for (let i = 0; i < 26; i += 1) {
      const span = document.createElement("span");
      span.className = "letter is-present";
      span.title = "present";
      span.textContent = String.fromCharCode(code + i);
      row.appendChild(span);
    }
    root.appendChild(row);
  }
}

function markCoverage(allPresent) {
  document.querySelectorAll(".letter").forEach((el) => {
    el.classList.toggle("is-present", allPresent);
    if (allPresent) el.title = "present";
    else el.removeAttribute("title");
  });
  document.getElementById("coverage").textContent = allPresent
    ? "A–Z and a–z: all present"
    : "A–Z and a–z: Not measured";
}

function renderRecord() {
  const m = state.meta;
  document.getElementById("full").textContent = dash(m.full);
  document.getElementById("family").textContent = dash(m.family);
  document.getElementById("sub").textContent = dash(m.sub);
  document.getElementById("ps").textContent = dash(m.ps);
  document.getElementById("glyphs").textContent = dash(m.glyphs);
  document.getElementById("filesize").textContent = dash(m.file);
  document.getElementById("tables").textContent = dash(m.tables);
}

function renderIdentity() {
  document.getElementById("number").textContent = formatNo(state.proofNo);
  document.getElementById("label").textContent = state.label;
}

function paintSentence() {
  const text = SENTENCES[state.sentence] || SENTENCES.fox;
  document.querySelectorAll(".sample").forEach((el) => {
    el.textContent = text;
  });
}

function showError(message) {
  const el = document.getElementById("error");
  el.hidden = false;
  el.textContent = message;
}

function clearError() {
  const el = document.getElementById("error");
  el.hidden = true;
  el.textContent = "";
}

function setStatus(message) {
  document.getElementById("status").textContent = message;
}

let storageNoted = false;

function showStorageNote() {
  if (storageNoted) return;
  storageNoted = true;
  const el = document.getElementById("storage-note");
  el.hidden = false;
  el.textContent = "This browser did not keep the choice. The page still works.";
}

function storageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (err) {
    showStorageNote();
    return null;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (err) {
    showStorageNote();
  }
}

function showLast(name) {
  const clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, 180);
  const el = document.getElementById("last");
  if (!clean) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = `Last successful family: ${clean}`;
}

function restoreStorage() {
  const sentence = storageGet(KEY_SENTENCE);
  if (sentence === "fox" || sentence === "sphinx") state.sentence = sentence;
  const radio = document.querySelector(`input[name="sentence"][value="${state.sentence}"]`);
  if (radio) radio.checked = true;
  showLast(storageGet(KEY_LAST));
}

function bindSentences() {
  document.querySelectorAll('input[name="sentence"]').forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      if (input.value !== "fox" && input.value !== "sphinx") return;
      state.sentence = input.value;
      paintSentence();
      storageSet(KEY_SENTENCE, state.sentence);
    });
  });
}

let busy = false;
let pendingFile = null;
let faceSerial = 0;
let lastToken = "";
let lastAt = 0;

function bindDrop() {
  const drop = document.getElementById("drop");
  const input = document.getElementById("file");
  let depth = 0;

  window.addEventListener("dragenter", (event) => {
    event.preventDefault();
    depth += 1;
    drop.classList.add("is-over");
  }, true);
  window.addEventListener("dragover", (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }, true);
  window.addEventListener("dragleave", () => {
    depth -= 1;
    if (depth <= 0) {
      depth = 0;
      drop.classList.remove("is-over");
    }
  }, true);
  window.addEventListener("drop", (event) => {
    event.preventDefault();
    depth = 0;
    drop.classList.remove("is-over");
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) queueFile(file);
  }, true);
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    input.value = "";
    if (file) queueFile(file);
  });
}

function queueFile(file) {
  const token = `${file.name}:${file.size}:${file.lastModified}`;
  const now = Date.now();
  if (token === lastToken && now - lastAt < 500) return;
  lastToken = token;
  lastAt = now;
  pendingFile = file;
  if (busy) return;
  busy = true;
  pump()
    .catch(() => {
      showError("The file could not be read. The specimen on the page stays.");
    })
    .finally(() => {
      busy = false;
    });
}

async function pump() {
  while (pendingFile) {
    const next = pendingFile;
    pendingFile = null;
    await processFile(next);
  }
}

async function processFile(file) {
  const filename = String(file.name || "").trim();
  if (!/\.(ttf|otf)$/i.test(filename)) {
    showError("This file is not a .ttf or a .otf. The specimen on the page stays.");
    return;
  }
  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (err) {
    showError("The file could not be read. The specimen on the page stays.");
    return;
  }
  let parsed;
  try {
    parsed = parseFont(buffer);
  } catch (err) {
    showError(err.message || "This file is not a font Foundry Proof can read. The specimen on the page stays.");
    buffer = null;
    return;
  }
  state.meta = {
    full: parsed.names.full,
    family: parsed.names.family,
    sub: parsed.names.sub,
    ps: parsed.names.ps,
    glyphs: parsed.glyphCount === null ? "" : String(parsed.glyphCount),
    file: formatKB(file.size),
    tables: String(parsed.numTables),
  };
  renderRecord();
  const displayName = parsed.names.full || parsed.names.family || filename;
  try {
    faceSerial += 1;
    const faceName = `FoundryProof${faceSerial}`;
    const face = new FontFace(faceName, buffer, {
      style: "normal",
      weight: "400",
      display: "block",
    });
    await face.load();
    document.fonts.add(face);
    try {
      await document.fonts.load(`72px "${faceName}"`);
    } catch (err) {
      /* The face is already loaded. Canvas and CSS can still use it. */
    }
    if (state.loadedFace) {
      try {
        document.fonts.delete(state.loadedFace);
      } catch (err) {
        /* The new face stays registered. */
      }
    }
    state.loadedFace = face;
    const stack = `"${faceName}", ${HOUSE_STACK}`;
    document.documentElement.style.setProperty("--face", stack);
    state.canvasStack = stack;
    state.label = `${displayName} · local file`;
    state.proofNo += 1;
    markCoverage(false);
    renderIdentity();
    clearError();
    const memory = (parsed.names.family || parsed.names.full || filename).slice(0, 180);
    storageSet(KEY_LAST, memory);
    showLast(memory);
    setStatus(`${displayName} is on the proof.`);
  } catch (err) {
    showError("The names were read, but the preview could not load. The letters still show the previous specimen.");
    setStatus("The names were read, but the preview could not load.");
  }
  buffer = null;
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const next = `${line} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function recordLine() {
  const m = state.meta;
  return [
    `Full name ${dash(m.full)}`,
    `Family ${dash(m.family)}`,
    `Subfamily ${dash(m.sub)}`,
    `PostScript ${dash(m.ps)}`,
    `Glyphs ${dash(m.glyphs)}`,
    `File ${dash(m.file)}`,
    `Tables ${dash(m.tables)}`,
  ].join("    ");
}

function paintSpecimen() {
  const width = 1400;
  const pad = 72;
  const face = state.canvasStack;
  const sentence = SENTENCES[state.sentence] || SENTENCES.fox;
  const probeCanvas = document.createElement("canvas");
  const probe = probeCanvas.getContext("2d");
  if (!probe) throw new Error("canvas");

  const sizes = [72, 48, 36, 24, 18];
  const textX = pad + 86;
  const textMax = width - textX - pad;
  const blocks = sizes.map((size) => {
    const font = `${size}px ${face}`;
    probe.font = font;
    return {
      size,
      lines: wrapText(probe, sentence, textMax),
      lineH: Math.round(size * 1.18),
      font,
    };
  });

  const labelFont = `20px ${UI_STACK}`;
  probe.font = labelFont;
  const labelWrapped = wrapText(probe, state.label, width - pad * 2 - 230);
  const metaFont = `18px ${UI_STACK}`;
  probe.font = metaFont;
  const metaLines = wrapText(probe, recordLine(), width - pad * 2);
  const cover = document.getElementById("coverage").textContent || "";

  const cmds = [];
  let y = 84;
  cmds.push({ op: "number", y, text: formatNo(state.proofNo) });
  y += 40;
  cmds.push({ op: "title", y, text: "Foundry Proof" });
  y += 34;
  labelWrapped.forEach((line) => {
    cmds.push({ op: "label", y, text: line });
    y += 26;
  });
  y += 8;
  cmds.push({ op: "rule", y });
  y += 48;
  blocks.forEach((block) => {
    block.lines.forEach((line, index) => {
      cmds.push({
        op: "sample",
        y,
        text: line,
        size: block.size,
        font: block.font,
        mark: index === 0,
      });
      y += block.lineH;
    });
    y += 8;
  });
  y += 16;
  cmds.push({ op: "big", y, text: "Hamburgefontsiv", font: `36px ${face}` });
  y += 48;
  cmds.push({ op: "big", y, text: "0123456789", font: `36px ${face}` });
  y += 46;
  metaLines.forEach((line) => {
    cmds.push({ op: "meta", y, text: line });
    y += 26;
  });
  y += 4;
  cmds.push({ op: "meta", y, text: cover });
  y += 68;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = y * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, width, y);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.save();
  ctx.translate(width - pad - 20, 86);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.strokeStyle = "#c83c2b";
  ctx.lineWidth = 3;
  ctx.strokeRect(-78, -22, 156, 44);
  ctx.fillStyle = "#c83c2b";
  ctx.font = `700 22px ${UI_STACK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PROOF", 0, 1);
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  cmds.forEach((cmd) => {
    if (cmd.op === "number") {
      ctx.fillStyle = "#c83c2b";
      ctx.font = `18px ${UI_STACK}`;
      ctx.fillText(cmd.text, pad, cmd.y);
      return;
    }
    if (cmd.op === "rule") {
      ctx.strokeStyle = "#1a1a1a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, cmd.y);
      ctx.lineTo(width - pad, cmd.y);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = "#1a1a1a";
    if (cmd.op === "title") {
      ctx.font = `32px ${UI_STACK}`;
      ctx.fillText(cmd.text, pad, cmd.y);
      return;
    }
    if (cmd.op === "label") {
      ctx.font = labelFont;
      ctx.fillText(cmd.text, pad, cmd.y);
      return;
    }
    if (cmd.op === "sample") {
      if (cmd.mark) {
        ctx.font = `16px ${UI_STACK}`;
        ctx.fillText(String(cmd.size), pad, cmd.y);
      }
      ctx.font = cmd.font;
      ctx.fillText(cmd.text, textX, cmd.y);
      return;
    }
    if (cmd.op === "big") {
      ctx.font = cmd.font;
      ctx.fillText(cmd.text, pad, cmd.y);
      return;
    }
    ctx.font = metaFont;
    ctx.fillText(cmd.text, pad, cmd.y);
  });
  return canvas;
}

function downloadSpecimen() {
  try {
    const canvas = paintSpecimen();
    const link = document.createElement("a");
    const slug = state.proofNo < 1000 ? String(state.proofNo).padStart(3, "0") : String(state.proofNo);
    link.href = canvas.toDataURL("image/png");
    link.download = `foundry-proof-${slug}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch (err) {
    showError("The specimen image could not be made.");
  }
}

if (typeof document !== "undefined") init();

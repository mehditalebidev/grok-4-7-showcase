(function () {
  "use strict";

  var STORE_KEY = "grok-4-7:cent-staff:best-hold";
  var MIC_FAIL = "Microphone unavailable. A demo tone is on the meter.";
  var TONIC = 440;
  var DRONE_GAIN = 0.06;
  var UNDER_GAIN = 0.02;
  var SPREAD = 1.18;
  var TRACE_KEEP = 28;
  var UI_FONT = '"Arial Narrow", "Helvetica Condensed", "Nimbus Sans Narrow", sans-serif';
  var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  var INTERVALS = [
    { name: "minor third", ratio: 6 / 5 },
    { name: "major third", ratio: 5 / 4 },
    { name: "perfect fourth", ratio: 4 / 3 },
    { name: "perfect fifth", ratio: 3 / 2 },
    { name: "minor sixth", ratio: 8 / 5 },
    { name: "major sixth", ratio: 5 / 3 },
    { name: "octave", ratio: 2 / 1 }
  ];

  var promptEl = document.getElementById("prompt");
  var staffEl = document.getElementById("staff");
  var noteEl = document.getElementById("note");
  var hzEl = document.getElementById("target-hz");
  var centsEl = document.getElementById("cents");
  var biasEl = document.getElementById("bias");
  var statusEl = document.getElementById("status");
  var heardEl = document.getElementById("heard");
  var holdEl = document.getElementById("hold");
  var bestEl = document.getElementById("best");
  var storageNoteEl = document.getElementById("storage-note");
  var playBtn = document.getElementById("play");
  var stopBtn = document.getElementById("stop");
  var droneLamp = document.getElementById("drone-lamp");
  var droneStateEl = document.getElementById("drone-state");
  var listenBtn = document.getElementById("listen");
  var demoBtn = document.getElementById("demo");
  var noticeEl = document.getElementById("notice");
  var tuneEl = document.getElementById("tune");
  var tuneValEl = document.getElementById("tune-val");
  var arcCanvas = document.getElementById("arc");
  var arcWrap = document.getElementById("arc-wrap");
  var intervalButtons = Array.prototype.slice.call(document.querySelectorAll(".intervals button"));
  var arcCtx = arcCanvas.getContext("2d");

  var audioCtx = null;
  var analyser = null;
  var timeBuf = null;
  var sink = null;
  var droneOsc = null;
  var droneGain = null;
  var underOsc = null;
  var underGain = null;
  var droneOn = false;
  var droneLevel = 0;
  var micStream = null;
  var micNode = null;
  var demoOsc = null;
  var demoGain = null;
  var demoTap = null;
  var mode = "idle";
  var listenSeq = 0;
  var intervalIndex = 3;
  var demoCents = 18;
  var holdSec = 0;
  var outsideMs = 0;
  var bestSec = 0;
  var bestDirty = false;
  var lastSaveAt = 0;
  var storageBlocked = false;
  var heldHz = 0;
  var heldAt = 0;
  var latest = null;
  var shownCents = 0;
  var cssW = 0;
  var cssH = 0;
  var lastTs = 0;
  var trace = [];
  var traceMs = 0;
  var reduceMotion = false;

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  function setPressed(button, on) {
    var next = on ? "true" : "false";
    if (button.getAttribute("aria-pressed") !== next) {
      button.setAttribute("aria-pressed", next);
    }
  }

  function signedInt(n) {
    var v = Math.round(n);
    if (v > 0) return "+" + v;
    return String(v);
  }

  function signedTenth(n) {
    var v = Math.round(n * 10) / 10;
    if (v === 0) v = 0;
    var text = Math.abs(v).toFixed(1);
    if (v > 0) return "+" + text;
    if (v < 0) return "-" + text;
    return text;
  }

  function noteNameFromHz(hz) {
    var midi = Math.round(69 + 12 * Math.log2(hz / TONIC));
    var name = NOTE_NAMES[((midi % 12) + 12) % 12];
    var octave = Math.floor(midi / 12) - 1;
    return name + octave;
  }

  function staffStep(name) {
    var letters = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
    var match = /^([A-G])(#?)(-?\d+)$/.exec(name);
    var oct = Number(match[3]);
    return (oct - 4) * 7 + letters[match[1]] - 2;
  }

  function renderStaff(name) {
    var step = staffStep(name);
    var sharp = name.indexOf("#") !== -1;
    var bottom = 78;
    var half = 5;
    var y = bottom - step * half;
    var noteX = sharp ? 124 : 112;
    var parts = [];
    var s;
    var ly;
    for (s = 0; s <= 8; s += 2) {
      ly = bottom - s * half;
      parts.push('<line x1="18" y1="' + ly + '" x2="154" y2="' + ly + '" stroke="#2a2118" stroke-width="1.25"/>');
    }
    if (step >= 10) {
      for (s = 10; s <= step; s += 2) {
        ly = bottom - s * half;
        parts.push('<line x1="' + (noteX - 16) + '" y1="' + ly + '" x2="' + (noteX + 16) + '" y2="' + ly + '" stroke="#2a2118" stroke-width="1.25"/>');
      }
    }
    if (sharp) {
      var sx = noteX - 26;
      parts.push('<line x1="' + (sx - 4) + '" y1="' + (y - 11) + '" x2="' + (sx - 4) + '" y2="' + (y + 11) + '" stroke="#2a2118" stroke-width="1.3"/>');
      parts.push('<line x1="' + (sx + 3) + '" y1="' + (y - 11) + '" x2="' + (sx + 3) + '" y2="' + (y + 11) + '" stroke="#2a2118" stroke-width="1.3"/>');
      parts.push('<line x1="' + (sx - 8) + '" y1="' + (y - 3) + '" x2="' + (sx + 7) + '" y2="' + (y - 6) + '" stroke="#2a2118" stroke-width="1.6"/>');
      parts.push('<line x1="' + (sx - 8) + '" y1="' + (y + 5) + '" x2="' + (sx + 7) + '" y2="' + (y + 2) + '" stroke="#2a2118" stroke-width="1.6"/>');
    }
    var stemDown = step >= 4;
    parts.push('<ellipse cx="' + noteX + '" cy="' + y + '" rx="7.4" ry="5.3" fill="#2a2118" transform="rotate(-18 ' + noteX + ' ' + y + ')"/>');
    if (stemDown) {
      parts.push('<line x1="' + (noteX - 6) + '" y1="' + y + '" x2="' + (noteX - 6) + '" y2="' + (y + 28) + '" stroke="#2a2118" stroke-width="1.45"/>');
    } else {
      parts.push('<line x1="' + (noteX + 6) + '" y1="' + y + '" x2="' + (noteX + 6) + '" y2="' + (y - 28) + '" stroke="#2a2118" stroke-width="1.45"/>');
    }
    parts.unshift(clefMarkup());
    staffEl.innerHTML = parts.join("");
    staffEl.setAttribute("aria-label", name + " on the treble staff");
  }

  function clefMarkup() {
    return '<path fill="none" stroke="#2a2118" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M50,98 C36,98 32,86 40,78 C48,70 58,76 54,86 C50,94 40,92 44,84 C50,72 50,60 50,46 C50,28 40,18 48,12 C58,4 72,14 68,30 C64,44 54,46 54,34 C54,24 64,24 66,34"/>'
      + '<circle cx="57" cy="68" r="2.4" fill="#2a2118"/>';
  }

  function currentTargetHz() {
    return TONIC * INTERVALS[intervalIndex].ratio;
  }

  function promptFor(item) {
    var article = item.name === "octave" ? "an" : "a";
    return "Hold " + article + " " + item.name + " above A";
  }

  function selectInterval(index) {
    var count = INTERVALS.length;
    intervalIndex = ((index % count) + count) % count;
    var item = INTERVALS[intervalIndex];
    var hz = TONIC * item.ratio;
    var name = noteNameFromHz(hz);
    setText(promptEl, promptFor(item));
    setText(noteEl, name);
    setText(hzEl, hz.toFixed(1) + " Hz");
    renderStaff(name);
    intervalButtons.forEach(function (btn, i) {
      setPressed(btn, i === intervalIndex);
    });
    if (mode === "demo") retuneDemo();
  }

  function markStorageBlocked() {
    if (storageBlocked) return;
    storageBlocked = true;
    storageNoteEl.hidden = false;
    storageNoteEl.textContent = "Best hold stays on this page only. Storage is blocked.";
  }

  function loadBest() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw === null || raw === "") return 0;
      var n = Number(raw);
      if (!Number.isFinite(n) || n < 0) return 0;
      return n;
    } catch (err) {
      markStorageBlocked();
      return 0;
    }
  }

  function persistBest() {
    if (!bestDirty || storageBlocked) return;
    try {
      localStorage.setItem(STORE_KEY, bestSec.toFixed(2));
      bestDirty = false;
      lastSaveAt = performance.now();
    } catch (err) {
      markStorageBlocked();
      bestDirty = false;
    }
  }

  function showNotice(text) {
    if (!text) {
      noticeEl.hidden = true;
      noticeEl.textContent = "";
      return;
    }
    noticeEl.hidden = false;
    noticeEl.textContent = text;
  }

  function paintTune() {
    var n = Math.round(Number(tuneEl.value));
    var text = signedInt(n) + " cents";
    setText(tuneValEl, text);
    tuneEl.setAttribute("aria-valuenow", String(n));
    tuneEl.setAttribute("aria-valuetext", text);
  }

  function renderDrone() {
    setPressed(playBtn, droneOn);
    droneLamp.classList.toggle("is-on", droneOn);
    setText(droneStateEl, droneOn ? "Drone on" : "Drone off");
  }

  function renderMode() {
    setPressed(listenBtn, mode === "mic");
    setPressed(demoBtn, mode === "demo");
    setText(statusEl, statusWord());
  }

  function statusWord() {
    if (mode === "demo") return "Demo tone";
    if (mode === "mic") return "Listening";
    return "Silent";
  }

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      showNotice("This browser has no Web Audio.");
      return null;
    }
    audioCtx = new AC();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    timeBuf = new Float32Array(analyser.fftSize);
    // A silent link keeps the analyser graph running. Exact 0 can halt it.
    sink = audioCtx.createGain();
    sink.gain.value = 0.00001;
    analyser.connect(sink);
    sink.connect(audioCtx.destination);
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function startDrone() {
    var ctx = ensureAudio();
    if (!ctx) return;
    if (!droneOsc) {
      droneOsc = ctx.createOscillator();
      droneOsc.type = "sine";
      droneOsc.frequency.value = TONIC;
      droneGain = ctx.createGain();
      droneGain.gain.value = 0;
      droneOsc.connect(droneGain);
      droneGain.connect(ctx.destination);
      droneOsc.start();

      underOsc = ctx.createOscillator();
      underOsc.type = "sine";
      underOsc.frequency.value = TONIC / 2;
      underGain = ctx.createGain();
      underGain.gain.value = 0;
      underOsc.connect(underGain);
      underGain.connect(ctx.destination);
      underOsc.start();
    }
    var t = ctx.currentTime;
    droneGain.gain.cancelScheduledValues(t);
    droneGain.gain.setValueAtTime(droneLevel, t);
    droneGain.gain.linearRampToValueAtTime(DRONE_GAIN, t + 0.04);
    underGain.gain.cancelScheduledValues(t);
    underGain.gain.setValueAtTime(droneLevel > 0 ? UNDER_GAIN : 0, t);
    underGain.gain.linearRampToValueAtTime(UNDER_GAIN, t + 0.04);
    droneLevel = DRONE_GAIN;
    droneOn = true;
    renderDrone();
  }

  function stopDrone() {
    if (audioCtx && droneGain) {
      var t = audioCtx.currentTime;
      droneGain.gain.cancelScheduledValues(t);
      droneGain.gain.setValueAtTime(droneLevel, t);
      droneGain.gain.linearRampToValueAtTime(0, t + 0.03);
      underGain.gain.cancelScheduledValues(t);
      underGain.gain.setValueAtTime(droneLevel > 0 ? UNDER_GAIN : 0, t);
      underGain.gain.linearRampToValueAtTime(0, t + 0.03);
    }
    droneLevel = 0;
    droneOn = false;
    renderDrone();
  }

  function releaseMic() {
    if (micNode) {
      try { micNode.disconnect(); } catch (err) { /* already gone */ }
      micNode = null;
    }
    if (micStream) {
      micStream.getTracks().forEach(function (track) { track.stop(); });
      micStream = null;
    }
    if (mode === "mic") mode = "idle";
  }

  function stopDemoOsc() {
    if (demoOsc) {
      try { demoOsc.stop(); } catch (err) { /* already stopped */ }
      try { demoOsc.disconnect(); } catch (err2) { /* already gone */ }
      demoOsc = null;
    }
    if (demoGain) {
      try { demoGain.disconnect(); } catch (err) { /* already gone */ }
      demoGain = null;
    }
    if (demoTap) {
      try { demoTap.disconnect(); } catch (err) { /* already gone */ }
      demoTap = null;
    }
    if (mode === "demo") mode = "idle";
  }

  function demoFrequency() {
    return currentTargetHz() * Math.pow(2, demoCents / 1200);
  }

  function retuneDemo() {
    if (!demoOsc || !audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume();
    // Assign the value directly. Automation events stick and ignore later moves.
    demoOsc.frequency.value = demoFrequency();
  }

  function clearHoldSample() {
    heldHz = 0;
    heldAt = 0;
  }

  function engageDemo(opts) {
    var ctx = ensureAudio();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    opts = opts || {};
    listenSeq += 1;
    releaseMic();
    clearHoldSample();
    if (opts.resetTo18) {
      demoCents = 18;
      tuneEl.value = "18";
      paintTune();
    } else {
      demoCents = Number(tuneEl.value);
    }
    if (opts.micFail) showNotice(MIC_FAIL);
    else if (opts.clearNote) showNotice("");
    if (!demoOsc) {
      demoOsc = ctx.createOscillator();
      demoOsc.type = "sine";
      demoGain = ctx.createGain();
      demoGain.gain.value = 0.35;
      demoOsc.connect(demoGain);
      demoGain.connect(analyser);
      // A quiet speaker tap keeps the audio graph awake when the drone is off.
      demoTap = ctx.createGain();
      demoTap.gain.value = 0.05;
      demoGain.connect(demoTap);
      demoTap.connect(ctx.destination);
      demoOsc.frequency.value = demoFrequency();
      demoOsc.start();
    } else {
      retuneDemo();
    }
    mode = "demo";
    renderMode();
  }

  function onListen() {
    var ctx = ensureAudio();
    if (!ctx) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      engageDemo({ resetTo18: true, micFail: true });
      return;
    }
    // Start the fallback tone in this gesture. The mic replaces it if permission is granted.
    engageDemo({ resetTo18: true });
    var seq = listenSeq;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (seq !== listenSeq) {
        stream.getTracks().forEach(function (track) { track.stop(); });
        return;
      }
      stopDemoOsc();
      releaseMic();
      micStream = stream;
      micNode = ctx.createMediaStreamSource(stream);
      micNode.connect(analyser);
      mode = "mic";
      showNotice("");
      clearHoldSample();
      if (ctx.state === "suspended") ctx.resume();
      renderMode();
    }).catch(function () {
      if (seq !== listenSeq) return;
      showNotice(MIC_FAIL);
      if (mode !== "demo" || !demoOsc) engageDemo({ resetTo18: true, micFail: true });
      else renderMode();
    });
  }

  // The first strong peak is one period. A later peak only repeats that period.
  function detectPitch(buf, sampleRate) {
    var n = buf.length;
    var sumSq = 0;
    var i;
    for (i = 0; i < n; i++) sumSq += buf[i] * buf[i];
    var rms = Math.sqrt(sumSq / n);
    if (rms < 0.01) return null;
    var len = Math.min(n, 1200);
    var minLag = Math.max(2, Math.floor(sampleRate / 1000));
    var maxLag = Math.min(len - 3, Math.floor(sampleRate / 80));
    var corr = new Float64Array(maxLag + 2);
    var lag;
    for (lag = minLag; lag <= maxLag; lag++) {
      var sum = 0;
      var e1 = 0;
      var e2 = 0;
      var m = len - lag;
      for (i = 0; i < m; i++) {
        var a = buf[i];
        var b = buf[i + lag];
        sum += a * b;
        e1 += a * a;
        e2 += b * b;
      }
      var den = Math.sqrt(e1 * e2);
      corr[lag] = den > 1e-8 ? sum / den : 0;
    }
    var global = 0;
    for (lag = minLag; lag <= maxLag; lag++) {
      if (corr[lag] > global) global = corr[lag];
    }
    if (global < 0.72) return null;
    var thresh = Math.max(0.75, global * 0.9);
    var bestLag = -1;
    for (lag = minLag + 1; lag < maxLag; lag++) {
      if (corr[lag] >= thresh && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
        bestLag = lag;
        break;
      }
    }
    if (bestLag < 0) return null;
    var c0 = corr[bestLag - 1];
    var c1 = corr[bestLag];
    var c2 = corr[bestLag + 1];
    var denom = c0 - 2 * c1 + c2;
    var delta = 0;
    if (Math.abs(denom) > 1e-8) delta = 0.5 * (c0 - c2) / denom;
    if (delta > 1) delta = 1;
    if (delta < -1) delta = -1;
    var freq = sampleRate / (bestLag + delta);
    if (!Number.isFinite(freq) || freq < 70 || freq > 1100) return null;
    return freq;
  }

  function readPitch() {
    if ((mode !== "mic" && mode !== "demo") || !analyser || !timeBuf || !audioCtx) {
      heldHz = 0;
      return null;
    }
    analyser.getFloatTimeDomainData(timeBuf);
    var hz = detectPitch(timeBuf, audioCtx.sampleRate);
    var now = performance.now();
    if (hz) {
      heldHz = hz;
      heldAt = now;
    } else if (heldHz && now - heldAt < 140) {
      hz = heldHz;
    } else {
      heldHz = 0;
      return null;
    }
    var target = currentTargetHz();
    var cents = 1200 * Math.log2(hz / target);
    if (!Number.isFinite(cents)) return null;
    return { hz: hz, cents: cents };
  }

  // A gap under 400 ms keeps the hold. A longer gap clears it.
  function updateHold(dt, reading) {
    var cents = reading ? reading.cents : null;
    var inTune = cents !== null && Math.abs(cents) <= 8;
    if (inTune) {
      outsideMs = 0;
      holdSec += dt / 1000;
      if (holdSec > bestSec) {
        bestSec = holdSec;
        bestDirty = true;
        if (performance.now() - lastSaveAt > 200) persistBest();
      }
    } else {
      var next = outsideMs + dt;
      if (outsideMs <= 400 && next > 400) persistBest();
      outsideMs = next > 400 ? 400 : next;
      if (next > 400) holdSec = 0;
    }
  }

  function paint(reading) {
    setText(statusEl, statusWord());
    if (!reading) {
      setText(centsEl, "—");
      setText(heardEl, "Heard —");
      biasEl.className = "bias";
      setText(biasEl, "—");
    } else {
      setText(centsEl, signedTenth(reading.cents) + " cents");
      setText(heardEl, "Heard " + reading.hz.toFixed(1) + " Hz");
      var word = "sharp";
      var klass = "bias is-sharp";
      if (Math.abs(reading.cents) <= 8) {
        word = "in tune";
        klass = "bias is-in";
      } else if (reading.cents < 0) {
        word = "flat";
        klass = "bias is-flat";
      }
      if (biasEl.className !== klass) biasEl.className = klass;
      setText(biasEl, word);
    }
    setText(holdEl, "Hold " + holdSec.toFixed(1) + " s");
    setText(bestEl, "Best " + bestSec.toFixed(1) + " s");
    var hot = !!(reading && Math.abs(reading.cents) <= 8);
    if (holdEl.classList.contains("is-hot") !== hot) holdEl.classList.toggle("is-hot", hot);
  }

  function pushTrace(dt, reading) {
    if (mode === "idle" && trace.length === 0 && !reading) return;
    traceMs += dt;
    if (traceMs < 90) return;
    traceMs = 0;
    trace.push(reading ? reading.cents : null);
    if (trace.length > TRACE_KEEP) trace.shift();
  }

  function centsToAngle(cents) {
    var t = clamp(cents, -50, 50) / 50;
    return -Math.PI / 2 + t * SPREAD;
  }

  function drawTrace(ctx, cy) {
    var traceH = Math.max(34, Math.min(58, cssH * 0.2));
    var left = 28;
    var right = cssW - 28;
    var top = Math.min(cssH - traceH - 2, cy + 16);
    var bottom = top + traceH;
    var mid = (top + bottom) / 2;
    var amp = (bottom - top) * 0.42;

    function yAt(cents) {
      return mid - (clamp(cents, -50, 50) / 50) * amp;
    }

    ctx.strokeStyle = "rgba(42, 33, 24, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, mid);
    ctx.lineTo(right, mid);
    ctx.stroke();

    ctx.strokeStyle = "rgba(231, 162, 58, 0.95)";
    ctx.beginPath();
    ctx.moveTo(left, yAt(8));
    ctx.lineTo(right, yAt(8));
    ctx.moveTo(left, yAt(-8));
    ctx.lineTo(right, yAt(-8));
    ctx.stroke();

    ctx.strokeStyle = "#2a2118";
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    var pen = false;
    var i;
    for (i = 0; i < trace.length; i++) {
      var cents = trace[i];
      if (cents === null || !Number.isFinite(cents)) {
        pen = false;
        continue;
      }
      var slot = TRACE_KEEP - trace.length + i;
      var x = left + (slot / (TRACE_KEEP - 1)) * (right - left);
      var y = yAt(cents);
      if (!pen) {
        ctx.moveTo(x, y);
        pen = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  function draw() {
    if (!arcCtx || cssW < 20 || cssH < 20) return;
    var ctx = arcCtx;
    var traceH = Math.max(34, Math.min(58, cssH * 0.2));
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "#f3e6d0";
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    var cx = cssW * 0.5;
    var side = 32;
    var top = 14;
    var radius = Math.max(48, Math.min(cx - side, cssH - traceH - top - 16));
    var cy = top + radius;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, centsToAngle(-50), centsToAngle(50));
    ctx.strokeStyle = "#2a2118";
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, centsToAngle(-8), centsToAngle(8));
    ctx.strokeStyle = "#e7a23a";
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.font = "12px " + UI_FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2a2118";

    var c;
    for (c = -50; c <= 50; c += 10) {
      var angTick = centsToAngle(c);
      var major = c % 25 === 0;
      var inner = radius - (major ? 14 : 8);
      var outer = radius + 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angTick) * inner, cy + Math.sin(angTick) * inner);
      ctx.lineTo(cx + Math.cos(angTick) * outer, cy + Math.sin(angTick) * outer);
      ctx.strokeStyle = "#2a2118";
      ctx.lineWidth = major ? 2 : 1;
      ctx.stroke();
      if (major) {
        var lr = radius - 26;
        var label = c > 0 ? "+" + c : String(c);
        ctx.fillStyle = "#2a2118";
        ctx.fillText(label, cx + Math.cos(angTick) * lr, cy + Math.sin(angTick) * lr);
      }
    }

    drawTrace(ctx, cy);

    var ang = centsToAngle(shownCents);
    var tipR = Math.max(18, radius - 40);
    var tipX = cx + Math.cos(ang) * tipR;
    var tipY = cy + Math.sin(ang) * tipR;
    var inTune = !!(latest && Math.abs(latest.cents) <= 8);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = "#2a2118";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = inTune ? "#e7a23a" : "#2a2118";
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2a2118";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e7a23a";
    ctx.beginPath();
    ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function resizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = arcWrap.clientWidth;
    var h = arcWrap.clientHeight;
    if (w < 2 || h < 2) return;
    var bw = Math.round(w * dpr);
    var bh = Math.round(h * dpr);
    if (arcCanvas.width !== bw || arcCanvas.height !== bh) {
      arcCanvas.width = bw;
      arcCanvas.height = bh;
    }
    arcCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cssW = w;
    cssH = h;
  }

  function frame(ts) {
    var raw = lastTs ? ts - lastTs : 16;
    // Skip a hidden-tab gap. Do not add it, and do not treat it as in-tune time.
    var dt = raw > 0 && raw <= 1200 ? raw : 0;
    lastTs = ts;
    resizeCanvas();
    latest = readPitch();
    updateHold(dt, latest);
    paint(latest);
    var goal = latest ? clamp(latest.cents, -50, 50) : 0;
    if (reduceMotion) shownCents = goal;
    else {
      var diff = goal - shownCents;
      shownCents = Math.abs(diff) < 0.04 ? goal : shownCents + diff * 0.22;
    }
    pushTrace(dt, latest);
    draw();
    requestAnimationFrame(frame);
  }

  function bindMotion() {
    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    var apply = function () { reduceMotion = mq.matches; };
    apply();
    if (mq.addEventListener) mq.addEventListener("change", apply);
    else if (mq.addListener) mq.addListener(apply);
  }

  function onKey(event) {
    if (event.repeat) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === "Space") {
      event.preventDefault();
      if (droneOn) stopDrone();
      else startDrone();
      return;
    }
    if (event.target === tuneEl) return;
    if (event.code === "ArrowLeft") {
      event.preventDefault();
      selectInterval(intervalIndex - 1);
    } else if (event.code === "ArrowRight") {
      event.preventDefault();
      selectInterval(intervalIndex + 1);
    } else if (event.key >= "1" && event.key <= "7") {
      selectInterval(Number(event.key) - 1);
    }
  }

  function init() {
    bindMotion();
    bestSec = loadBest();
    selectInterval(3);
    renderDrone();
    renderMode();
    paintTune();
    paint(null);

    playBtn.addEventListener("click", startDrone);
    stopBtn.addEventListener("click", stopDrone);
    listenBtn.addEventListener("click", onListen);
    demoBtn.addEventListener("click", function () {
      engageDemo({ clearNote: true });
    });
    tuneEl.addEventListener("input", function () {
      paintTune();
      demoCents = Number(tuneEl.value);
      if (mode === "demo" && demoOsc) retuneDemo();
      else engageDemo({});
    });
    intervalButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectInterval(Number(btn.getAttribute("data-i")));
      });
    });
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("pagehide", persistBest);
    if (window.ResizeObserver) {
      var observer = new ResizeObserver(function () { resizeCanvas(); });
      observer.observe(arcWrap);
    }
    resizeCanvas();
    draw();
    requestAnimationFrame(frame);
  }

  init();
})();

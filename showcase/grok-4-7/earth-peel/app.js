(function () {
  "use strict";

  var DEG = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;
  var KEY = "grok-4-7:earth-peel:view";
  var PROJECTIONS = { globe: 1, mercator: 1, sinusoidal: 1, plate: 1 };

  var canvas = document.getElementById("map");
  var statusEl = document.getElementById("status");
  var noteEl = document.getElementById("note");
  var distortionBtn = document.getElementById("distortion");
  var copyBtn = document.getElementById("copy");
  var ctx = canvas.getContext("2d");

  var state = { proj: "globe", lat: 20, lon: -20, tissot: false };
  var coasts = null;
  var storageBroken = false;
  var dragging = false;
  var lastX = 0;
  var lastY = 0;
  var layout = { w: 1, h: 1, cx: 0, cy: 0, scale: 1, camX: 0, camY: 0 };

  function wrapTo180(deg) {
    if (!isFinite(deg)) return 0;
    var x = deg % 360;
    if (x > 180) x -= 360;
    if (x < -180) x += 360;
    return x;
  }

  function lerpLon(lon1, lon2, t) {
    var d = lon2 - lon1;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return wrapTo180(lon1 + d * t);
  }

  function clampLat(lat) {
    if (!isFinite(lat)) return 20;
    if (lat > 80) return 80;
    if (lat < -80) return -80;
    return lat;
  }

  function mercY(lat) {
    var clamped = Math.max(-78, Math.min(78, lat));
    var phi = clamped * DEG;
    return Math.log(Math.tan(Math.PI / 4 + phi / 2)) * RAD2DEG;
  }

  function invMerc(y) {
    var r = y / RAD2DEG;
    return (2 * Math.atan(Math.exp(r)) - Math.PI / 2) * RAD2DEG;
  }

  function formatLat(lat) {
    var v = Math.round(lat);
    if (v === 0) return "0°";
    return Math.abs(v) + "°" + (v > 0 ? "N" : "S");
  }

  function formatLon(lon) {
    var v = Math.round(wrapTo180(lon));
    if (v === 0 || Math.abs(v) === 180) return (v === 0 ? "0°" : "180°");
    return Math.abs(v) + "°" + (v > 0 ? "E" : "W");
  }

  function showNote(text) {
    if (!text) {
      noteEl.hidden = true;
      noteEl.textContent = "";
      return;
    }
    noteEl.hidden = false;
    noteEl.textContent = text;
  }

  function showStatus(text, isError) {
    if (!text) {
      statusEl.hidden = true;
      statusEl.textContent = "";
      statusEl.classList.remove("error");
      return;
    }
    statusEl.hidden = false;
    statusEl.textContent = text;
    statusEl.classList.toggle("error", !!isError);
  }

  function readHash() {
    var raw = location.hash.replace(/^#/, "");
    if (!raw) return null;
    var q = new URLSearchParams(raw);
    var known = false;
    q.forEach(function (_v, k) {
      if (k === "p" || k === "lat" || k === "lon" || k === "tissot") known = true;
    });
    if (!known) return null;
    var proj = q.get("p");
    if (!PROJECTIONS[proj]) proj = "globe";
    var lat = Number(q.get("lat"));
    var lon = Number(q.get("lon"));
    return {
      proj: proj,
      lat: isFinite(lat) ? lat : 20,
      lon: isFinite(lon) ? lon : -20,
      tissot: q.get("tissot") === "1"
    };
  }

  function readStorage() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !PROJECTIONS[data.p]) return null;
      var lat = Number(data.lat);
      var lon = Number(data.lon);
      return {
        proj: data.p,
        lat: isFinite(lat) ? lat : 20,
        lon: isFinite(lon) ? lon : -20,
        tissot: data.tissot === 1 || data.tissot === true
      };
    } catch (err) {
      storageBroken = true;
      showNote("Storage is not available. This view stays in this tab only.");
      return null;
    }
  }

  function applyView(view) {
    state.proj = PROJECTIONS[view.proj] ? view.proj : "globe";
    state.lat = clampLat(view.lat);
    state.lon = wrapTo180(view.lon);
    state.tissot = !!view.tissot;
  }

  function writeHash() {
    var lat = Math.round(state.lat * 10) / 10;
    var lon = Math.round(state.lon * 10) / 10;
    var hash = "#p=" + state.proj + "&lat=" + lat + "&lon=" + lon + "&tissot=" + (state.tissot ? "1" : "0");
    if (location.hash !== hash) {
      history.replaceState(null, "", hash);
    }
  }

  function saveView() {
    if (storageBroken) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        p: state.proj,
        lat: Math.round(state.lat * 10) / 10,
        lon: Math.round(state.lon * 10) / 10,
        tissot: state.tissot ? 1 : 0
      }));
    } catch (err) {
      storageBroken = true;
      showNote("Storage is not available. This view stays in this tab only.");
    }
  }

  function syncControls() {
    var buttons = document.querySelectorAll("[data-proj]");
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-proj") === state.proj;
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    distortionBtn.setAttribute("aria-pressed", state.tissot ? "true" : "false");
    var names = {
      globe: "Globe",
      mercator: "Mercator",
      sinusoidal: "Sinusoidal",
      plate: "Plate carrée"
    };
    canvas.setAttribute("aria-label", "World map, " + names[state.proj] + " projection");
  }

  function commit(save) {
    state.lat = clampLat(state.lat);
    state.lon = wrapTo180(state.lon);
    syncControls();
    writeHash();
    if (save) saveView();
    draw();
  }

  function densify(ring) {
    var src = ring.slice();
    if (src.length > 1 && src[0][0] === src[src.length - 1][0] && src[0][1] === src[src.length - 1][1]) {
      src.pop();
    }
    var out = [];
    var n = src.length;
    var i, s, steps, A, B, dlon, dlat, dist, t, lon, lat;
    for (i = 0; i < n; i++) {
      A = src[i];
      B = src[(i + 1) % n];
      out.push([A[0], A[1]]);
      dlon = B[0] - A[0];
      if (dlon > 180) dlon -= 360;
      if (dlon < -180) dlon += 360;
      dlat = B[1] - A[1];
      dist = Math.sqrt(dlon * dlon + dlat * dlat);
      steps = Math.ceil(dist / 6);
      for (s = 1; s < steps; s++) {
        t = s / steps;
        lon = wrapTo180(A[0] + dlon * t);
        lat = A[1] + dlat * t;
        out.push([lon, lat]);
      }
    }
    out.push([out[0][0], out[0][1]]);
    return out;
  }

  function classify(pts) {
    var minLat = 90;
    var maxLat = -90;
    var minX = Infinity;
    var maxX = -Infinity;
    var prev = null;
    var i, lon, lat, x;
    for (i = 0; i < pts.length; i++) {
      lon = pts[i][0];
      lat = pts[i][1];
      x = lon;
      if (prev != null) {
        while (x - prev > 180) x -= 360;
        while (x - prev < -180) x += 360;
      }
      prev = x;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
    if (maxX - minX > 300 && maxLat < -50) return "south";
    if (maxX - minX > 300 && minLat > 50) return "north";
    return "land";
  }

  function frontFactor(lon, lat) {
    var phi = lat * DEG;
    var phi1 = state.lat * DEG;
    var delta = (lon - state.lon) * DEG;
    return Math.sin(phi1) * Math.sin(phi) + Math.cos(phi1) * Math.cos(phi) * Math.cos(delta);
  }

  function projectGlobe(lon, lat) {
    var phi = lat * DEG;
    var phi1 = state.lat * DEG;
    var delta = (lon - state.lon) * DEG;
    var cosDelta = Math.cos(delta);
    var cosc = Math.sin(phi1) * Math.sin(phi) + Math.cos(phi1) * Math.cos(phi) * cosDelta;
    if (cosc < -1e-7) return null;
    return {
      x: Math.cos(phi) * Math.sin(delta),
      y: Math.cos(phi1) * Math.sin(phi) - Math.sin(phi1) * Math.cos(phi) * cosDelta
    };
  }

  function limbLL(A, B) {
    var frontA = frontFactor(A[0], A[1]) >= 0;
    var lo = 0;
    var hi = 1;
    var i, t, lon, lat, front;
    for (i = 0; i < 18; i++) {
      t = (lo + hi) / 2;
      lon = lerpLon(A[0], B[0], t);
      lat = A[1] + (B[1] - A[1]) * t;
      front = frontFactor(lon, lat) >= 0;
      if (front === frontA) lo = t;
      else hi = t;
    }
    t = (lo + hi) / 2;
    return [lerpLon(A[0], B[0], t), A[1] + (B[1] - A[1]) * t];
  }

  function snapRim(p) {
    var r = Math.sqrt(p.x * p.x + p.y * p.y) || 1;
    return { x: p.x / r, y: p.y / r, limb: true };
  }

  function signedArea(pts) {
    var a = 0;
    var i, p, q;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      q = pts[(i + 1) % pts.length];
      a += p.x * q.y - q.x * p.y;
    }
    return a / 2;
  }

  function globeChains(ring) {
    var m = ring.length - 1;
    var chains = [];
    var cur = [];
    var i, A, B, fA, fB, midLon, midLat, h, hp, p;

    function pushLL(lon, lat, limb) {
      p = projectGlobe(lon, lat);
      if (!p) return;
      if (limb) p = snapRim(p);
      if (cur.length) {
        var prev = cur[cur.length - 1];
        if (Math.abs(prev.x - p.x) < 1e-8 && Math.abs(prev.y - p.y) < 1e-8) return;
      }
      cur.push(p);
    }

    for (i = 0; i < m; i++) {
      A = ring[i];
      B = ring[(i + 1) % m];
      fA = frontFactor(A[0], A[1]) >= 0;
      fB = frontFactor(B[0], B[1]) >= 0;
      if (fA && fB) {
        midLon = lerpLon(A[0], B[0], 0.5);
        midLat = (A[1] + B[1]) / 2;
        if (frontFactor(midLon, midLat) < 0) {
          h = limbLL(A, [midLon, midLat]);
          pushLL(A[0], A[1], false);
          pushLL(h[0], h[1], true);
          if (cur.length > 1) chains.push(cur);
          cur = [];
          h = limbLL(B, [midLon, midLat]);
          pushLL(h[0], h[1], true);
          pushLL(B[0], B[1], false);
        } else {
          pushLL(A[0], A[1], false);
          pushLL(B[0], B[1], false);
        }
      } else if (fA && !fB) {
        h = limbLL(A, B);
        pushLL(A[0], A[1], false);
        pushLL(h[0], h[1], true);
        if (cur.length > 1) chains.push(cur);
        cur = [];
      } else if (!fA && fB) {
        if (cur.length > 1) chains.push(cur);
        cur = [];
        h = limbLL(A, B);
        pushLL(h[0], h[1], true);
        pushLL(B[0], B[1], false);
      }
    }
    if (cur.length > 1) chains.push(cur);

    if (chains.length >= 2 && frontFactor(ring[0][0], ring[0][1]) >= 0) {
      var first = chains[0];
      var last = chains[chains.length - 1];
      var a0 = first[0];
      var b0 = last[last.length - 1];
      if (Math.abs(a0.x - b0.x) < 1e-5 && Math.abs(a0.y - b0.y) < 1e-5) {
        var merged = last.concat(first.slice(1));
        chains.pop();
        chains.shift();
        chains.unshift(merged);
      }
    }
    return chains;
  }

  function arcForChain(chain) {
    var stroke = chain.map(function (p) { return { x: p.x, y: p.y }; });
    var end = chain[chain.length - 1];
    var start = chain[0];
    var needArc = !!(start.limb && end.limb);
    var closedGeom = Math.abs(start.x - end.x) < 1e-5 && Math.abs(start.y - end.y) < 1e-5;
    if (!needArc || closedGeom) {
      return { stroke: stroke, fill: chain.length > 2 ? stroke : null };
    }
    var a0 = Math.atan2(end.y, end.x);
    var a1 = Math.atan2(start.y, start.x);
    var ccw = (a1 - a0 + Math.PI * 2) % (Math.PI * 2);
    if (ccw < 1e-4) ccw = Math.PI * 2;
    var cw = ccw - Math.PI * 2;

    function withSweep(sweep) {
      var pts = stroke.slice();
      var steps = Math.max(2, Math.ceil(Math.abs(sweep) / (7 * DEG)));
      var s, a;
      for (s = 1; s <= steps; s++) {
        a = a0 + sweep * (s / steps);
        pts.push({ x: Math.cos(a), y: Math.sin(a) });
      }
      return pts;
    }

    var polyCw = withSweep(cw);
    var polyCcw = withSweep(ccw);
    var areaCw = signedArea(polyCw);
    var areaCcw = signedArea(polyCcw);
    var fill = pickFrontFill(polyCw, areaCw, polyCcw, areaCcw);
    return { stroke: stroke, fill: fill };
  }

  // Land stays on the clockwise side of the coast. Reject a closure that
  // swallows the disk: that is the outside of a limb graze, not a continent.
  function pickFrontFill(polyCw, areaCw, polyCcw, areaCcw) {
    var negCw = areaCw < -1e-4;
    var negCcw = areaCcw < -1e-4;
    if (negCw && !negCcw) return Math.abs(areaCw) > 2.7 ? polyCcw : polyCw;
    if (negCcw && !negCw) return Math.abs(areaCcw) > 2.7 ? polyCw : polyCcw;
    return Math.abs(areaCw) <= Math.abs(areaCcw) ? polyCw : polyCcw;
  }

  function xyFrom(pt) {
    if (state.proj === "sinusoidal") {
      return { x: pt.wlon * Math.cos(pt.lat * DEG), y: pt.lat };
    }
    if (state.proj === "mercator") {
      return { x: pt.wlon, y: mercY(pt.lat) };
    }
    return { x: pt.wlon, y: pt.lat };
  }

  function cutAtEdge(aw, lat1, bw, lat2) {
    var short = bw - aw;
    if (short > 180) short -= 360;
    if (short < -180) short += 360;
    var edge, t;
    if (short >= 0) {
      edge = 180;
      t = (180 - aw) / (short || 1e-9);
    } else {
      edge = -180;
      t = (-180 - aw) / short;
    }
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return { edge: edge, lat: lat1 + (lat2 - lat1) * t };
  }

  function buildFlatChains(ring, limit) {
    var m = ring.length - 1;
    var chains = [];
    var cur = [];
    var i, A, B, aIn, bIn, bound, t, lon, P, Q, aw, bw, hit;

    function push(pt) {
      if (cur.length) {
        var prev = cur[cur.length - 1];
        if (Math.abs(prev.wlon - pt.wlon) < 1e-8 && Math.abs(prev.lat - pt.lat) < 1e-8) return;
      }
      cur.push(pt);
    }

    function endChain() {
      if (cur.length > 1) chains.push(cur);
      cur = [];
    }

    for (i = 0; i < m; i++) {
      A = ring[i];
      B = ring[(i + 1) % m];
      aIn = Math.abs(A[1]) <= limit + 1e-8;
      bIn = Math.abs(B[1]) <= limit + 1e-8;
      if (!aIn && !bIn) {
        endChain();
        continue;
      }
      if (aIn && bIn) {
        P = A;
        Q = B;
      } else if (aIn && !bIn) {
        bound = B[1] > 0 ? limit : -limit;
        t = (bound - A[1]) / (B[1] - A[1]);
        lon = lerpLon(A[0], B[0], t);
        P = A;
        Q = [lon, bound];
      } else {
        bound = A[1] > 0 ? limit : -limit;
        t = (bound - A[1]) / (B[1] - A[1]);
        lon = lerpLon(A[0], B[0], t);
        endChain();
        P = [lon, bound];
        Q = B;
      }

      aw = wrapTo180(P[0] - state.lon);
      bw = wrapTo180(Q[0] - state.lon);
      var pClip = Math.abs(Math.abs(P[1]) - limit) < 1e-4 ? (P[1] < 0 ? -1 : 1) : 0;
      var qClip = Math.abs(Math.abs(Q[1]) - limit) < 1e-4 ? (Q[1] < 0 ? -1 : 1) : 0;
      if (limit >= 89) {
        pClip = 0;
        qClip = 0;
      }

      if (Math.abs(bw - aw) > 90) {
        hit = cutAtEdge(aw, P[1], bw, Q[1]);
        push({ wlon: aw, lat: P[1], edge: Math.abs(aw) > 179.9 ? (aw < 0 ? -1 : 1) : 0, clip: pClip });
        push({ wlon: hit.edge, lat: hit.lat, edge: hit.edge < 0 ? -1 : 1, clip: 0 });
        endChain();
        push({ wlon: -hit.edge, lat: hit.lat, edge: hit.edge < 0 ? 1 : -1, clip: 0 });
        push({ wlon: bw, lat: Q[1], edge: Math.abs(bw) > 179.9 ? (bw < 0 ? -1 : 1) : 0, clip: qClip });
      } else {
        push({ wlon: aw, lat: P[1], edge: Math.abs(aw) > 179.9 ? (aw < 0 ? -1 : 1) : 0, clip: pClip });
        push({ wlon: bw, lat: Q[1], edge: Math.abs(bw) > 179.9 ? (bw < 0 ? -1 : 1) : 0, clip: qClip });
      }
    }
    endChain();

    if (chains.length >= 2) {
      var first = chains[0];
      var last = chains[chains.length - 1];
      var a0 = first[0];
      var b0 = last[last.length - 1];
      if (!a0.edge && !a0.clip && Math.abs(a0.wlon - b0.wlon) < 1e-4 && Math.abs(a0.lat - b0.lat) < 1e-4) {
        var merged = last.concat(first.slice(1));
        chains.pop();
        chains.shift();
        chains.unshift(merged);
      }
    }
    return chains;
  }

  function samplesBetween(w0, lat0, w1, lat1) {
    var pts = [];
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(lat1 - lat0) / 4, Math.abs(w1 - w0) / 8)));
    var i, w, lat;
    for (i = 1; i <= n; i++) {
      w = w0 + (w1 - w0) * (i / n);
      lat = lat0 + (lat1 - lat0) * (i / n);
      pts.push(xyFrom({ wlon: w, lat: lat }));
    }
    return pts;
  }

  function flatPieces(ring, kind) {
    var limit = state.proj === "mercator" ? 78 : 90;
    var chains = buildFlatChains(ring, limit);
    var fills = [];
    var strokes = [];
    var i, chain, a, b, xy, closed, sameEdge, opposite, extra, pole;
    for (i = 0; i < chains.length; i++) {
      chain = chains[i];
      if (chain.length < 2) continue;
      a = chain[0];
      b = chain[chain.length - 1];
      xy = chain.map(xyFrom);
      strokes.push(xy);
      closed = Math.abs(a.wlon - b.wlon) < 1e-3 && Math.abs(a.lat - b.lat) < 1e-3;
      sameEdge = a.edge && a.edge === b.edge;
      opposite = a.edge && b.edge && a.edge !== b.edge;
      if (closed) {
        fills.push(xy);
        continue;
      }
      if (opposite && (kind === "south" || kind === "north")) {
        pole = state.proj === "mercator" ? (kind === "south" ? -78 : 78) : (kind === "south" ? -90 : 90);
        extra = [];
        extra = extra.concat(samplesBetween(b.edge * 180, b.lat, b.edge * 180, pole));
        extra = extra.concat(samplesBetween(b.edge * 180, pole, a.edge * 180, pole));
        extra = extra.concat(samplesBetween(a.edge * 180, pole, a.edge * 180, a.lat));
        fills.push(xy.concat(extra));
        continue;
      }
      if (sameEdge) {
        extra = samplesBetween(b.wlon, b.lat, a.wlon, a.lat);
        fills.push(xy.concat(extra));
        continue;
      }
      if (a.clip && a.clip === b.clip) {
        fills.push(xy);
        continue;
      }
    }
    return { fills: fills, strokes: strokes };
  }

  function projectAny(lon, lat) {
    if (state.proj === "globe") return projectGlobe(lon, lat);
    if (state.proj === "mercator" && Math.abs(lat) > 78) return null;
    return xyFrom({ wlon: wrapTo180(lon - state.lon), lat: lat });
  }

  function toScreen(p) {
    return {
      sx: layout.cx + (p.x - layout.camX) * layout.scale,
      sy: layout.cy - (p.y - layout.camY) * layout.scale
    };
  }

  function addPath(pts, close) {
    if (!pts || pts.length < 2) return;
    var s = toScreen(pts[0]);
    var i;
    ctx.moveTo(s.sx, s.sy);
    for (i = 1; i < pts.length; i++) {
      s = toScreen(pts[i]);
      ctx.lineTo(s.sx, s.sy);
    }
    if (close) ctx.closePath();
  }

  function drawOcean() {
    ctx.fillStyle = "#d5e2ea";
    ctx.beginPath();
    if (state.proj === "globe") {
      ctx.arc(layout.cx, layout.cy, layout.scale, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (state.proj === "sinusoidal") {
      var lat, s, first;
      first = true;
      for (lat = -90; lat <= 90; lat += 2) {
        s = toScreen({ x: 180 * Math.cos(lat * DEG), y: lat });
        if (first) {
          ctx.moveTo(s.sx, s.sy);
          first = false;
        } else ctx.lineTo(s.sx, s.sy);
      }
      for (lat = 90; lat >= -90; lat -= 2) {
        s = toScreen({ x: -180 * Math.cos(lat * DEG), y: lat });
        ctx.lineTo(s.sx, s.sy);
      }
      ctx.closePath();
      ctx.fill();
      return;
    }
    var yMax = state.proj === "mercator" ? mercY(78) : 90;
    var corners = [
      toScreen({ x: -180, y: -yMax }),
      toScreen({ x: 180, y: -yMax }),
      toScreen({ x: 180, y: yMax }),
      toScreen({ x: -180, y: yMax })
    ];
    ctx.moveTo(corners[0].sx, corners[0].sy);
    ctx.lineTo(corners[1].sx, corners[1].sy);
    ctx.lineTo(corners[2].sx, corners[2].sy);
    ctx.lineTo(corners[3].sx, corners[3].sy);
    ctx.closePath();
    ctx.fill();
  }

  function strokeBoundary() {
    ctx.strokeStyle = "#8c5a3c";
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    if (state.proj === "globe") {
      ctx.arc(layout.cx, layout.cy, layout.scale, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    if (state.proj === "sinusoidal") {
      var lat, s, first = true;
      for (lat = -90; lat <= 90; lat += 2) {
        s = toScreen({ x: 180 * Math.cos(lat * DEG), y: lat });
        if (first) {
          ctx.moveTo(s.sx, s.sy);
          first = false;
        } else ctx.lineTo(s.sx, s.sy);
      }
      for (lat = 90; lat >= -90; lat -= 2) {
        s = toScreen({ x: -180 * Math.cos(lat * DEG), y: lat });
        ctx.lineTo(s.sx, s.sy);
      }
      ctx.closePath();
      ctx.stroke();
      return;
    }
    var yMax = state.proj === "mercator" ? mercY(78) : 90;
    var pts = [[-180, -yMax], [180, -yMax], [180, yMax], [-180, yMax]];
    var i, p;
    for (i = 0; i < pts.length; i++) {
      p = toScreen({ x: pts[i][0], y: pts[i][1] });
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawGraticule() {
    ctx.strokeStyle = "#8c5a3c";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    var lon, lat, p, s, pen, w, geo;
    for (lon = -180; lon < 180; lon += 30) {
      pen = false;
      for (lat = -90; lat <= 90; lat += 2) {
        p = projectAny(lon, lat);
        if (!p) {
          pen = false;
          continue;
        }
        s = toScreen(p);
        if (!pen) ctx.moveTo(s.sx, s.sy);
        else ctx.lineTo(s.sx, s.sy);
        pen = true;
      }
    }
    for (lat = -90; lat <= 90; lat += 30) {
      if (state.proj === "mercator" && Math.abs(lat) > 78) continue;
      pen = false;
      for (w = -180; w <= 180; w += 2) {
        geo = state.lon + w;
        p = projectAny(geo, lat);
        if (!p) {
          pen = false;
          continue;
        }
        s = toScreen(p);
        if (!pen) ctx.moveTo(s.sx, s.sy);
        else ctx.lineTo(s.sx, s.sy);
        pen = true;
      }
    }
    ctx.stroke();
  }

  function drawLabels() {
    ctx.font = '12px "Palatino Linotype", Palatino, Georgia, serif';
    ctx.fillStyle = "#24170f";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var lat, lon, p, s, label;
    for (lat = -60; lat <= 60; lat += 30) {
      if (lat === 0) continue;
      p = projectAny(state.lon + 8, lat);
      if (!p) continue;
      s = toScreen(p);
      if (s.sx < 6 || s.sx > layout.w - 36 || s.sy < 10 || s.sy > layout.h - 10) continue;
      ctx.fillText(formatLat(lat), s.sx, s.sy);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (lon = -150; lon <= 150; lon += 30) {
      p = projectAny(lon, 0);
      if (!p) continue;
      s = toScreen(p);
      if (s.sx < 18 || s.sx > layout.w - 18 || s.sy < 4 || s.sy > layout.h - 18) continue;
      label = formatLon(lon);
      ctx.fillText(label, s.sx, s.sy + 3);
    }
  }

  function drawCross(p) {
    var s = toScreen(p);
    ctx.beginPath();
    ctx.moveTo(s.sx - 4, s.sy);
    ctx.lineTo(s.sx + 4, s.sy);
    ctx.moveTo(s.sx, s.sy - 4);
    ctx.lineTo(s.sx, s.sy + 4);
    ctx.stroke();
  }

  function drawTissot() {
    if (!state.tissot) return;
    ctx.strokeStyle = "#24170f";
    ctx.lineWidth = 1.05;
    var lat, lon, cosP, dPhi, dLam, c, e, n, du, dv, limit, ux, uy, vx, vy, steps, k, t, x, y, s;
    dPhi = 2;
    for (lat = -60; lat <= 60; lat += 30) {
      for (lon = -180; lon < 180; lon += 30) {
        cosP = Math.cos(lat * DEG);
        dLam = Math.abs(cosP) > 0.2 ? 2 / cosP : 10;
        c = projectAny(lon, lat);
        e = projectAny(wrapTo180(lon + dLam), lat);
        n = projectAny(lon, lat + dPhi);
        if (!c || !e || !n) {
          if (c && state.proj !== "globe") drawCross(c);
          continue;
        }
        du = Math.hypot(e.x - c.x, e.y - c.y);
        dv = Math.hypot(n.x - c.x, n.y - c.y);
        limit = state.proj === "globe" ? 0.5 : 42;
        if (!isFinite(du) || !isFinite(dv) || du > limit || dv > limit || du < 1e-6 || dv < 1e-6) {
          drawCross(c);
          continue;
        }
        ux = e.x - c.x;
        uy = e.y - c.y;
        vx = n.x - c.x;
        vy = n.y - c.y;
        ctx.beginPath();
        steps = 28;
        for (k = 0; k <= steps; k++) {
          t = (k / steps) * Math.PI * 2;
          x = c.x + ux * Math.cos(t) + vx * Math.sin(t);
          y = c.y + uy * Math.cos(t) + vy * Math.sin(t);
          s = toScreen({ x: x, y: y });
          if (k === 0) ctx.moveTo(s.sx, s.sy);
          else ctx.lineTo(s.sx, s.sy);
        }
        ctx.stroke();
      }
    }
  }

  function computeLayout() {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var w = Math.max(1, rect.width);
    var h = Math.max(1, rect.height);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout.w = w;
    layout.h = h;
    layout.cx = w / 2;
    layout.cy = h / 2;
    layout.camX = 0;
    if (state.proj === "globe") {
      layout.scale = Math.min(w, h) * 0.46;
      layout.camY = 0;
      return;
    }
    var worldW = 360;
    var worldH = state.proj === "mercator" ? mercY(78) * 2 : 180;
    layout.scale = Math.min(w / worldW, h / worldH) * 0.86;
    if (state.proj === "mercator") layout.camY = mercY(Math.max(-78, Math.min(78, state.lat)));
    else layout.camY = state.lat;
  }

  function draw() {
    if (!coasts) return;
    computeLayout();
    ctx.clearRect(0, 0, layout.w, layout.h);
    ctx.fillStyle = "#f3efe4";
    ctx.fillRect(0, 0, layout.w, layout.h);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    drawOcean();

    var clipped = state.proj === "globe";
    if (clipped) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(layout.cx, layout.cy, layout.scale + 0.75, 0, Math.PI * 2);
      ctx.clip();
    }

    var fills = [];
    var strokes = [];
    var r, piece, chains, c, part;
    for (r = 0; r < coasts.length; r++) {
      if (state.proj === "globe") {
        chains = globeChains(coasts[r].pts);
        for (c = 0; c < chains.length; c++) {
          part = arcForChain(chains[c]);
          if (part.fill) fills.push(part.fill);
          if (part.stroke) strokes.push(part.stroke);
        }
      } else {
        piece = flatPieces(coasts[r].pts, coasts[r].kind);
        fills = fills.concat(piece.fills);
        strokes = strokes.concat(piece.strokes);
      }
    }

    ctx.fillStyle = "#cbb98a";
    ctx.beginPath();
    for (r = 0; r < fills.length; r++) addPath(fills[r], true);
    ctx.fill();

    drawGraticule();

    ctx.strokeStyle = "#8c5a3c";
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    for (r = 0; r < strokes.length; r++) addPath(strokes[r], false);
    ctx.stroke();

    drawTissot();

    if (clipped) ctx.restore();
    strokeBoundary();
    drawLabels();
  }

  function nudgeDrag(dx, dy) {
    if (state.proj === "globe") {
      var radius = layout.scale || 1;
      state.lon -= (dx / radius) * RAD2DEG;
      state.lat += (dy / radius) * RAD2DEG;
      return;
    }
    var scale = layout.scale || 1;
    state.lon -= dx / scale;
    if (state.proj === "mercator") {
      var y0 = mercY(state.lat);
      state.lat = invMerc(y0 + dy / scale);
    } else {
      state.lat += dy / scale;
    }
  }

  function onKey(event) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    var tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    var used = true;
    if (event.key === "ArrowLeft") state.lon -= 10;
    else if (event.key === "ArrowRight") state.lon += 10;
    else if (event.key === "ArrowUp") state.lat += 10;
    else if (event.key === "ArrowDown") state.lat -= 10;
    else used = false;
    if (!used) return;
    event.preventDefault();
    commit(true);
  }

  function bind() {
    var buttons = document.querySelectorAll("[data-proj]");
    var i;
    for (i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (event) {
        state.proj = event.currentTarget.getAttribute("data-proj");
        commit(true);
      });
    }
    distortionBtn.addEventListener("click", function () {
      state.tissot = !state.tissot;
      commit(true);
    });
    copyBtn.addEventListener("click", function () {
      writeHash();
      var url = location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          showNote("Link copied.");
        }).catch(function () {
          fallbackCopy(url);
        });
      } else {
        fallbackCopy(url);
      }
    });
    canvas.addEventListener("pointerdown", function (event) {
      if (!coasts) return;
      dragging = true;
      canvas.classList.add("dragging");
      lastX = event.clientX;
      lastY = event.clientY;
      try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    });
    canvas.addEventListener("pointermove", function (event) {
      if (!dragging) return;
      var dx = event.clientX - lastX;
      var dy = event.clientY - lastY;
      if (dx === 0 && dy === 0) return;
      lastX = event.clientX;
      lastY = event.clientY;
      nudgeDrag(dx, dy);
      state.lat = clampLat(state.lat);
      state.lon = wrapTo180(state.lon);
      writeHash();
      draw();
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      canvas.classList.remove("dragging");
      saveView();
    }
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", function () {
      if (coasts) draw();
    });
    window.addEventListener("hashchange", function () {
      var next = readHash();
      if (!next) return;
      applyView(next);
      syncControls();
      if (coasts) draw();
    });
  }

  function fallbackCopy(url) {
    var input = document.createElement("textarea");
    input.value = url;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.left = "-1000px";
    document.body.appendChild(input);
    input.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    input.remove();
    showNote(ok ? "Link copied." : "Copy failed. Copy the address in the bar.");
  }

  function boot() {
    var fromHash = readHash();
    if (fromHash) applyView(fromHash);
    else {
      var stored = readStorage();
      if (stored) applyView(stored);
    }
    syncControls();
    writeHash();
    bind();
    fetch("./land.json").then(function (res) {
      if (!res.ok) throw new Error("Coastline file failed to load (" + res.status + ").");
      return res.json();
    }).then(function (data) {
      if (!Array.isArray(data) || !data.length) {
        throw new Error("Coastline file has an unexpected shape.");
      }
      coasts = data.map(function (ring) {
        var pts = densify(ring);
        return { pts: pts, kind: classify(pts) };
      });
      showStatus("", false);
      draw();
    }).catch(function (err) {
      coasts = null;
      showStatus(err && err.message ? err.message : "Coastline file failed to load.", true);
    });
  }

  boot();
})();

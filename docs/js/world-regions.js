// The Region tab: a continent with its countries, marked with the same statuses
// as the World map. Marks are shared with the World map (saved under "world-map-statuses").
(function () {
  "use strict";
  var KEY = "world-map-statuses", PICK_KEY = "my-maps-world-region";
  var STATUSES = ["visited", "planning", "lived", "living"];
  var LABEL = { visited: "Visited", planning: "Planning", lived: "Lived", living: "Living" };
  // Europe includes Russia, so it is fitted to a box and all of Siberia does not shrink the map.
  var BOX = { "150": [[-25, 34], [45, 71]], "151": [[12, 41], [60, 70]] };
  // Pacific island regions straddle the 180° line and are framed by their island groups (see open).
  var PACIFIC = { "054": 1, "057": 1, "061": 1 };
  var $ = function (id) { return document.getElementById(id); };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  var fmtNum = function (n) { try { return new Intl.NumberFormat().format(n); } catch (e) { return String(n); } };
  var collator = (window.Intl && Intl.Collator) ? new Intl.Collator(undefined, { sensitivity: "base" }) : null;
  var byName = function (a, b) { return collator ? collator.compare(a, b) : a.localeCompare(b); };
  function dot(s) { var i = document.createElement("i"); i.className = "dot dot-" + s; return i; }

  // ---- Saved marks (shared with the World map) ----
  function load() {
    var v;
    try { v = JSON.parse(get(KEY)); } catch (e) { return null; }
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    Object.keys(v).forEach(function (k) { if (STATUSES.indexOf(v[k]) === -1 || k.indexOf("__") === 0) delete v[k]; });
    return v;
  }
  var data = load() || {}, warned = false;
  window.MyMapsUnsaved = window.MyMapsUnsaved || {};
  function change(fn) {
    // While saving fails, the marks on screen are newer than the stored ones, so they are not reread.
    data = (window.MyMapsUnsaved[KEY] ? null : load()) || data; fn();
    window.MyMapsUnsaved[KEY] = !set(KEY, JSON.stringify(data));
    if (window.MyMapsUnsaved[KEY] && !warned) {
      warned = true;
      if (window.MyMapsToast) window.MyMapsToast("This change couldn't be saved. Your browser's storage may be full or turned off, so the map will reset when you close it.", null, 8000);
    }
    render();
    document.dispatchEvent(new CustomEvent("mymaps:worldchange", { detail: JSON.stringify(data) }));
  }
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) { data = load() || data; render(); } });
  document.addEventListener("mymaps:worldedit", function (e) { try { data = JSON.parse(e.detail); } catch (x) { data = load() || data; } render(); });

  // ---- Data ----
  var groups = null, places = null, features = null, byKey = Object.create(null), current = null, selectedId = null;
  var started = false;
  window.MyMapsTabHooks = window.MyMapsTabHooks || {};
  window.MyMapsTabHooks.region = function () {
    // Marks are kept in step by the storage and World-tab events, so storage is not reread here
    // (it may hold older marks when saving has failed).
    if (!started) { started = true; start(); } else render();
  };
  function rewind(f) {
    var g = f.geometry; if (!g) return f;
    var fix = function (p) { return d3.geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? p.map(function (r) { return r.slice().reverse(); }) : p; };
    if (g.type === "Polygon") g.coordinates = fix(g.coordinates); else if (g.type === "MultiPolygon") g.coordinates = g.coordinates.map(fix);
    return f;
  }
  var contOf = Object.create(null), hoverCont = null;
  function start() {
    Promise.all(["data/world-regions.json", "data/world.json", "data/places.json"].map(function (u) { return fetch(u).then(function (r) { return r.json(); }); }))
      .then(function (res) {
        groups = res[0]; places = res[2];
        groups.forEach(function (r) { if (r.g === "Continents") r.k.forEach(function (k) { if (!contOf[k]) contOf[k] = r; }); });
        features = topojson.feature(res[1], res[1].objects.places).features;
        features.forEach(function (f) { rewind(f); byKey[f.id] = f; });
        draw();
        // A link from elsewhere (or the last visit) can name a continent; otherwise start with the whole world.
        var saved = get(PICK_KEY), first = groups.filter(function (r) { return r.id === saved; })[0];
        if (first) open(first, false); else overview(false);
      })
      .catch(function () { $("wr-loading").textContent = "Couldn't load this map. Check your connection and try again."; });
  }

  // ---- Map: the whole world, zoomed to a continent when one is chosen ----
  var W = 960, H = 505, EW = 960, EH = 600;
  var svg = d3.select("#wr-map"), wrap = $("wr-wrap"), g = svg.append("g"), pathsSel = null, inRegion = null;
  var lakes = window.MyMapsLakes.layer(svg);
  var tip = document.createElement("div"); tip.className = "map-tip"; tip.hidden = true; document.body.appendChild(tip);
  svg.attr("viewBox", "0 0 " + W + " " + H).attr("preserveAspectRatio", "xMidYMid meet");
  var wproj = d3.geoNaturalEarth1(), wpath = d3.geoPath(wproj), small = [];
  function markerR(k) { var w = svg.node().getBoundingClientRect().width || W; return 3 * (W / w) / k; }
  var zoom = d3.zoom().scaleExtent([1, 24]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
    .filter(function (e) {
      if (e.type === "touchstart" && e.touches.length < 2 && d3.zoomTransform(svg.node()).k <= 1) return false;
      return (!e.ctrlKey || e.type === "wheel") && !e.button;
    })
    .on("zoom", function (e) {
      g.attr("transform", e.transform); lakes.node.attr("transform", e.transform);
      wrap.classList.toggle("zoomed", e.transform.k > 1);
      g.selectAll("circle").attr("r", markerR(e.transform.k));
    });
  svg.call(zoom).on("dblclick.zoom", null);
  $("wr-zoom-in").addEventListener("click", function () { svg.transition().call(zoom.scaleBy, 1.6); });
  $("wr-zoom-out").addEventListener("click", function () { svg.transition().call(zoom.scaleBy, 1 / 1.6); });
  // ⟲ goes back to the whole world.
  $("wr-zoom-reset").addEventListener("click", function () { overview(true); });
  // A tap on the sea (not on any country) also goes back to the whole world. Dragging the map does not count as a tap.
  svg.on("click.overview", function (e) { if (e.target === svg.node()) overview(true); });

  function draw() {
    wproj.fitExtent([[6, 6], [W - 6, H - 6]], { type: "FeatureCollection", features: features });
    lakes.draw(wpath);
    g.selectAll("path").data(features).join("path").attr("d", wpath).attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", function (d) { return places[d.id] ? places[d.id].n : d.id; });
    small = features.filter(function (d) { return wpath.area(d) < 8; }).map(function (d) {
      var bb = wpath.bounds(d), c = bb[1][0] - bb[0][0] > W / 2 ? wproj(d3.geoCentroid(d)) : wpath.centroid(d);
      return { d: d, c: c };
    }).filter(function (m) { return m.c && isFinite(m.c[0]) && isFinite(m.c[1]); });
    g.selectAll("circle").data(small.map(function (m) { return m.d; })).join("circle").attr("aria-hidden", "true").attr("r", markerR(1))
      .attr("cx", function (d, i) { return small[i].c[0]; }).attr("cy", function (d, i) { return small[i].c[1]; });
    pathsSel = g.selectAll("path, circle")
      .on("click", function (e, d) { tap(d.id); })
      .on("keydown", function (e, d) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(d.id); } })
      .on("mousemove", function (e, d) {
        var c = contOf[d.id], zoomedIn = current && inRegion[d.id];
        if (!zoomedIn && c !== hoverCont) { hoverCont = c; render(); }
        tip.textContent = zoomedIn ? name(d.id) + (data[d.id] ? " · " + LABEL[data[d.id]] : "") + (places[d.id] && places[d.id].note ? " · " + places[d.id].note : "")
          : (c ? c.n + " · tap to zoom in" : name(d.id));
        tip.hidden = false; placeTip(e);
      })
      .on("mouseleave", function () { tip.hidden = true; if (hoverCont) { hoverCont = null; render(); } });
    $("wr-loading").hidden = true;
  }
  // A tap on the whole-world view, or on another continent, zooms to that continent.
  // A tap on a country in the continent in view opens its chooser.
  function tap(id) {
    var c = contOf[id];
    if (current && inRegion[id]) choose(id);
    else if (c) open(c, true);
  }
  // Fit the view to the region's main area: its large parts, plus small ones near the largest.
  function fitShape(list) {
    var parts = [];
    list.forEach(function (f) {
      var gm = f.geometry; if (!gm) return;
      (gm.type === "Polygon" ? [gm.coordinates] : gm.coordinates).forEach(function (c) {
        var poly = { type: "Polygon", coordinates: c }; parts.push({ poly: poly, area: d3.geoArea(poly), c: d3.geoCentroid(poly) });
      });
    });
    var total = parts.reduce(function (t, p) { return t + p.area; }, 0);
    var big = parts.reduce(function (a, b) { return b.area > a.area ? b : a; }, parts[0]);
    var keep = parts.filter(function (p) { return p.area > total * 0.01 || d3.geoDistance(p.c, big.c) < 0.6; });
    var fc = { type: "FeatureCollection", features: keep.map(function (p) { return { type: "Feature", geometry: p.poly }; }) };
    return { fc: fc, center: d3.geoCentroid(fc) };
  }
  function fitOf(r, list) {
    if (BOX[r.id]) {
      var b = BOX[r.id];
      return { fc: { type: "MultiPoint", coordinates: [b[0], [b[1][0], b[0][1]], b[1], [b[0][0], b[1][1]], [(b[0][0] + b[1][0]) / 2, b[1][1]], [(b[0][0] + b[1][0]) / 2, b[0][1]]] },
        center: [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2] };
    }
    return fitShape(list);
  }
  function overview(animate) {
    current = null; set(PICK_KEY, ""); showCurrent(); closeChooser(true); view = null;
    svg.attr("aria-label", "World map. Tap a continent to zoom in.");
    (animate ? svg.transition().duration(750) : svg).call(zoom.transform, d3.zoomIdentity);
    render();
  }
  function open(r, animate) {
    current = r; set(PICK_KEY, r.id); showCurrent(); closeChooser(true); hoverCont = null; tip.hidden = true;
    inRegion = Object.create(null); r.k.forEach(function (k) { inRegion[k] = true; });
    var list = features.filter(function (f) { return inRegion[f.id]; }), fit = fitOf(r, list);
    // Zoom the world map to the continent. Parts that cross the 180° line are skipped, since they stretch across the whole map.
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    // Oceania's islands spread across the 180° line, so it uses its main area; Europe uses its box; the rest use every country whole.
    var shapes = fit.fc.type === "MultiPoint" ? [fit.fc] : r.id === "009" || r.id === "053" ? fit.fc.features : list;
    // Pacific regions are mostly small islands on both sides of the map's edges. Frame the centers of their
    // island groups on the side that has more of them, so one far-flung island does not stretch the view.
    if (PACIFIC[r.id]) {
      var pts = [[], []];
      list.forEach(function (f) {
        var gm = f.geometry; if (!gm) return;
        (gm.type === "Polygon" ? [gm.coordinates] : gm.coordinates).forEach(function (c) {
          var xy = wproj(d3.geoCentroid({ type: "Polygon", coordinates: c }));
          if (xy && isFinite(xy[0])) pts[xy[0] < W / 2 ? 0 : 1].push(xy);
        });
      });
      var side = pts[0].length >= pts[1].length ? pts[0] : pts[1];
      // Drop the farthest tenth on each axis, then frame the rest.
      var xs = side.map(function (q) { return q[0]; }).sort(d3.ascending), ys = side.map(function (q) { return q[1]; }).sort(d3.ascending);
      var lo = function (v) { return v[Math.floor(v.length * 0.05)]; }, hi = function (v) { return v[Math.ceil(v.length * 0.95) - 1]; };
      var px0 = lo(xs) - 20, px1 = hi(xs) + 20, py0 = lo(ys) - 20, py1 = hi(ys) + 20;
      var pk = Math.max(1, Math.min(24, 0.92 / Math.max((px1 - px0) / W, (py1 - py0) / H)));
      var pt = d3.zoomIdentity.translate(W / 2, H / 2).scale(pk).translate(-(px0 + px1) / 2, -(py0 + py1) / 2);
      (animate ? svg.transition().duration(750) : svg).call(zoom.transform, pt);
      shapes = null;
    }
    if (shapes) shapes.forEach(function (f) {
      var bb = wpath.bounds(f); if (!isFinite(bb[0][0]) || bb[1][0] - bb[0][0] > W / 2) return;
      x0 = Math.min(x0, bb[0][0]); y0 = Math.min(y0, bb[0][1]); x1 = Math.max(x1, bb[1][0]); y1 = Math.max(y1, bb[1][1]);
    });
    if (shapes) {
      var k = Math.max(1, Math.min(24, 0.92 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
      var t = d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
      (animate ? svg.transition().duration(750) : svg).call(zoom.transform, t);
    }
    // Downloads and shares get their own projection, fitted to the continent.
    var bb = d3.geoBounds(fit.fc), lat0 = Math.max(-75, bb[0][1]), lat1 = Math.min(80, bb[1][1]);
    var projection = (Math.abs(lat0 + lat1) < 10 ? d3.geoEquirectangular() : d3.geoConicEqualArea().parallels([lat0 + (lat1 - lat0) / 6, lat1 - (lat1 - lat0) / 6]))
      .rotate([-fit.center[0], 0]).fitExtent([[12, 12], [EW - 12, EH - 12]], fit.fc);
    var path = d3.geoPath(projection);
    view = { projection: projection, list: list, others: features.filter(function (f) { return !inRegion[f.id]; }),
      small: list.filter(function (d) { return path.area(d) < 8; }).map(function (d) { return { d: d, c: path.centroid(d) }; }).filter(function (m) { return isFinite(m.c[0]) && isFinite(m.c[1]); }) };
    svg.attr("aria-label", "Map of " + r.n);
    render();
  }
  var view = null;
  function slug(t) { return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function isBeen(s) { return s === "visited" || s === "lived" || s === "living"; }
  // What Export, Download and Share use for this tab (see worldSource in map.js).
  function source() {
    var keys = (current ? current.k : features ? features.map(function (f) { return f.id; }) : []).filter(function (k) { return byKey[k] && places[k]; }).sort(function (a, b) { return byName(places[a].n, places[b].n); });
    if (!current) return {
      ready: !!pathsSel, W: W, H: H, projection: wproj,
      shapes: features ? features.map(function (f) { return { f: f, s: data[f.id], t: name(f.id) }; }) : [],
      dots: small.map(function (m) { return { c: m.c, s: data[m.d.id], t: name(m.d.id) }; }), ctx: [],
      groups: STATUSES.map(function (s) {
        var ks = keys.filter(function (k) { return data[k] === s; });
        return { s: s, names: ks.map(name), items: ks.map(function (k) { var p = places[k]; return { name: p.n, alpha2: p.c2 || "", alpha3: p.c3 || "", flag: p.f || "" }; }) };
      }),
      title: "My Countries", file: "my-countries", image: "my-maps",
      csv: [["Country", "name"], ["Alpha-2", "alpha2"], ["Alpha-3", "alpha3"], ["Flag", "flag"]],
      been: keys.filter(function (k) { return isBeen(data[k]); }).length,
      unit: ["place", "places"], lead: "I've been to", empty: "My travel map"
    };
    return {
      ready: !!(view && pathsSel), W: EW, H: EH, projection: view && view.projection,
      shapes: view ? view.list.map(function (f) { return { f: f, s: data[f.id], t: name(f.id) }; }) : [],
      dots: view ? view.small.map(function (m) { return { c: m.c, s: data[m.d.id], t: name(m.d.id) }; }) : [],
      ctx: view ? view.others.map(function (f) { return { f: f }; }) : [],
      groups: STATUSES.map(function (s) {
        var ks = keys.filter(function (k) { return data[k] === s; });
        return { s: s, names: ks.map(name), items: ks.map(function (k) { var p = places[k]; return { name: p.n, alpha2: p.c2 || "", alpha3: p.c3 || "", flag: p.f || "" }; }) };
      }),
      title: current ? "My Countries in " + current.n : "My Countries", file: "my-countries-" + slug(current ? current.n : ""), image: "my-maps-" + slug(current ? current.n : ""),
      csv: [["Country", "name"], ["Alpha-2", "alpha2"], ["Alpha-3", "alpha3"], ["Flag", "flag"]],
      been: keys.filter(function (k) { return isBeen(data[k]); }).length,
      unit: ["place", "places"], lead: "In " + (current ? current.n : "") + ", I've been to", empty: "My map of " + (current ? current.n : "")
    };
  }
  if (window.MyMapsOutput) window.MyMapsOutput.setup("wr", source);
  $("wr-reset").addEventListener("click", function () {
    var ks = current ? current.k : Object.keys(data);
    if (!ks.some(function (k) { return data[k]; })) return;
    if (!confirm(current ? "Clear all countries in " + current.n + " from your map? This also clears them on the World map." : "Clear all countries from your map?")) return;
    change(function () { ks.forEach(function (k) { delete data[k]; }); });
  });
  function name(k) { var p = places[k] || { n: k }; return p.n + (p.f ? " " + p.f : ""); }
  function placeTip(e) {
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var x = e.clientX + 12 + w > vw - 8 ? e.clientX - 12 - w : e.clientX + 12;
    var y = e.clientY + 12 + h > vh - 8 ? e.clientY - 12 - h : e.clientY + 12;
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
  }
  function render() {
    if (!places || !features) return;
    // In a continent, its countries can be marked and the rest are faint (a tap on one zooms to its continent).
    // On the whole world, every country shows its status, and the continent under the pointer is highlighted.
    if (pathsSel) pathsSel.attr("class", function (d) {
      var circle = this.tagName === "circle", c = contOf[d.id];
      if (current && !inRegion[d.id]) return "ctx ctx-live" + (circle ? " ctx-dot" : "");
      return "country" + (circle ? " marker" : "") + (data[d.id] ? " " + data[d.id] : "") + (d.id === selectedId ? " selected" : "") + (!current && hoverCont && c === hoverCont ? " hl" : "");
    });
    var where = current ? current.n : "the world";
    var keys = (current ? current.k : features.map(function (f) { return f.id; })).filter(function (k) { return byKey[k] && places[k]; }).sort(function (a, b) { return byName(places[a].n, places[b].n); });
    STATUSES.forEach(function (s) { $("wr-count-" + s).textContent = fmtNum(keys.filter(function (k) { return data[k] === s; }).length); });
    var been = keys.filter(function (k) { return data[k] === "visited" || data[k] === "lived" || data[k] === "living"; }).length;
    $("wr-total").textContent = fmtNum(been) + " of " + fmtNum(keys.length) + " places in " + where + " visited or lived in" + (current ? "" : ". Tap a continent to zoom in.");
    $("wr-lists-title").textContent = "My places in " + where;
    var grid = $("wr-lists-grid"); grid.replaceChildren();
    STATUSES.forEach(function (s) {
      var col = document.createElement("div");
      var h = document.createElement("h3"); h.appendChild(dot(s)); h.appendChild(document.createTextNode(LABEL[s])); col.appendChild(h);
      var names = keys.filter(function (k) { return data[k] === s; }).map(name);
      var n = document.createElement("span"); n.className = "lists-count"; n.textContent = fmtNum(names.length); h.appendChild(n);
      if (!names.length) { var p = document.createElement("p"); p.className = "none"; p.textContent = "None yet"; col.appendChild(p); }
      else { var ul = document.createElement("ul"); names.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ul.appendChild(li); }); col.appendChild(ul); }
      grid.appendChild(col);
    });
    $("wr-reset").disabled = !keys.some(function (k) { return data[k]; });
    if (selectedId) {
      document.querySelectorAll(".wr-status-btn").forEach(function (b) { b.setAttribute("aria-checked", String(data[selectedId] === b.dataset.status)); });
      $("wr-chooser-clear").disabled = !data[selectedId];
    }
  }

  // ---- Chooser ----
  var chooser = $("wr-chooser"), regionsBtn = $("wr-chooser-regions");
  function choose(id) {
    selectedId = id;
    $("wr-chooser-name").textContent = name(id);
    var note = $("wr-chooser-note"), p = places[id] || {}; note.textContent = p.note || ""; note.hidden = !p.note;
    regionsBtn.hidden = true;
    if (window.MyMapsRegions) window.MyMapsRegions.kinds(function (i) {
      if (selectedId !== id || !i[id]) return;
      regionsBtn.textContent = "See its " + i[id].t.toLowerCase() + " ›"; regionsBtn.hidden = false;
    });
    chooser.hidden = false; render();
    chooser.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function closeChooser(quiet) { selectedId = null; chooser.hidden = true; if (!quiet) render(); }
  $("wr-chooser-close").addEventListener("click", function () { closeChooser(); });
  regionsBtn.addEventListener("click", function () { if (selectedId && window.MyMapsRegions) window.MyMapsRegions.open(selectedId); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || chooser.hidden || $("panel-region").hidden) return;
    var panel = $("appearance-panel"); if (panel && !panel.hidden) return;
    closeChooser();
  });
  document.querySelectorAll(".wr-status-btn").forEach(function (b) {
    var last = 0;
    b.addEventListener("click", function () {
      if (!selectedId) return;
      var now = Date.now(); if (now - last < 400) return; last = now;
      var id = selectedId, s = b.dataset.status;
      change(function () { if (data[id] === s) delete data[id]; else data[id] = s; });
    });
  });
  $("wr-chooser-clear").addEventListener("click", function () { if (selectedId) { var id = selectedId; change(function () { delete data[id]; }); } });

  // ---- Region picker: a searchable drop-down like the World search ----
  var input = $("wr-search"), list = $("wr-results"), clearBtn = $("wr-clear"), toggleBtn = $("wr-toggle"), matches = [], active = -1;
  function showCurrent() { input.value = current ? current.n : ""; clearBtn.hidden = !input.value; }
  $("wr-search").placeholder = "Find a continent or region…";
  function setOpen(o) {
    list.hidden = !o; input.setAttribute("aria-expanded", String(o)); toggleBtn.setAttribute("aria-expanded", String(o));
    toggleBtn.setAttribute("aria-label", o ? "Hide the list" : "Show all regions");
  }
  function norm(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\./g, "").toLowerCase(); }
  function showResults() {
    var raw = current && input.value === current.n ? "" : input.value, q = norm(raw.trim());
    clearBtn.hidden = !input.value;
    // A region matches its own name, or a country in it, so "Peru" finds South America.
    var hitCountry = function (r) { return r.k.some(function (k) { return places[k] && norm(places[k].n) === q; }); };
    var found = groups.filter(function (r) { return !q || norm(r.n).indexOf(q) !== -1 || hitCountry(r); });
    matches = []; list.replaceChildren();
    // Grouped by continent: a heading, the continent itself, then its UN subregions.
    groups.filter(function (r) { return r.g === "Continents"; }).forEach(function (cont) {
      var items = found.filter(function (r) { return r === cont || r.p === cont.id; });
      if (!items.length) return;
      var h = document.createElement("li"); h.className = "r-group"; h.setAttribute("role", "presentation"); h.textContent = cont.n; list.appendChild(h);
      items.forEach(function (r) {
        var i = matches.length; matches.push(r);
        var li = document.createElement("li"); li.id = "wr-opt-" + i; li.setAttribute("role", "option");
        if (r.p) li.className = "r-sub";
        var s1 = document.createElement("span"); s1.className = "r-en"; s1.textContent = r.n; li.appendChild(s1);
        var been = r.k.filter(function (k) { return data[k] === "visited" || data[k] === "lived" || data[k] === "living"; }).length;
        var s2 = document.createElement("span"); s2.className = "r-local"; s2.textContent = fmtNum(been) + " of " + fmtNum(r.k.length); li.appendChild(s2);
        li.addEventListener("mousedown", function (e) { e.preventDefault(); pick(i); });
        list.appendChild(li);
      });
    });
    if (!matches.length) { var li = document.createElement("li"); li.className = "empty"; li.textContent = "No matching region"; list.appendChild(li); }
    active = q && matches.length ? 0 : -1;
    highlight(); setOpen(true); list.scrollTop = 0;
    $("wr-status").textContent = matches.length ? fmtNum(matches.length) + (matches.length === 1 ? " region" : " regions") : "No matching region";
  }
  function highlight() {
    list.querySelectorAll("[role=option]").forEach(function (li) { li.setAttribute("aria-selected", String(li.id === "wr-opt-" + active)); });
    if (active >= 0) { input.setAttribute("aria-activedescendant", "wr-opt-" + active); var el = $("wr-opt-" + active); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  }
  function pick(i) { var r = matches[i]; if (!r) return; setOpen(false); open(r, true); input.blur(); }
  input.addEventListener("input", function () { if (groups) showResults(); });
  input.addEventListener("focus", function () { if (groups) { input.select(); showResults(); } });
  input.addEventListener("click", function () { if (list.hidden && groups) showResults(); });
  input.addEventListener("blur", function () { setOpen(false); showCurrent(); });
  toggleBtn.addEventListener("mousedown", function (e) { e.preventDefault(); });
  toggleBtn.addEventListener("click", function () { if (list.hidden) { if (document.activeElement === input) showResults(); else input.focus(); } else setOpen(false); });
  clearBtn.addEventListener("mousedown", function (e) { e.preventDefault(); });
  clearBtn.addEventListener("click", function () { input.value = ""; input.focus(); showResults(); });
  input.addEventListener("keydown", function (e) {
    if (list.hidden) { if (e.key === "ArrowDown") { e.preventDefault(); showResults(); } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(matches.length - 1, active + 1); highlight(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); active = active < 0 ? matches.length - 1 : Math.max(0, active - 1); highlight(); }
    else if (e.key === "Home" && matches.length) { e.preventDefault(); active = 0; highlight(); }
    else if (e.key === "End" && matches.length) { e.preventDefault(); active = matches.length - 1; highlight(); }
    else if (e.key === "Enter") { e.preventDefault(); pick(active); }
    else if (e.key === "Escape") { e.preventDefault(); if (input.value && (!current || input.value !== current.n)) { input.value = ""; showResults(); } else { setOpen(false); input.blur(); } }
  });
})();

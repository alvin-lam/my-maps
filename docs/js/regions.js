// The Countries tab: one country's states, provinces or regions, each marked like a country on the World map.
// Marks are saved in this browser under "my-maps-regions" as { placeKey: { regionId: status } }.
(function () {
  "use strict";
  var KEY = "my-maps-regions", WORLD_KEY = "world-map-statuses", TAB_KEY = "my-maps-tab", PICK_KEY = "my-maps-region-country";
  var STATUSES = ["visited", "planning", "lived", "living"];
  var LABEL = { visited: "Visited", planning: "Planning", lived: "Lived", living: "Living" };
  var LEDE = {
    world: "Tap a country or search for it, then mark it as Visited, Planning, Lived or Living.",
    countries: "Choose a country, then tap its states, provinces or regions to mark them."
  };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  var fmtNum = function (n) { try { return new Intl.NumberFormat().format(n); } catch (e) { return String(n); } };
  var collator = (window.Intl && Intl.Collator) ? new Intl.Collator(undefined, { sensitivity: "base" }) : null;
  var byName = function (a, b) { return collator ? collator.compare(a, b) : a.localeCompare(b); };
  var $ = function (id) { return document.getElementById(id); };

  // ---- Tabs ----
  var tabs = [$("tab-world"), $("tab-countries")], panels = { world: $("panel-world"), countries: $("panel-countries") };
  var started = false;
  function showTab(name, focus) {
    tabs.forEach(function (t) {
      var on = t.id === "tab-" + name;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.world.hidden = name !== "world"; panels.countries.hidden = name !== "countries";
    $("lede").textContent = LEDE[name];
    set(TAB_KEY, name);
    if (history.replaceState) history.replaceState(null, "", name === "countries" ? "#countries" : location.pathname + location.search);
    if (name === "countries" && !started) { started = true; start(); }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { showTab(t.id.slice(4), false); });
    t.addEventListener("keydown", function (e) {
      var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (j === null) return;
      e.preventDefault(); showTab(tabs[(j + tabs.length) % tabs.length].id.slice(4), true);
    });
  });

  // ---- Saved marks ----
  function load() {
    var v;
    try { v = JSON.parse(get(KEY)); } catch (e) { return null; }
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    Object.keys(v).forEach(function (c) {
      var m = v[c];
      if (!m || typeof m !== "object" || Array.isArray(m) || c.indexOf("__") === 0) { delete v[c]; return; }
      Object.keys(m).forEach(function (r) { if (STATUSES.indexOf(m[r]) === -1 || r.indexOf("__") === 0) delete m[r]; });
      if (!Object.keys(m).length) delete v[c];
    });
    return v;
  }
  var data = load() || {}, warned = false;
  function save() {
    if (set(KEY, JSON.stringify(data)) || warned) return;
    warned = true;
    if (window.MyMapsToast) window.MyMapsToast("This change couldn't be saved. Your browser's storage may be full or turned off, so the map will reset when you close it.", null, 8000);
  }
  function marks() { return data[current] || {}; }
  // Read the latest saved marks first, so a change made in another tab is kept.
  function change(fn) {
    data = load() || data;
    if (!data[current]) data[current] = {};
    fn(data[current]);
    if (!Object.keys(data[current]).length) delete data[current];
    save(); render();
  }
  window.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null) { data = load() || data; render(); }
    if (e.key === WORLD_KEY && started) fillPicker();
  });

  // ---- Country picker ----
  var index = null, places = null, current = null, regions = [], byId = Object.create(null), selectedId = null;
  var select = $("rg-country");
  function placeName(k) { var p = places[k] || { n: k }; return p.n + (p.f ? " " + p.f : ""); }
  function option(k) { var o = document.createElement("option"); o.value = k; o.textContent = placeName(k); return o; }
  function fillPicker() {
    var world = {};
    try { world = JSON.parse(get(WORLD_KEY)) || {}; } catch (e) {}
    var keys = Object.keys(index).filter(function (k) { return places[k]; }).sort(function (a, b) { return byName(places[a].n, places[b].n); });
    // Countries already on either map come first, so the ones that matter are a short scroll away.
    var mine = keys.filter(function (k) { return world[k] || (data[k] && Object.keys(data[k]).length); });
    select.replaceChildren();
    if (mine.length) {
      var g1 = document.createElement("optgroup"); g1.label = "On your maps"; mine.forEach(function (k) { g1.appendChild(option(k)); });
      var g2 = document.createElement("optgroup"); g2.label = "All countries"; keys.forEach(function (k) { g2.appendChild(option(k)); });
      select.appendChild(g1); select.appendChild(g2);
    } else keys.forEach(function (k) { select.appendChild(option(k)); });
    if (current) select.value = current;
    return { keys: keys, mine: mine, world: world };
  }
  function start() {
    Promise.all([
      fetch("data/regions/index.json").then(function (r) { return r.json(); }),
      fetch("data/places.json").then(function (r) { return r.json(); })
    ]).then(function (res) {
      index = res[0]; places = res[1];
      var f = fillPicker(), saved = get(PICK_KEY);
      // Open the last country viewed, else the one lived in now, else the first one on the map, else the United States.
      var living = f.mine.filter(function (k) { return f.world[k] === "living"; })[0];
      var first = wanted && index[wanted] ? wanted : saved && index[saved] ? saved : living || f.mine[0] || (index["840"] ? "840" : f.keys[0]);
      wanted = null;
      open(first);
    }).catch(failed);
  }
  function failed() { $("rg-loading").hidden = false; $("rg-loading").textContent = "Couldn't load this map. Check your connection and try again."; }
  select.addEventListener("change", function () { open(select.value); });

  // ---- Map ----
  var W = 960, H = 640;
  var svg = d3.select("#rg-map"), wrap = $("rg-wrap"), g = svg.append("g"), pathsSel = null;
  var tip = document.createElement("div"); tip.className = "map-tip"; tip.hidden = true; document.body.appendChild(tip);
  svg.attr("viewBox", "0 0 " + W + " " + H).attr("preserveAspectRatio", "xMidYMid meet");
  var zoom = d3.zoom().scaleExtent([1, 24]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
    .filter(function (e) {
      if (e.type === "touchstart" && e.touches.length < 2 && d3.zoomTransform(svg.node()).k <= 1) return false;
      return (!e.ctrlKey || e.type === "wheel") && !e.button;
    })
    .on("zoom", function (e) { g.attr("transform", e.transform); wrap.classList.toggle("zoomed", e.transform.k > 1); });
  svg.call(zoom).on("dblclick.zoom", null);
  $("rg-zoom-in").addEventListener("click", function () { svg.transition().call(zoom.scaleBy, 1.6); });
  $("rg-zoom-out").addEventListener("click", function () { svg.transition().call(zoom.scaleBy, 1 / 1.6); });
  $("rg-zoom-reset").addEventListener("click", function () { svg.transition().call(zoom.transform, d3.zoomIdentity); });

  function rewind(f) {
    var gm = f.geometry; if (!gm) return f;
    var fix = function (p) { return d3.geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? p.map(function (r) { return r.slice().reverse(); }) : p; };
    if (gm.type === "Polygon") gm.coordinates = fix(gm.coordinates); else if (gm.type === "MultiPolygon") gm.coordinates = gm.coordinates.map(fix);
    return f;
  }
  // A projection that suits the country: Albers with Alaska and Hawaii moved in for the United States,
  // otherwise an equal-area conic centered on the country, so Russia and Fiji do not split at 180°.
  // Far-off islands and overseas areas would shrink the main map to a speck, so the view is fitted to
  // the parts within about 2,500 km of the largest one, plus any large part. The rest stay on the map, reachable by zooming out of frame.
  function core(fc) {
    var parts = [];
    fc.features.forEach(function (f) {
      var gm = f.geometry; if (!gm) return;
      (gm.type === "Polygon" ? [gm.coordinates] : gm.coordinates).forEach(function (c) {
        var poly = { type: "Polygon", coordinates: c }; parts.push({ poly: poly, area: d3.geoArea(poly), c: d3.geoCentroid(poly) });
      });
    });
    var total = parts.reduce(function (t, p) { return t + p.area; }, 0);
    var big = parts.reduce(function (a, b) { return b.area > a.area ? b : a; }, parts[0]);
    return { type: "FeatureCollection", center: big.c, features: parts.filter(function (p) { return d3.geoDistance(p.c, big.c) < 0.4 || p.area > total * 0.01; }).map(function (p) { return { type: "Feature", geometry: p.poly }; }) };
  }
  // A projection that suits the country: Albers with Alaska and Hawaii moved in for the United States,
  // otherwise an equal-area conic centered on the country, so Russia and Fiji do not split at 180°.
  function projectionFor(key, fit) {
    if (key === "840") return d3.geoAlbersUsa();
    var c = fit.center || d3.geoCentroid(fit), b = d3.geoBounds(fit);
    var lat0 = Math.max(-80, Math.min(80, b[0][1])), lat1 = Math.max(-80, Math.min(80, b[1][1]));
    if (Math.abs(lat0 + lat1) < 1) return d3.geoEquirectangular().rotate([-c[0], 0]);
    return d3.geoConicEqualArea().parallels([lat0 + (lat1 - lat0) / 6, lat1 - (lat1 - lat0) / 6]).rotate([-c[0], 0]);
  }
  var loadToken = 0;
  function open(key) {
    if (!index[key]) return;
    current = key; select.value = key; set(PICK_KEY, key);
    closeChooser(true);
    var token = ++loadToken;
    $("rg-loading").textContent = "Loading map…"; $("rg-loading").hidden = false;
    g.selectAll("path").remove(); pathsSel = null; regions = []; byId = Object.create(null);
    render();
    fetch("data/regions/" + key + ".json").then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (topo) {
      if (token !== loadToken) return;
      var fc = topojson.feature(topo, topo.objects.regions);
      fc.features.forEach(function (f) { rewind(f); byId[f.id] = f; });
      var fit = key === "840" || key === "643" ? fc : core(fc), projection = projectionFor(key, fit).fitExtent([[10, 10], [W - 10, H - 10]], fit), path = d3.geoPath(projection);
      regions = fc.features.slice().sort(function (a, b) { return byName(a.properties.n, b.properties.n); });
      svg.call(zoom.transform, d3.zoomIdentity);
      svg.attr("aria-label", "Map of " + places[key].n);
      pathsSel = g.selectAll("path").data(fc.features).join("path")
        .attr("d", path).attr("tabindex", 0).attr("role", "button")
        .attr("aria-label", function (d) { return d.properties.n; })
        .on("click", function (e, d) { choose(d.id); })
        .on("keydown", function (e, d) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(d.id); } })
        .on("mousemove", function (e, d) { tip.textContent = label(d) + (marks()[d.id] ? " · " + LABEL[marks()[d.id]] : ""); tip.hidden = false; placeTip(e); })
        .on("mouseleave", function () { tip.hidden = true; });
      $("rg-loading").hidden = true;
      render();
    }).catch(function () { if (token === loadToken) failed(); });
  }
  function label(d) { return d.properties.n; }
  function placeTip(e) {
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var x = e.clientX + 12 + w > vw - 8 ? e.clientX - 12 - w : e.clientX + 12;
    var y = e.clientY + 12 + h > vh - 8 ? e.clientY - 12 - h : e.clientY + 12;
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
  }

  function dot(s) { var i = document.createElement("i"); i.className = "dot dot-" + s; return i; }
  function render() {
    if (!current || !index) return;
    var m = marks(), kind = index[current].t, name = places[current].n;
    if (pathsSel) pathsSel.attr("class", function (d) { return "country" + (m[d.id] ? " " + m[d.id] : "") + (d.id === selectedId ? " selected" : ""); });
    // Count only regions that exist in this map, so an old mark never inflates the totals.
    var known = function (r) { return !regions.length || byId[r]; };
    STATUSES.forEach(function (s) {
      $("rg-count-" + s).textContent = fmtNum(Object.keys(m).filter(function (r) { return m[r] === s && known(r); }).length);
    });
    var marked = Object.keys(m).filter(function (r) { return known(r) && (m[r] === "visited" || m[r] === "lived" || m[r] === "living"); }).length;
    $("rg-total").textContent = fmtNum(marked) + " of " + fmtNum(index[current].c) + " " + kind.toLowerCase() + " visited or lived in";
    $("rg-lists-title").textContent = "My " + kind.toLowerCase() + " in " + name;
    var grid = $("rg-lists-grid"); grid.replaceChildren();
    STATUSES.forEach(function (s) {
      var col = document.createElement("div");
      var h = document.createElement("h3"); h.appendChild(dot(s)); h.appendChild(document.createTextNode(LABEL[s])); col.appendChild(h);
      var names = regions.filter(function (r) { return m[r.id] === s; }).map(label);
      var n = document.createElement("span"); n.className = "lists-count"; n.textContent = fmtNum(names.length); h.appendChild(n);
      if (!names.length) { var p = document.createElement("p"); p.className = "none"; p.textContent = "None yet"; col.appendChild(p); }
      else { var ul = document.createElement("ul"); names.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; ul.appendChild(li); }); col.appendChild(ul); }
      grid.appendChild(col);
    });
    $("rg-reset").disabled = !Object.keys(m).length;
    if (selectedId) {
      document.querySelectorAll(".rg-status-btn").forEach(function (b) { b.setAttribute("aria-checked", String(m[selectedId] === b.dataset.status)); });
      $("rg-chooser-clear").disabled = !m[selectedId];
    }
  }

  // ---- Chooser ----
  var chooser = $("rg-chooser");
  function choose(id) {
    selectedId = id;
    var p = byId[id].properties;
    $("rg-chooser-name").textContent = p.n;
    var note = $("rg-chooser-note"); note.textContent = p.l || ""; note.hidden = !p.l;
    chooser.hidden = false; render();
    chooser.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function closeChooser(quiet) { selectedId = null; chooser.hidden = true; if (!quiet) render(); }
  $("rg-chooser-close").addEventListener("click", function () { closeChooser(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || chooser.hidden || panels.countries.hidden) return;
    var panel = $("appearance-panel"); if (panel && !panel.hidden) return;
    closeChooser();
  });
  document.querySelectorAll(".rg-status-btn").forEach(function (b) {
    var last = 0;
    b.addEventListener("click", function () {
      if (!selectedId) return;
      var now = Date.now(); if (now - last < 400) return; last = now;
      var id = selectedId, s = b.dataset.status;
      change(function (m) { if (m[id] === s) delete m[id]; else m[id] = s; });
    });
  });
  $("rg-chooser-clear").addEventListener("click", function () { if (selectedId) { var id = selectedId; change(function (m) { delete m[id]; }); } });
  $("rg-reset").addEventListener("click", function () {
    if (!Object.keys(marks()).length) return;
    if (!confirm("Clear all marks for " + places[current].n + "?")) return;
    change(function (m) { Object.keys(m).forEach(function (r) { delete m[r]; }); });
  });

  // ---- Link from the World map's chooser ----
  var wanted = null;
  window.MyMapsRegions = {
    // Opens the Countries tab on a place, if it has a map of its regions.
    open: function (key) {
      wanted = key;
      showTab("countries", false);
      if (index && places) { wanted = null; open(key); }
      window.scrollTo({ top: panels.countries.getBoundingClientRect().top + window.scrollY - 12, behavior: "smooth" });
    },
    kinds: function (cb) {
      if (index) return cb(index);
      fetch("data/regions/index.json").then(function (r) { return r.json(); }).then(function (i) { if (!index) index = i; cb(index); }).catch(function () {});
    }
  };

  // Offer "See its states" (or provinces, and so on) when a country on the World map has a map here.
  var regionsBtn = $("chooser-regions"), worldPick = null;
  document.addEventListener("mymaps:select", function (e) {
    worldPick = e.detail; regionsBtn.hidden = true;
    window.MyMapsRegions.kinds(function (i) {
      if (worldPick !== e.detail || !i[worldPick]) return;
      regionsBtn.textContent = "See its " + i[worldPick].t.toLowerCase() + " ›"; regionsBtn.hidden = false;
    });
  });
  regionsBtn.addEventListener("click", function () { if (worldPick) window.MyMapsRegions.open(worldPick); });

  showTab(location.hash === "#countries" || (location.hash !== "#world" && get(TAB_KEY) === "countries") ? "countries" : "world", false);
})();

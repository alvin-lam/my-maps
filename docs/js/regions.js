// The Country tab: one country's states, provinces or regions, each marked like a country on the World map.
// Marks are saved in this browser under "my-maps-regions" as { placeKey: { regionId: status } }.
(function () {
  "use strict";
  var KEY = "my-maps-regions", WORLD_KEY = "world-map-statuses", TAB_KEY = "my-maps-tab", PICK_KEY = "my-maps-region-country";
  var STATUSES = ["visited", "planning", "lived", "living"];
  var LABEL = { visited: "Visited", planning: "Planning", lived: "Lived", living: "Living" };
  var LEDE = {
    world: "Tap a country or search for it, then mark it as Visited, Planning, Lived or Living.",
    region: "Choose a continent or region, then tap its countries to mark them. Marks are shared with the World map.",
    countries: "Choose a country, then tap its states, provinces or regions to mark them."
  };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  var fmtNum = function (n) { try { return new Intl.NumberFormat().format(n); } catch (e) { return String(n); } };
  var collator = (window.Intl && Intl.Collator) ? new Intl.Collator(undefined, { sensitivity: "base" }) : null;
  var byName = function (a, b) { return collator ? collator.compare(a, b) : a.localeCompare(b); };
  var $ = function (id) { return document.getElementById(id); };

  // ---- Tabs ----
  // Other scripts can run code when their tab opens: window.MyMapsTabHooks[name] = function () { … }.
  var tabs = [$("tab-world"), $("tab-region"), $("tab-countries")], panels = { world: $("panel-world"), region: $("panel-region"), countries: $("panel-countries") };
  var started = false;
  function showTab(name, focus) {
    tabs.forEach(function (t) {
      var on = t.id === "tab-" + name;
      t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    Object.keys(panels).forEach(function (k) { panels[k].hidden = k !== name; });
    $("lede").textContent = LEDE[name];
    set(TAB_KEY, name);
    if (history.replaceState) history.replaceState(null, "", name === "world" ? location.pathname + location.search : "#" + name);
    var hook = window.MyMapsTabHooks && window.MyMapsTabHooks[name]; if (hook) hook();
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
  var data = load() || {}, warned = false, unsaved = false;
  function save() {
    unsaved = !set(KEY, JSON.stringify(data));
    if (!unsaved || warned) return;
    warned = true;
    if (window.MyMapsToast) window.MyMapsToast("This change couldn't be saved. Your browser's storage may be full or turned off, so the map will reset when you close it.", null, 8000);
  }
  function marks() { return data[current] || {}; }
  // Read the latest saved marks first, so a change made in another tab is kept.
  function change(fn) {
    // While saving fails, the marks on screen are newer than the stored ones, so they are not reread.
    data = (unsaved ? null : load()) || data;
    if (!data[current]) data[current] = {};
    fn(data[current]);
    if (!Object.keys(data[current]).length) delete data[current];
    save(); render();
  }
  window.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null) { data = load() || data; render(); }
    if (e.key === WORLD_KEY && index && places) fillPicker();
  });

  // ---- Country picker: a searchable drop-down that works like the World tab's search ----
  var index = null, places = null, current = null, regions = [], byId = Object.create(null), selectedId = null;
  var input = $("rg-country"), list = $("rg-results"), clearBtn = $("rg-clear"), toggleBtn = $("rg-toggle");
  var keys = [], mine = [], world = {}, matches = [], active = -1;
  function placeName(k) { var p = places[k] || { n: k }; return p.n + (p.f ? " " + p.f : ""); }
  function fillPicker() {
    world = {};
    try { world = JSON.parse(get(WORLD_KEY)) || {}; } catch (e) {}
    keys = Object.keys(index).filter(function (k) { return places[k]; }).sort(function (a, b) { return byName(places[a].n, places[b].n); });
    // Countries already on either map come first (not ones only planned), so the ones that matter are a short scroll away.
    mine = keys.filter(function (k) { return (world[k] && world[k] !== "planning") || (data[k] && Object.keys(data[k]).length); });
    return { keys: keys, mine: mine, world: world };
  }
  function showCurrent() { input.value = current ? placeName(current) : ""; clearBtn.hidden = !input.value; }
  function setOpen(open) {
    list.hidden = !open; input.setAttribute("aria-expanded", String(open)); toggleBtn.setAttribute("aria-expanded", String(open));
    toggleBtn.setAttribute("aria-label", open ? "Hide the list" : "Show all countries");
  }
  function norm(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").toLowerCase(); }
  function showResults() {
    fillPicker();
    var raw = input.value === placeName(current || "") ? "" : input.value;
    var q = norm(raw.trim()).replace(/(^|\s)st\.?(\s|$)/g, "$1saint$2").trim();
    clearBtn.hidden = !input.value;
    var names = function (k) { var p = places[k]; return (p.a || []).concat(p.l || []); };
    var hit = function (k) { var p = places[k]; return norm(p.n).indexOf(q) !== -1 || names(k).some(function (n) { return norm(n).indexOf(q) !== -1; }) || (p.c2 && (norm(p.c2) === q || norm(p.c3) === q)); };
    var rank = function (k) {
      var p = places[k];
      if ((p.c2 && (norm(p.c2) === q || norm(p.c3) === q)) || names(k).some(function (n) { return norm(n) === q; })) return 0;
      return norm(p.n).indexOf(q) === 0 || (p.l || []).some(function (n) { return norm(n).indexOf(q) === 0; }) ? 1 : 2;
    };
    var groups = q ? [[null, keys.filter(hit).sort(function (a, b) { return rank(a) - rank(b); })]]
      : mine.length ? [["On your maps", mine], ["All countries", keys]] : [[null, keys]];
    matches = []; list.replaceChildren();
    groups.forEach(function (gr) {
      if (gr[0]) { var h = document.createElement("li"); h.className = "r-group"; h.setAttribute("role", "presentation"); h.textContent = gr[0]; list.appendChild(h); }
      gr[1].forEach(function (k) {
        var i = matches.length; matches.push(k);
        var li = document.createElement("li"); li.id = "rg-opt-" + i; li.setAttribute("role", "option");
        var cnt = data[k] ? Object.keys(data[k]).length : 0;
        li.appendChild(dot(world[k] || "none"));
        var p = places[k];
        function part(cls, text) { var s = document.createElement("span"); s.className = cls; s.textContent = text; li.appendChild(s); return s; }
        part("r-en", p.n);
        var sub = (p.l || []).slice(); if (cnt) sub.unshift(fmtNum(cnt) + " marked");
        if (sub.length) part("r-local", sub.join(" · ")).title = sub.join(" · ");
        if (p.f) part("r-flag", p.f);
        li.addEventListener("mousedown", function (e) { e.preventDefault(); pick(i); });
        list.appendChild(li);
      });
    });
    if (!matches.length) { var li = document.createElement("li"); li.className = "empty"; li.textContent = "No matching country"; list.appendChild(li); }
    active = q && matches.length ? 0 : -1;
    highlight(); setOpen(true); list.scrollTop = 0;
    $("rg-status").textContent = matches.length ? fmtNum(matches.length) + (matches.length === 1 ? " country" : " countries") : "No matching country";
  }
  function highlight() {
    list.querySelectorAll("[role=option]").forEach(function (li) { li.setAttribute("aria-selected", String(li.id === "rg-opt-" + active)); });
    if (active >= 0) { input.setAttribute("aria-activedescendant", "rg-opt-" + active); var el = $("rg-opt-" + active); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  }
  function pick(i) { var k = matches[i]; if (!k) return; setOpen(false); open(k); input.blur(); }
  input.addEventListener("input", function () { if (index && places) showResults(); });
  input.addEventListener("focus", function () { if (index && places) { input.select(); showResults(); } });
  input.addEventListener("click", function () { if (list.hidden && index && places) showResults(); });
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
    else if (e.key === "Escape") { e.preventDefault(); if (input.value && input.value !== placeName(current || "")) { input.value = ""; showResults(); } else { setOpen(false); input.blur(); } }
  });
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
  function failed() {
    $("rg-loading").hidden = false;
    // Each country's map is saved for offline use the first time it is opened.
    $("rg-loading").textContent = navigator.onLine === false ? "This country's map isn't saved for offline use yet. Open it once while online." : "Couldn't load this map. Check your connection and try again.";
  }

  // ---- Map ----
  var W = 960, H = 640;
  var svg = d3.select("#rg-map"), wrap = $("rg-wrap"), g = svg.append("g"), pathsSel = null;
  var lakes = window.MyMapsLakes.layer(svg);
  var tip = document.createElement("div"); tip.className = "map-tip"; tip.hidden = true; document.body.appendChild(tip);
  svg.attr("viewBox", "0 0 " + W + " " + H).attr("preserveAspectRatio", "xMidYMid meet");
  var zoom = d3.zoom().scaleExtent([1, 24]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
    .filter(function (e) {
      if (e.type === "touchstart" && e.touches.length < 2 && d3.zoomTransform(svg.node()).k <= 1) return false;
      return (!e.ctrlKey || e.type === "wheel") && !e.button;
    })
    .on("zoom", function (e) { g.attr("transform", e.transform); lakes.node.attr("transform", e.transform); wrap.classList.toggle("zoomed", e.transform.k > 1); });
  svg.call(zoom).on("dblclick.zoom", null);
  // A tap on the sea (not on a region) zooms back out and closes the chooser. Dragging the map does not count.
  svg.on("click.empty", function (e) {
    if (e.target !== svg.node()) return;
    svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity);
    if (selectedId) closeChooser();
  });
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
    current = key; showCurrent();
    closeChooser(true);
    var token = ++loadToken;
    $("rg-loading").textContent = "Loading map…"; $("rg-loading").hidden = false;
    g.selectAll("path").remove(); pathsSel = null; regions = []; byId = Object.create(null);
    mapPath = null; aInput.value = ""; aInput.disabled = true; aSetOpen(false);
    render();
    fetch("data/regions/" + encodeURIComponent(key) + ".json").then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (topo) {
      if (token !== loadToken) return;
      set(PICK_KEY, key); // remembered only once its map has loaded, so a map that fails offline is not reopened
      var fc = topojson.feature(topo, topo.objects.regions);
      fc.features.forEach(function (f) { rewind(f); byId[f.id] = f; });
      var fit = key === "840" || key === "643" ? fc : core(fc), projection = projectionFor(key, fit).fitExtent([[10, 10], [W - 10, H - 10]], fit), path = d3.geoPath(projection);
      view = { projection: projection, features: fc.features, key: key };
      regions = fc.features.slice().sort(function (a, b) { return byName(a.properties.n, b.properties.n); });
      mapPath = path; areaReady(); lakes.draw(path);
      // Show only this country's lakes: the lakes layer is clipped to the country's own regions,
      // so lakes just across the border (Canada's, on the US map) are not drawn over the empty sea.
      var clip = svg.select("#rg-lake-clip");
      if (clip.empty()) clip = svg.append("defs").append("clipPath").attr("id", "rg-lake-clip");
      clip.selectAll("path").data(fc.features).join("path").attr("d", path);
      lakes.node.attr("clip-path", "url(#rg-lake-clip)");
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
  var view = null;
  function slug(t) { return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function singular(t) { return /ies$/.test(t) ? t.slice(0, -3) + "y" : /(sh|ch|x|ss)es$/.test(t) ? t.slice(0, -2) : t.replace(/s$/, ""); }
  // What Export, Download and Share use for this tab (see worldSource in map.js).
  function source() {
    var ok = view && view.key === current && pathsSel, m = marks(), kind = index && current ? index[current].t.toLowerCase() : "regions";
    var nm = current && places ? places[current].n : "";
    return {
      ready: !!ok, W: W, H: H, projection: ok && view.projection,
      shapes: ok ? view.features.map(function (f) { return { f: f, s: m[f.id], t: label(f) }; }) : [], dots: [], ctx: [],
      groups: STATUSES.map(function (s) {
        var list = regions.filter(function (r) { return m[r.id] === s; });
        return { s: s, names: list.map(label), items: list.map(function (r) { return { name: r.properties.n, local: r.properties.l || "" }; }) };
      }),
      title: "My " + kind.charAt(0).toUpperCase() + kind.slice(1) + " in " + nm, file: "my-" + slug(kind) + "-" + slug(nm), image: "my-maps-" + slug(nm),
      csv: [["Name", "name"], ["Local name", "local"]],
      been: Object.keys(m).filter(function (r) { return byId[r] && (m[r] === "visited" || m[r] === "lived" || m[r] === "living"); }).length,
      unit: [singular(kind), kind], lead: "In " + nm + ", I've been to", empty: "My map of " + nm
    };
  }
  if (window.MyMapsOutput) window.MyMapsOutput.setup("rg", source);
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
    $("rg-reset").disabled = !Object.keys(m).some(known);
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
  // ---- Area picker: a second searchable drop-down for the states, provinces or regions of the country shown ----
  var mapPath = null, aInput = $("rg-area"), aList = $("rg-area-results"), aClear = $("rg-area-clear"), aToggle = $("rg-area-toggle"), aMatches = [], aActive = -1;
  function areaReady() {
    var kind = index[current].t.toLowerCase(), one = kind.replace(/ies$/, "y").replace(/(sh|ch|x|ss)es$/, "$1").replace(/s$/, "");
    aInput.placeholder = "Find " + (/^[aeiou]/.test(one) ? "an " : "a ") + one + "…";
    $("rg-area-label").textContent = "Search for " + (/^[aeiou]/.test(one) ? "an " : "a ") + one;
    aToggle.dataset.kind = kind; aInput.value = ""; aClear.hidden = true; aInput.disabled = false;
  }
  function aSetOpen(o) {
    aList.hidden = !o; aInput.setAttribute("aria-expanded", String(o)); aToggle.setAttribute("aria-expanded", String(o));
    aToggle.setAttribute("aria-label", o ? "Hide the list" : "Show all " + (aToggle.dataset.kind || "areas"));
  }
  function aNorm(t) { return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").toLowerCase(); }
  function aShow() {
    if (!regions.length) return;
    var q = aNorm(aInput.value.trim()), m = marks();
    aClear.hidden = !aInput.value;
    var hit = function (r) { return aNorm(r.properties.n).indexOf(q) !== -1 || (r.properties.l && aNorm(r.properties.l).indexOf(q) !== -1); };
    var starts = function (r) { return aNorm(r.properties.n).indexOf(q) === 0 || (r.properties.l && aNorm(r.properties.l).indexOf(q) === 0) ? 0 : 1; };
    aMatches = !q ? regions.slice() : regions.filter(hit).sort(function (a, b) { return starts(a) - starts(b); });
    aList.replaceChildren();
    aMatches.forEach(function (r, i) {
      var li = document.createElement("li"); li.id = "rg-area-opt-" + i; li.setAttribute("role", "option");
      li.appendChild(dot(m[r.id] || "none"));
      var a = document.createElement("span"); a.className = "r-en"; a.textContent = r.properties.n; li.appendChild(a);
      if (r.properties.l) { var b = document.createElement("span"); b.className = "r-local"; b.textContent = r.properties.l; li.appendChild(b); }
      li.addEventListener("mousedown", function (e) { e.preventDefault(); aPick(i); });
      aList.appendChild(li);
    });
    if (!aMatches.length) { var li = document.createElement("li"); li.className = "empty"; li.textContent = "No matching " + (aToggle.dataset.kind || "area"); aList.appendChild(li); }
    aActive = q && aMatches.length ? 0 : -1;
    aHighlight(); aSetOpen(true); aList.scrollTop = 0;
    $("rg-area-status").textContent = aMatches.length ? fmtNum(aMatches.length) + " found" : "No matches";
  }
  function aHighlight() {
    Array.prototype.forEach.call(aList.children, function (li, i) { li.setAttribute("aria-selected", String(i === aActive)); });
    if (aActive >= 0) { aInput.setAttribute("aria-activedescendant", "rg-area-opt-" + aActive); var el = aList.children[aActive]; if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" }); }
    else aInput.removeAttribute("aria-activedescendant");
  }
  // Picking an area zooms the map to it and opens its chooser.
  function aPick(i) {
    var r = aMatches[i]; if (!r) return;
    aInput.value = ""; aClear.hidden = true; aSetOpen(false);
    if (mapPath) {
      var b = mapPath.bounds(r), dx = b[1][0] - b[0][0], dy = b[1][1] - b[0][1];
      var k = Math.max(1, Math.min(8, 0.5 / Math.max(dx / W, dy / H)));
      svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2));
    }
    choose(r.id);
  }
  aInput.addEventListener("input", aShow);
  aInput.addEventListener("focus", aShow);
  aInput.addEventListener("click", function () { if (aList.hidden) aShow(); });
  aInput.addEventListener("blur", function () { aSetOpen(false); });
  aToggle.addEventListener("mousedown", function (e) { e.preventDefault(); });
  aToggle.addEventListener("click", function () { if (aList.hidden) { if (document.activeElement === aInput) aShow(); else aInput.focus(); } else aSetOpen(false); });
  aClear.addEventListener("mousedown", function (e) { e.preventDefault(); });
  aClear.addEventListener("click", function () { aInput.value = ""; aInput.focus(); aShow(); });
  aInput.addEventListener("keydown", function (e) {
    if (aList.hidden) { if (e.key === "ArrowDown") { e.preventDefault(); aShow(); } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); aActive = Math.min(aMatches.length - 1, aActive + 1); aHighlight(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); aActive = aActive < 0 ? aMatches.length - 1 : Math.max(0, aActive - 1); aHighlight(); }
    else if (e.key === "Home" && aMatches.length) { e.preventDefault(); aActive = 0; aHighlight(); }
    else if (e.key === "End" && aMatches.length) { e.preventDefault(); aActive = aMatches.length - 1; aHighlight(); }
    else if (e.key === "Enter") { e.preventDefault(); aPick(aActive); }
    else if (e.key === "Escape") { e.preventDefault(); if (aInput.value) { aInput.value = ""; aShow(); } else { aSetOpen(false); aInput.blur(); } }
  });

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
    if (!confirm("Clear all " + index[current].t.toLowerCase() + " in " + places[current].n + " from your map?")) return;
    change(function (m) { Object.keys(m).forEach(function (r) { delete m[r]; }); });
  });

  // ---- Link from the World map's chooser ----
  var wanted = null, kindsIndex = null, kindsLoading = null;
  window.MyMapsRegions = {
    // Opens the Country tab on a place, if it has a map of its regions.
    open: function (key) {
      wanted = key;
      showTab("countries", false);
      if (index && places) { wanted = null; open(key); }
      window.scrollTo({ top: panels.countries.getBoundingClientRect().top + window.scrollY - 12, behavior: "smooth" });
    },
    kinds: function (cb) {
      // Kept apart from the Country tab's own list, which also needs places.json before it can be used.
      if (index) return cb(index);
      if (kindsIndex) return cb(kindsIndex);
      // One download at a time, however quickly countries are picked; a failed one can be tried again.
      kindsLoading = kindsLoading || fetch("data/regions/index.json").then(function (r) { if (!r.ok) throw r; return r.json(); })
        .then(function (i) { kindsIndex = i; return i; }, function (e) { kindsLoading = null; throw e; });
      kindsLoading.then(cb).catch(function () {});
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

  var fromHash = location.hash.slice(1), saved = get(TAB_KEY);
  showTab(panels[fromHash] ? fromHash : panels[saved] ? saved : "world", false);
})();

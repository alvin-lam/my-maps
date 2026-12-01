// Builds the maps for the Countries tab: one file per place with its states, provinces or regions.
//   data/regions/index.json   { key: { c: region count, t: what the regions are called } }
//   data/regions/<key>.json   TopoJSON, object "regions", id = Natural Earth adm1_code,
//                             properties { n: English name, l: local name when different }
// Source: Natural Earth 1:10m Admin 1 states and provinces (public domain), downloaded on first run.
// Run from this folder after build-map.mjs:  npm run build:regions
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import * as d3 from "d3-geo";
import * as topojsonClient from "topojson-client";
import { topology } from "topojson-server";
import { presimplify, simplify, quantile, sphericalTriangleArea } from "topojson-simplify";

const SRC = new URL("./source/ne_10m_admin_1_states_provinces.geojson", import.meta.url);
const URL_NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_1_states_provinces.geojson";
if (!existsSync(SRC)) {
  console.log("Downloading Natural Earth states and provinces…");
  const res = await fetch(URL_NE);
  if (!res.ok) throw new Error("Download failed: " + res.status);
  writeFileSync(SRC, Buffer.from(await res.arrayBuffer()));
}
const admin1 = JSON.parse(readFileSync(SRC)).features;

// The world map's places, so each region joins the place it lies in. This keeps overseas areas,
// such as French Guiana, out of the country map when the world map shows them as their own place.
const world = JSON.parse(readFileSync(new URL("../docs/data/world.json", import.meta.url)));
const places = JSON.parse(readFileSync(new URL("../docs/data/places.json", import.meta.url)));
const shapes = topojsonClient.feature(world, world.objects.places).features.map((f) => {
  const g = f.geometry, fix = (p) => (d3.geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? p.map((r) => r.slice().reverse()) : p);
  if (g.type === "Polygon") g.coordinates = fix(g.coordinates); else if (g.type === "MultiPolygon") g.coordinates = g.coordinates.map(fix);
  return { key: f.id, f, b: d3.geoBounds(f), c2: (places[f.id] || {}).c2 };
});
const inBox = (b, [x, y]) => y >= b[0][1] && y <= b[1][1] && (b[0][0] <= b[1][0] ? x >= b[0][0] && x <= b[1][0] : x >= b[0][0] || x <= b[1][0]);
const codes = new Set(shapes.map((s) => s.c2).filter(Boolean));
const byC3 = {}; for (const k in places) if (places[k].c3 && places[k].c2) byC3[places[k].c3] = places[k].c2;
function placeOf(region) {
  // A territory's regions can carry the parent's code (Bonaire is "NL"), but their ISO 3166-2 code names
  // the territory (NL-BQ1), so that code is used when it matches a place on the map.
  // Only codes ending in a digit are read this way, since "US-CA" is California, not Canada.
  // Natural Earth's own territory field (gu_a3, such as GLP for Guadeloupe) is used the same way.
  const sub = /^[A-Z]{2}-([A-Z]{2})\d+$/.exec(region.properties.iso_3166_2 || ""), gu = byC3[region.properties.gu_a3];
  const rb = d3.geoBounds(region), center = d3.geoCentroid(region);
  const c2 = sub && codes.has(sub[1]) ? sub[1] : gu || region.properties.iso_a2;
  const near = shapes.filter((s) => !(s.b[1][1] < rb[0][1] - 1 || s.b[0][1] > rb[1][1] + 1));
  // 1. A disputed area (such as Crimea) takes a region only when it holds the region's center.
  const disputed = near.find((s) => places[s.key] && places[s.key].note && inBox(s.b, center) && d3.geoContains(s.f, center));
  if (disputed) return disputed.key;
  // 2. Otherwise the region's own country, or a territory with no code of its own (such as the Canary Islands),
  //    whichever holds most of its corner points. A region's center can fall in the sea (a ring of islands),
  //    but its points lie on land; holding the center counts for half, since edge points can fall just outside
  //    a simplified coastline. A region never moves to a different country, so enclaves such as
  //    Guantánamo Bay or the UK's bases in Cyprus stay off other countries' maps.
  const pts = [];
  (function walk(c) { if (typeof c[0] === "number") pts.push(c); else c.forEach(walk); })(region.geometry.coordinates);
  const step = Math.max(1, Math.floor(pts.length / 60)), sample = pts.filter((_, i) => i % step === 0);
  let best = null, bestN = 0;
  for (const s of near) {
    if (!(s.c2 === c2 || (!s.c2 && !(places[s.key] && places[s.key].note)))) continue;
    let n = sample.filter((pt) => inBox(s.b, pt) && d3.geoContains(s.f, pt)).length;
    if (inBox(s.b, center) && d3.geoContains(s.f, center)) n += sample.length / 2;
    if (n > bestN || (n === bestN && n > 0 && s.c2 === c2)) { best = s; bestN = n; }
  }
  if (best) return best.key;
  // 3. Last, the country's own place, for small islands that simplified shapes miss. Overseas parts with
  //    their own place, such as French Guiana, already carry that place's code, so they are not added here.
  const same = shapes.filter((s) => s.c2 === c2);
  if (same.length === 1) return same[0].key;
  return null;
}

const groups = new Map();
for (const r of admin1) {
  if (!r.properties.name_en && !r.properties.name) continue; // empty placeholders in Natural Earth, with no area
  if (r.properties.name === "Svalbard") continue; // its own place on the world map, so not part of Norway's
  const key = placeOf(r);
  if (!key) continue;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(r);
}

function plural(t) {
  if (/[^aeiou]y$/i.test(t)) return t.slice(0, -1) + "ies";
  if (/(s|sh|ch|x)$/i.test(t)) return t + "es";
  return t + "s";
}
function kind(list) {
  const n = {};
  for (const r of list) { const t = (r.properties.type_en || "").split("|")[0].replace(/^(Metropolitan|Overseas|Autonomous|Administrative|Special|Statistical|Union) /i, "").trim(); if (t) n[t] = (n[t] || 0) + 1; }
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] / list.length >= 0.6 ? plural(top[0][0].toUpperCase() + top[0].slice(1)) : "Regions";
}

// Small countries: Natural Earth draws them with few points, and some of its divisions are out of date
// (Luxembourg shows 3 old districts instead of 12 cantons). Where geoBoundaries (www.geoboundaries.org)
// has at least as many first-level divisions, its sharper, more current shapes are used instead.
// Downloads are kept in scripts/source/geoboundaries/ (ignored by Git) and reused on later builds.
const SMALL_KM2 = 50000, EARTH_KM2 = 6371 * 6371;
const KIND = { LUX: "Cantons", GUM: "Villages", PRI: "Municipalities", MCO: "Wards" }; // where geoBoundaries' divisions differ in kind from Natural Earth's
const GB = new URL("./source/geoboundaries/", import.meta.url);
mkdirSync(GB, { recursive: true });
async function cached(name, url) {
  const f = new URL(name, GB);
  if (existsSync(f)) return JSON.parse(readFileSync(f));
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  const text = await r.text(); writeFileSync(f, text); return JSON.parse(text);
}
// Tidies geoBoundaries names: no ALL CAPS, no repeated "Canton", and a few spellings fixed.
const GB_NAMES = { "Saint Lawerence": "San Lawrenz", "Sant Julia de Loria": "Sant Julià de Lòria" };
function tidy(n) {
  n = String(n).trim();
  if (n === n.toUpperCase()) n = n.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase());
  n = n.replace(/^Canton /, "");
  return GB_NAMES[n] || n;
}
const rewind = (polys) => polys.map((p) => (d3.geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? p.map((r) => r.slice().reverse()) : p));
const sharper = new Map(), credits = [];
for (const s of shapes) {
  const p = places[s.key];
  if (!p || !p.c3 || p.note || d3.geoArea(s.f) * EARTH_KM2 > SMALL_KM2) continue;
  // Only places that are a whole country, not a territory split off one.
  if (Object.keys(places).filter((k) => places[k].c3 === p.c3).length > 1) continue;
  try {
    let meta = await cached(p.c3 + ".meta.json", "https://www.geoboundaries.org/api/current/gbOpen/" + p.c3 + "/ADM1/").catch(() => null);
    // Some territories, such as Guam, Monaco and Puerto Rico, have their divisions one level down.
    if (!meta || Number(meta.admUnitCount) < 2) meta = await cached(p.c3 + ".adm2.meta.json", "https://www.geoboundaries.org/api/current/gbOpen/" + p.c3 + "/ADM2/");
    const ne = (groups.get(s.key) || []).length;
    if (!(Number(meta.admUnitCount) >= Math.max(2, ne))) continue;
    // Only licenses that let the site publish the result with a credit line: public domain, CC0, CC BY and ODbL.
    // Share-alike and other custom licenses are skipped, and those countries keep Natural Earth's shapes.
    if (!/^(Public Domain|CC0|Creative Commons Attribution [0-9]|Creative Commons Attribution 4\.0|Open Data Commons Open Database)/i.test(meta.boundaryLicense) || /ShareAlike/i.test(meta.boundaryLicense)) continue;
    const gj = await cached(p.c3 + (meta.boundaryType === "ADM2" ? ".adm2" : "") + ".geojson", meta.simplifiedGeometryGeoJSON);
    const feats = gj.features.filter((f) => f.geometry).map((f, i) => {
      const g = f.geometry, polys = rewind(g.type === "Polygon" ? [g.coordinates] : g.coordinates);
      const id = "gb-" + (f.properties.shapeISO || f.properties.shapeName || i).toString().replace(/\s+/g, "-");
      return { type: "Feature", id, properties: { n: tidy(f.properties.shapeName) }, geometry: { type: "MultiPolygon", coordinates: polys } };
    });
    if (feats.length < 2) continue;
    sharper.set(s.key, { feats, kind: KIND[p.c3] });
    credits.push(p.n + " (" + meta.boundaryLicense + ", " + (meta.boundarySource || "geoBoundaries") + ")");
  } catch (e) { console.warn("geoBoundaries skipped for " + p.n + ": " + e.message); }
}
for (const key of sharper.keys()) if (!groups.has(key)) groups.set(key, []);

// Official names where Natural Earth's are wrong or out of date, keyed by Natural Earth's adm1_code.
// Hong Kong: the 18 District Council districts, as named by the Hong Kong government.
const FIX = {
  "HKG-5153": ["Central and Western", "中西區"], "HKG-5154": ["Wan Chai", "灣仔區"], "HKG-5155": ["Eastern", "東區"],
  "HKG-5156": ["Southern", "南區"], "HKG-5157": ["Yau Tsim Mong", "油尖旺區"], "HKG-5159": ["Sham Shui Po", "深水埗區"],
  "HKG-5158": ["Kowloon City", "九龍城區"], "HKG-5160": ["Wong Tai Sin", "黃大仙區"], "HKG-5161": ["Kwun Tong", "觀塘區"],
  "HKG-5164": ["Kwai Tsing", "葵青區"], "HKG-5165": ["Tsuen Wan", "荃灣區"], "HKG-5166": ["Tuen Mun", "屯門區"],
  "HKG-5167": ["Yuen Long", "元朗區"], "HKG-5168": ["North", "北區"], "HKG-5169": ["Tai Po", "大埔區"],
  "HKG-5163": ["Sha Tin", "沙田區"], "HKG-5162": ["Sai Kung", "西貢區"], "HKG-5170": ["Islands", "離島區"]
};
const KIND_BY_KEY = { "344": "Districts", "x-Canary Islands": "Provinces" };

const OUT = new URL("../docs/data/regions/", import.meta.url);
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const index = {};
let total = 0;
for (const [key, list] of groups) {
  const gb = sharper.get(key);
  if (!gb && list.length < 2) continue;
  const seen = new Set();
  const fc = gb ? { type: "FeatureCollection", features: gb.feats } : { type: "FeatureCollection", features: list.filter((r) => !seen.has(r.properties.adm1_code) && seen.add(r.properties.adm1_code)).map((r) => {
    const p = r.properties, fix = FIX[p.adm1_code], n = fix ? fix[0] : p.name_en || p.name, props = { n };
    if (fix) props.l = fix[1]; else if (p.name && p.name !== n) props.l = p.name;
    return { type: "Feature", id: p.adm1_code, properties: props, geometry: r.geometry };
  }) };
  let topo = topology({ regions: fc });
  topo = presimplify(topo, sphericalTriangleArea);
  const points = topo.arcs.reduce((s, a) => s + a.length, 0);
  topo = simplify(topo, quantile(topo, Math.min(1, 9000 / points)));
  topo = topojsonClient.quantize(topo, 1e4);
  const s = JSON.stringify(topo);
  writeFileSync(new URL(key + ".json", OUT), s);
  total += Buffer.byteLength(s);
  index[key] = { c: fc.features.length, t: KIND_BY_KEY[key] || (gb && gb.kind) || (list.length ? kind(list) : "Regions") };
}
writeFileSync(new URL("index.json", OUT), JSON.stringify(index));
writeFileSync(new URL("../docs/data/regions/SOURCES.txt", import.meta.url), "Region maps: Natural Earth 1:10m Admin 1 (public domain), except these small countries, which use geoBoundaries (www.geoboundaries.org; Runfola et al. 2020, PLOS ONE 15(4): e0231866) under the license shown. The files for countries marked ODbL are available under the Open Database License 1.0.\n" + credits.sort().map((c) => "- " + c).join("\n") + "\n");
console.log(`${sharper.size} small countries from geoBoundaries`);
console.log(`${Object.keys(index).length} places with regions, ${(total / 1024 / 1024).toFixed(1)} MB in all`);

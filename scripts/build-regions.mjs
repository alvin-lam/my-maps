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
function placeOf(region) {
  const pt = d3.geoCentroid(region), c2 = region.properties.iso_a2;
  const hits = shapes.filter((s) => inBox(s.b, pt) && d3.geoContains(s.f, pt));
  if (hits.length) return (hits.find((s) => s.c2 === c2) || hits[0]).key;
  // A centroid in the sea, such as a ring of islands: fall back to the country code.
  const same = shapes.filter((s) => s.c2 === c2);
  return same.length === 1 ? same[0].key : null;
}

const groups = new Map();
for (const r of admin1) {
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

const OUT = new URL("../docs/data/regions/", import.meta.url);
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const index = {};
let total = 0;
for (const [key, list] of groups) {
  if (list.length < 2) continue;
  const seen = new Set();
  const fc = { type: "FeatureCollection", features: list.filter((r) => !seen.has(r.properties.adm1_code) && seen.add(r.properties.adm1_code)).map((r) => {
    const p = r.properties, n = p.name_en || p.name, props = { n };
    if (p.name && p.name !== n) props.l = p.name;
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
  index[key] = { c: fc.features.length, t: kind(list) };
}
writeFileSync(new URL("index.json", OUT), JSON.stringify(index));
console.log(`${Object.keys(index).length} places with regions, ${(total / 1024 / 1024).toFixed(1)} MB in all`);

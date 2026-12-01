// Builds data/lakes.json: the world's large lakes, drawn over the land on every map so that bodies of water
// such as the Great Lakes separate the countries around them. Source: Natural Earth 1:10m lakes (public domain),
// downloaded into scripts/source/ on first run (Git ignores it).
// Run from this folder:  npm run build:lakes
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import * as d3 from "d3-geo";
import * as topojsonClient from "topojson-client";
import { topology } from "topojson-server";
import { presimplify, simplify, quantile, sphericalTriangleArea } from "topojson-simplify";

const SRC = new URL("./source/ne_10m_lakes.geojson", import.meta.url);
if (!existsSync(SRC)) {
  console.log("Downloading Natural Earth lakes…");
  const r = await fetch("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_lakes.geojson");
  if (!r.ok) throw new Error("Download failed: " + r.status);
  writeFileSync(SRC, Buffer.from(await r.arrayBuffer()));
}
// Natural Earth ranks lakes by size and importance, 0 the largest. Rank 4 and above keeps about 180 lakes.
const MAX_RANK = Number(process.env.LAKE_RANK || 4);
const lakes = JSON.parse(readFileSync(SRC)).features
  .filter((f) => f.geometry && f.properties.scalerank <= MAX_RANK && f.properties.featurecla !== "Reservoir" || (f.geometry && f.properties.scalerank <= 1))
  .map((f, i) => ({ type: "Feature", id: i, properties: { n: f.properties.name || "" }, geometry: f.geometry }));
let topo = topology({ lakes: { type: "FeatureCollection", features: lakes } });
topo = presimplify(topo, sphericalTriangleArea);
topo = simplify(topo, quantile(topo, Number(process.env.KEEP || 0.25)));
topo = topojsonClient.quantize(topo, 1e5);
const s = JSON.stringify(topo);
writeFileSync(new URL("../docs/data/lakes.json", import.meta.url), s);
console.log(`${lakes.length} lakes, lakes.json ${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`);

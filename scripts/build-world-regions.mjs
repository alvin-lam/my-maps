// Builds data/world-regions.json for the Region tab: the continents, following the UN M49 groupings, from Unicode CLDR,
// each with the keys of the places on the world map that belong to it.
// Run from this folder after build-map.mjs:  npm run build:world-regions
import { readFileSync, writeFileSync } from "node:fs";
import * as d3 from "d3-geo";
import * as topojsonClient from "topojson-client";

const require = (p) => JSON.parse(readFileSync(new URL(import.meta.resolve(p))));
const contain = require("cldr-core/supplemental/territoryContainment.json").supplemental.territoryContainment;
const en = require("cldr-localenames-full/main/en/territories.json").main.en.localeDisplayNames.territories;
const places = JSON.parse(readFileSync(new URL("../docs/data/places.json", import.meta.url)));
const world = JSON.parse(readFileSync(new URL("../docs/data/world.json", import.meta.url)));

// Every two-letter code under a group, following nested groups down.
const kids = (id) => (contain[id] && contain[id]._contains) || [];
function codesIn(id) { return kids(id).flatMap((c) => (/^\d{3}$/.test(c) || c === "QO" ? codesIn(c) : [c])); }

// Places with no code, such as disputed areas, join the group of the nearest place that has one.
const centroid = {};
for (const f of topojsonClient.feature(world, world.objects.places).features) centroid[f.id] = d3.geoCentroid(f);
const coded = Object.keys(places).filter((k) => places[k].c2);
const codeOf = (k) => places[k].c2 || places[coded.reduce((a, b) => (d3.geoDistance(centroid[k], centroid[b]) < d3.geoDistance(centroid[k], centroid[a]) ? b : a))].c2;
const code = Object.fromEntries(Object.keys(places).map((k) => [k, codeOf(k)]));

// The 6 continents, each followed by its UN M49 subregions (UN names, which differ from CLDR's in places).
// "p" names the continent a subregion belongs to, so the Region tab can group them.
const NAMES = { "035": "South-eastern Asia", "053": "Australia and New Zealand", "057": "Micronesia" };
const TREE = [
  ["002", ["015", "202", "014", "017", "018", "011"]],
  ["003", ["021", "013", "029"]],
  ["005", []],
  ["142", ["143", "030", "035", "034", "145"]],
  ["150", ["151", "154", "039", "155"]],
  ["009", ["053", "054", "057", "061"]]
];
const out = [];
for (const [cont, subs] of TREE) {
  for (const id of [cont].concat(subs)) {
    const set = new Set(codesIn(id));
    const keys = Object.keys(places).filter((k) => set.has(code[k]));
    if (keys.length) out.push(id === cont ? { id, n: NAMES[id] || en[id], g: "Continents", k: keys } : { id, n: NAMES[id] || en[id], g: "Subregions", p: cont, k: keys });
  }
}
writeFileSync(new URL("../docs/data/world-regions.json", import.meta.url), JSON.stringify(out));
console.log(out.map((r) => `${r.n} ${r.k.length}`).join(", "));

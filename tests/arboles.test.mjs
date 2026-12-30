import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CityMap } from '../src/city.js';
for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) test(`${id}: ningún árbol invade la calzada`, () => {
  const file = (p) => fs.readFileSync(new URL('../public/' + p, import.meta.url)), m = new CityMap(id, JSON.parse(file(`planos/${id}.json`))), b = file(`tracks/${id}.glb`), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), bad = J.scenes[0].extras.trees.filter((t) => t[0] < m.hill.edge - 2 && m.vias.edge(t[0], t[2]) < 1.85);
  assert.deepEqual(bad.map((t) => [Math.round(t[0]), Math.round(t[2])]), []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../public/hbnf-holes/studio/studio.js', import.meta.url), 'utf8');
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const planner = cut('  function mxy(', '  function nf(') + cut('  var WALK = ', '  function lightPlan()');
const make = new Function('GEO', 'TI', planner + ';return {mkDist,lightGroups,solveTwo,mxy};');
const { mkDist, lightGroups, solveTwo } = make(null, {});
const at = (name, kind, x, y) => ({ name, kind, pos: [33.698 + y / 111320, -118.008 + x / (111320 * Math.cos(33.698 * Math.PI / 180))] });

test('same-number pads and neighbouring spots stay with one person, areas do not interleave', () => {
  const pts = [at('15 main', 'pad', 0, 0), at('15 short', 'pad', 45, 0), at('18 main', 'pad', -60, 60), at('Basket 6', 'bsk', -70, 70),
    at('Basket 17', 'bsk', -70, 20), at('Practice 1', 'bsk', 150, 110), at('Practice 2', 'bsk', 150, 90), at('Basket 11', 'bsk', 60, -80), at('Basket 10', 'bsk', 140, -80)];
  const D = mkDist([[33.698 + 100 / 111320, -118.008 + 170 / 92600]].concat(pts.map((p) => p.pos)), null);
  const two = solveTwo(pts, D);
  const who = (n) => two[0].includes(pts.findIndex((p) => p.name === n) + 1) ? 0 : 1;
  assert.equal(two[0].length + two[1].length, pts.length);
  for (const [a, b] of [['15 main', '15 short'], ['18 main', 'Basket 6'], ['Practice 1', 'Practice 2']]) assert.equal(who(a), who(b), a + ' / ' + b);
  assert.ok(lightGroups(pts).length < pts.length);
});

test('owner pins override mapped nodes; documents carry no inline script and no leg distances', () => {
  assert.match(src, /return ppos\(p\.id\) \? null : \(PN\[p\.id\] \|\| null\)/);
  assert.doesNotMatch(cut('  function printDoc(', '  function typedName('), /<script/);
  assert.doesNotMatch(cut('  function guideRows(', '  function actBtn('), /ft/i);
});

test('no two functions in the builder share a name', () => {
  const names = [...src.matchAll(/^  function (\w+)\(/gm)].map((m) => m[1]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

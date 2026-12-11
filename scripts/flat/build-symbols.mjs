// Builds the flat maps' starter symbols (D381) from Maki (Mapbox, CC0) and Temaki (Rapid editor, CC0):
//   cd <scratch> && npm pack @mapbox/maki @rapideditor/temaki && mkdir maki temaki &&
//   tar -xzf mapbox-maki-*.tgz -C maki && tar -xzf rapideditor-temaki-*.tgz -C temaki
//   node scripts/flat/build-symbols.mjs <scratch>
// Writes src/render-engine/flat-symbols-data.ts: each symbol's id, name, source and SVG markup (15 × 15).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
const SKIP = new Set(['circle-stroked', 'marker-stroked', 'square-stroked', 'star-stroked', 'triangle-stroked', 'wheelchair', 'mobile-phone', 'charging-station', 'defibrillator', 'elevator', 'emergency-phone', 'arrow', 'karaoke', 'gaming', 'scooter', 'snowmobile', 'skateboard', 'table-tennis', 'bank-JP']);
const TEMAKI = ['anchor_medal', 'archery', 'army_tent', 'barn', 'boat', 'bunker', 'buoy', 'cabin', 'campfire', 'crane', 'domed_tower', 'fountain', 'gate', 'hut', 'lock', 'mineshaft_profile', 'obelisk', 'pier_fixed', 'ruins', 'sailboat', 'silo', 'statue', 'tents', 'tower', 'tree_broadleaved', 'tree_needleleaved', 'tree_palm', 'tree_leafless', 'tree_row', 'tree_stump', 'wall', 'water_tower', 'well_pump_manual', 'windmill', 'cliff_falling_rocks', 'island_trees_building', 'islet_tree'];
const nameOf = (id) => { const s = id.replace(/[-_]/g, ' ').replace(/\balt1\b/, '(other)').trim(); return s[0].toUpperCase() + s.slice(1); };
const inner = (svg) => svg.replace(/<\?xml[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s*id="[^"]*"/g, '').replace(/&#xA;|&#x9;/g, ' ').replace(/\s+/g, ' ').trim();
const vbOf = (svg) => (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '0 0 15 15');
const out = [];
for (const f of readdirSync(join(dir, 'maki/package/icons')).sort()) {
  const id = f.replace(/\.svg$/, '');
  if (/-JP$/.test(id) || SKIP.has(id)) continue;
  const svg = readFileSync(join(dir, 'maki/package/icons', f), 'utf8');
  out.push({ id, name: nameOf(id), source: 'Maki', vb: vbOf(svg), svg: inner(svg) });
}
for (const id of TEMAKI) {
  const svg = readFileSync(join(dir, 'temaki/package/icons', `${id}.svg`), 'utf8');
  const sid = out.some((s) => s.id === id.replace(/_/g, '-')) ? `${id.replace(/_/g, '-')}-2` : id.replace(/_/g, '-');
  out.push({ id: sid, name: nameOf(id), source: 'Temaki', vb: vbOf(svg), svg: inner(svg) });
}
const head = `// The flat maps' starter symbols (D381), made by scripts/flat/build-symbols.mjs: Maki (Mapbox, CC0 1.0) and Temaki\n// (Rapid editor, CC0 1.0). Each: its id (its meaning), its name, where it is from, its SVG markup.\n/* eslint-disable */\nexport interface SymbolDef { id: string; name: string; source: 'Maki' | 'Temaki'; vb: string; svg: string }\n`;
writeFileSync('src/render-engine/flat-symbols-data.ts', `${head}export const SYMBOL_DATA: SymbolDef[] = ${JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{')};\n`);
console.log(out.length, 'symbols');

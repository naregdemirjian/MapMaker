// Bends a rivers-app.ts output: node bend.ts in.json out.json [bends json]
import { readFileSync, writeFileSync } from 'node:fs';
const { withBends } = await import('/home/user/MapMaker/src/terrain/river-bends.ts');
const [inp, out, b] = process.argv.slice(2);
const r = JSON.parse(readFileSync(inp, 'utf8'));
const t0 = performance.now();
const w = withBends({ lines: { type: 'MultiLineString', coordinates: r.lines }, ranks: r.ranks, flows: r.flows ?? undefined }, 6371, b ? JSON.parse(b) : undefined);
const pts = w.lines.coordinates.reduce((s: number, l: any[]) => s + l.length, 0), before = r.lines.reduce((s: number, l: any[]) => s + l.length, 0);
console.log(`points ${before} -> ${pts} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
writeFileSync(out, JSON.stringify({ lines: w.lines.coordinates, ranks: w.ranks }));

// All of the kept checks of the border moves, in parts side by side, each with a line when it is done (D9015); what
// measures time (the pace) at the end, alone. After a build; best in a snapshot of its own (CLAUDE.md, "The routine").
//   node e2e/border-all.mjs                    everything, three at a time (about half an hour)
//   node e2e/border-all.mjs --only=yard,old    some of: types suite ui views films looks yard old new no-pace full pace (or one part of them: yard-1-2)
//   ... --at=4                                 so many at a time
// The logs: e2e/output/border-all/<name>.log. At the end: the yardstick's table over all its parts, and what failed.
import { spawn } from 'node:child_process';
import { mkdirSync, openSync, closeSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'e2e', 'output', 'border-all');
mkdirSync(out, { recursive: true });
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const wanted = arg('only')?.split(','), at = Number(arg('at') ?? 3);
const node = (...a) => [process.execPath, ['--disable-warning=ExperimentalWarning', ...a]];
const jobs = [];
const add = (group, name, [cmd, args], alone = false) => { if (!wanted || wanted.includes(group) || wanted.includes(name)) jobs.push({ group, name, cmd, args, alone }); };
/** The yardstick in nine: its named scenarios in three shares, then those by lot, fifty each. */
const yard = (group, ...how) => {
  for (let k = 1; k <= 3; k++) add(group, `${group}-1-${k}`, node('e2e/border-moves.e2e.ts', ...how, '--part=1/7', `--share=${k}/3`));
  for (let k = 2; k <= 7; k++) add(group, `${group}-${k}`, node('e2e/border-moves.e2e.ts', ...how, `--part=${k}/7`));
};
yard('yard');
yard('full', '--full');
for (const p of ['hand', 'map', 'films']) add('ui', `ui-${p}`, node('e2e/border-moves-ui.e2e.ts', `--part=${p}`));
for (const p of ['flat', 'globe']) add('views', `views-${p}`, node('e2e/border-views.e2e.ts', `--part=${p}`));
for (let k = 1; k <= 4; k++) add('suite', `suite-${k}`, node('--test', '--test-concurrency=1', `--test-shard=${k}/4`, 'test/**/*.test.ts'));
yard('old', '--old');
yard('new', '--new');
yard('no-pace', '--new', '--no-pace');
add('films', 'films', node('e2e/border-films.e2e.ts'));
for (let k = 1; k <= 7; k++) add('looks', `looks-${k}`, node('e2e/border-looks.e2e.ts', `--part=${k}/7`));
add('types', 'types', ['npx', ['tsc', '-p', 'tsconfig.json']]);
add('pace', 'pace', node('e2e/border-pace.e2e.ts'), true);

const started = Date.now(), failed = [];
const run = (j) => new Promise((done) => {
  const t0 = Date.now(), fd = openSync(join(out, `${j.name}.log`), 'w');
  const p = spawn(j.cmd, j.args, { cwd: root, stdio: ['ignore', fd, fd] });
  p.on('exit', (code) => { closeSync(fd); if (code) failed.push(j.name); console.log(`${code ? 'FAILED' : 'ok    '} ${j.name} (${Math.round((Date.now() - t0) / 1000)} s)`); done(); });
});
const queue = jobs.filter((j) => !j.alone);
await Promise.all(Array.from({ length: at }, async () => { for (let j = queue.shift(); j; j = queue.shift()) await run(j); }));
for (const j of jobs.filter((x) => x.alone)) await run(j);

// The yardstick's table, over all its parts.
for (const [group, name] of [['yard', 'border-moves'], ['full', 'border-moves-full']]) {
  if (!jobs.some((j) => j.group === group)) continue;
  const rows = ['1-1', '1-2', '1-3', '2', '3', '4', '5', '6', '7'].flatMap((k) => { const f = join(root, 'e2e', 'output', `${name}-${k}`, 'score.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).rows : []; });
  const n = (k, mark) => rows.filter((r) => r.rules[k] === mark).length;
  console.log(`\n${group}: ${rows.length} scenarios; broken / kept / not judged, rules 1 to 8: ${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `${k + 1}: ${n(k, 'broken')}/${n(k, 'ok')}/${n(k, 'na')}`).join('  ')}`);
}
console.log(`\n${failed.length ? `FAILED: ${failed.join(', ')}` : 'All passed'}, ${Math.round((Date.now() - started) / 1000)} s.`);
process.exit(failed.length ? 1 : 0);

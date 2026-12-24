// (D609, words-153) The star map's screen's top bar arranged as the main screen's: menus at the left, the project's
// name at the right. (Read from the sources: the commands' module needs the app's store.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('star screen bar (D609): its menus are the main commands; no brand word; the project at the right', () => {
  const cmds = read('src/ui/commands.ts');
  const star = /export const STAR_MENUS[^=]*=\s*\[([\s\S]*?)\n\];/.exec(cmds)?.[1] ?? '';
  const ids = [...star.matchAll(/items: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])).filter((id) => id !== '-');
  assert.ok(ids.includes('versions') && ids.includes('health') && ids.includes('projects') && ids.includes('settings'), `the bar's old ☰ lines are in its menus: ${ids}`);
  // ('saved-views' is the views the user saved, a line each, D682.)
  for (const id of ids.filter((x) => x !== 'saved-views')) assert.match(cmds, new RegExp(`\\{ id: '${id}', name:`), `${id} is a command of the main menus`);
  const bar = read('src/ui/star/StarPanels.tsx');
  const header = /<header className="topbar[^"]*"[^>]*>([\s\S]*?)<\/header>/.exec(bar)?.[1] ?? ''; // (D6017: the bar is measured, so its tag has a `ref` too)
  assert.ok(header.includes('<MenuBar menus={STAR_MENUS} />'), 'the menus');
  assert.ok(!header.includes('className="brand"'), 'no "Map Maker" word');
  assert.ok(!header.includes('top-menu'), 'no ☰ of its own');
  const last = header.trim().split('\n').slice(-2);
  assert.ok(last[0].includes('project-name') && last[1].includes('<SideSwitch />'), 'the project at the right, and after it the switch of Work and Plan (D666)');
});

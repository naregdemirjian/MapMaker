// The interface's small sets (D663, the tidy-up): every rule of both style sheets is made of five text sizes, two
// weights, one ruler of room, two corners, two shadows and the named colours. A new style that needs another value is
// to be drawn with the nearest one; a colour that stands for something in a picture gets a name in :root.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const SHEETS = ['src/ui/styles.css', 'src/ui/star/star.css'];

interface Decl { sheet: string; line: number; selector: string; prop: string; value: string }

/** Every declaration of a sheet with its rule and line (comments left out, `:root` and `@font-face` left out). */
function declarations(sheet: string): Decl[] {
  const css = readFileSync(sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const out: Decl[] = [], stack: string[] = [];
  let from = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]!;
    if (ch !== '{' && ch !== '}' && ch !== ';') continue;
    const text = css.slice(from, i).trim();
    from = i + 1;
    if (ch === '{') { stack.push(text); continue; }
    const m = /^([a-z-]+)\s*:\s*([\s\S]+)$/.exec(text);
    const selector = stack.join(' ');
    if (m && !selector.startsWith(':root') && !selector.startsWith('@font-face')) out.push({ sheet, line: css.slice(0, i).split('\n').length, selector, prop: m[1]!, value: m[2]!.replace(/\s*!important$/, '').trim() });
    if (ch === '}') stack.pop();
  }
  return out;
}
const all = SHEETS.flatMap(declarations);
const say = (d: Decl) => `${d.sheet}:${d.line} ${d.selector.slice(0, 70)} { ${d.prop}: ${d.value.slice(0, 90)} }`;
const wrong = (list: Decl[]) => assert.deepEqual(list.map(say), []);
/** Whether every length in px of a value is one of the ruler's steps (sums and the window's own measures are let be). */
const onRuler = (v: string, steps: number[]) => /calc|env\(|var\(/.test(v) || (v.match(/-?[\d.]+px/g) ?? []).every((t) => steps.includes(Math.abs(parseFloat(t))));

test('the sheets are read whole', () => { assert.ok(all.length > 5000, `${all.length} declarations`); });

test('five text sizes, two weights', () => {
  wrong(all.filter((d) => d.prop === 'font-size' && !/^(11|12|13|15|20)px$|^inherit$/.test(d.value)));
  wrong(all.filter((d) => d.prop === 'font-weight' && !/^(400|600|inherit)$/.test(d.value)));
  wrong(all.filter((d) => d.prop === 'font' && d.value !== 'inherit'));
});

test('one ruler of room: 2, 4, 8, 12, 16, 24, 32', () => {
  // (Buttons joined in one box share their line: -1 px.)
  const joined = (d: Decl) => /-1px/.test(d.value) && /^\.(seg|hud-buttons|flat-options\.side \.seg)\b/.test(d.selector);
  wrong(all.filter((d) => /^(padding|margin)(-|$)|^(row-|column-)?gap$/.test(d.prop) && !joined(d) && !onRuler(d.value, [0, 2, 4, 8, 12, 16, 24, 32])));
});

test('two corners: 3 for controls, 6 for windows and cards', () => {
  wrong(all.filter((d) => /radius$/.test(d.prop) && !/%/.test(d.value) && !onRuler(d.value, [0, 3, 6, 999])));
});

test('two shadows, and rings and edges drawn as shadows', () => {
  wrong(all.filter((d) => d.prop === 'box-shadow' && !d.value.split(/,(?![^(]*\))/).every((s) => /^(none|var\(--shadow(-small)?\)|inset .+|0 0 0 \d+px .+|0 0 8px (4px )?(currentColor|var\(--bg\))|-?\d+px 0 0 0 .+)$/.test(s.trim()))));
});

test('every colour by its name', () => {
  wrong(all.filter((d) => /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(d.value) && !d.prop.startsWith('--')));
  // … and every name used exists.
  const named = new Set([...SHEETS.map((s) => readFileSync(s, 'utf8')).join('\n').matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  // Set by the code on the element itself, not in the sheets.
  const byCode = new Set(['--lw', '--rw', '--bh', '--options-over', '--modal-max', '--railw', '--land-at']);
  wrong(all.filter((d) => [...d.value.matchAll(/var\((--[a-z0-9-]+)/g)].some((m) => !named.has(m[1]!) && !byCode.has(m[1]!))));
});

test('icons are drawn (components/Icon.tsx), not typed', () => {
  // Kept: the arrow some names end in, drawn by `signed`; the Story line's folds, drawn in its picture; words about ✓.
  const kept = /↗[`',]|endsWith\(' ↗'\)|<\/title>\{down \?|<\/title>▾<\/text>|title="✓/;
  const files = readdirSync('src/ui', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'));
  const typed: string[] = [];
  for (const f of files) {
    const text = readFileSync(`src/ui/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
    text.split('\n').forEach((l, i) => { const code = l.replace(/(^|\s)\/\/.*$/, ''); if (/[▾▸▴◂▼▶◀✕✖✎☰≡⋯⋮🔒🔓👁⚙↗✓✔★☆🗑]/u.test(code) && !kept.test(code)) typed.push(`${f}:${i + 1} ${code.trim().slice(0, 80)}`); });
  }
  assert.deepEqual(typed, []);
});

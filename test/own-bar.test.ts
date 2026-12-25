// (D5003) The bar of a solar system of the user's own (+ Star, + Planet, + Moon) stands clear of the ≡ and the magnifier
// beside it. It once lay under both: a wrapper put round it (D666) took it out of reach of the rules that set it aside.
// (Read from the sources: where things stand is said in the style sheet, what stands in what in the map's view.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
/** What the last rule with this very selector (alone or among others) says of a property, in px. */
const px = (selector: string, prop: string): number => {
  let out = NaN;
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1]!.split(/,(?![^(]*\))/).some((s) => s.trim() === selector)) continue;
    const v = new RegExp(`(?:^|;)\\s*${prop}:\\s*(-?[\\d.]+)px`).exec(m[2]!);
    if (v) out = Number(v[1]);
  }
  assert.ok(Number.isFinite(out), `no ${prop} for ${selector}`);
  return out;
};

test('the ≡, the magnifier and the bar beside each other, none over another (D5003)', () => {
  const view = read('src/ui/components/SpaceView.tsx'), at = [view.indexOf('<QuietMenu>'), view.indexOf('{!bare && !quiet && finder}'), view.indexOf('<OwnBar ')];
  assert.ok(at.every((i) => i > 0) && at[0]! < at[1]! && at[1]! < at[2]!, 'in this order on the map');
  // (The bar lies in this wrapper, that Plan mode hides. Another wrapper needs its own words in the rule.)
  assert.match(view, /<div className="on-map plan-away"><OwnBar /);
  assert.match(css, /\.on-map \{ display: contents; \}/);
  const menu = px('.quiet-menu', 'left') + px('.quiet-toggle', 'width');
  const glass = px('.map-wrap > .space-find.folded', 'left');
  assert.ok(glass >= menu, `the magnifier begins at ${glass}, the ≡ ends at ${menu}`);
  const found = glass + px('.space-find.folded:not(:focus-within):not(.has-text) input', 'width');
  for (const bar of ['.galaxy-bar', '.on-map > .galaxy-bar']) {
    assert.ok(px(`.quiet-menu ~ .space-find ~ ${bar}`, 'left') >= found, `${bar} after the magnifier, that ends at ${found}`);
    assert.ok(px(`.quiet-menu ~ ${bar}`, 'left') >= menu, `${bar} after the ≡, that ends at ${menu}`);
  }
});

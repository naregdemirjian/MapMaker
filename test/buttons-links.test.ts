// (D608, words-155) Actions are buttons, links only jumps: in Properties, the lists and the star map's inspector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const files = ['src/ui/panels/Properties.tsx', 'src/ui/panels/Lists.tsx', 'src/ui/components/Links.tsx', 'src/ui/components/OwnSystem.tsx', 'src/ui/star/StarInspector.tsx'];
const source = files.map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
/** The class of the button with this test id. */
const classOf = (id: string) => {
  const at = source.indexOf(`data-testid="${id}"`);
  assert.ok(at > 0, `no ${id}`);
  const open = source.lastIndexOf('<button', at);
  return /className="([^"]*)"/.exec(source.slice(open, at))?.[1] ?? '';
};

test('buttons and links (D608): what changes something is a button; what goes somewhere stays a link', () => {
  for (const id of ['map-link-change', 'map-link-unlink', 'map-link-place', 'thing-map-create', 'thing-map-attach', 'own-body-change', 'entity-changes-all', 'open-galaxy-studio', 'shape-terrain', 'planet-land-open', 'open-planet-studio', 'star-select-near', 'bulk-new-group']) {
    assert.match(classOf(id), /\bsmall\b/, `${id} is an action: a button`);
  }
  for (const id of ['map-link-open', 'map-setup-in-studio', 'held-land-go', 'prop-back', 'own-list-to-studio', 'quick-start-history']) {
    assert.match(classOf(id), /\blink\b/, `${id} goes somewhere: a link`);
  }
});

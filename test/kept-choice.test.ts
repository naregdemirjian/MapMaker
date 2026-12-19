// (journeys-17) A chosen country, person, event or group stays chosen when another map is viewed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptAcrossMaps } from '../src/ui/kept-choice.ts';

test('the chosen thing of the whole project is kept across maps; one map\'s own is not', () => {
  const rows: Record<string, Set<string>> = { entity: new Set(['france']), event: new Set(['war']), entity_group: new Set(['allies']) };
  const w = { get: (table: string, id: string) => (rows[table]?.has(id) ? { id } : undefined) } as unknown as Parameters<typeof keptAcrossMaps>[0];
  assert.deepEqual(keptAcrossMaps(w, { kind: 'entity', id: 'france' }), { kind: 'entity', id: 'france' });
  assert.deepEqual(keptAcrossMaps(w, { kind: 'event', id: 'war' }), { kind: 'event', id: 'war' });
  assert.deepEqual(keptAcrossMaps(w, { kind: 'group', id: 'allies' }), { kind: 'group', id: 'allies' });
  // Gone meanwhile, or of one map only (a road on a city map, a star, a river): dropped.
  assert.equal(keptAcrossMaps(w, { kind: 'entity', id: 'gone' }), null);
  assert.equal(keptAcrossMaps(w, { kind: 'flat', id: 'road' }), null);
  assert.equal(keptAcrossMaps(w, { kind: 'star', id: 3 }), null);
  assert.equal(keptAcrossMaps(w, null), null);
});

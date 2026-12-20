// The shared library (D646): packs every project sees, in a folder beside the projects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SharedLibrary } from '../src/server/library.ts';

test('packs saved, listed with what they hold and their starts, read back; a name again writes over; bad names refused', () => {
  const root = mkdtempSync(join(tmpdir(), 'mm-lib-'));
  try {
    const lib = new SharedLibrary(root);
    assert.deepEqual(lib.list(), []);
    const pack = { kind: 'mapmaker-pack', version: 2, name: 'Towns', kinds: [{ block: 'road', id: 'a', name: 'A', settings: {} }], saved: [{ block: 'start', id: 'harbour', name: 'Harbour', props: { w: 3000, h: 2000, n: 5 } }, { block: 'stamp', id: 's', name: 'S', props: {} }], files: [{ name: '0123456789abcdef01234567.png', data: 'AA==' }] };
    const { file } = lib.save(' My/ towns! ', JSON.stringify(pack));
    assert.equal(file, 'My towns.mapmakerpack.json');
    const [p] = lib.list();
    assert.deepEqual([p.name, p.kinds, p.saved, p.files, p.starts], ['Towns', 1, { start: 1, stamp: 1 }, 1, [{ id: 'harbour', name: 'Harbour', w: 3000, h: 2000 }]]);
    assert.equal(JSON.parse(lib.read(file)).name, 'Towns');
    lib.save('My towns', JSON.stringify({ ...pack, name: 'Towns 2', saved: [] }));
    assert.equal(lib.list().length, 1);
    assert.equal(lib.list()[0].name, 'Towns 2');
    // A pack dropped in by hand shows; a file that is not one is marked.
    writeFileSync(join(lib.dir, 'broken.mapmakerpack.json'), '{ not json');
    assert.equal(lib.list().find((x) => x.file === 'broken.mapmakerpack.json')!.bad, true);
    assert.throws(() => lib.save('x', '{"kind":"other"}'), /not a pack/);
    assert.throws(() => lib.read('../secret.mapmakerpack.json'), /Bad pack name/);
    assert.throws(() => lib.read('gone.mapmakerpack.json'), /no longer/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

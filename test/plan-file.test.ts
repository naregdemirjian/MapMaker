// The notes' file (D667): one beside each project's database and one for the start window; written over only by who read it
// last, else both windows' notes come together; a damaged file is put aside; a copy of the project takes its notes along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Server } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../src/server/http.ts';
import { PLAN_FILE } from '../src/server/projects.ts';

const listen = (s: Server) => new Promise<number>((resolve) => s.listen(0, '127.0.0.1', () => resolve((s.address() as { port: number }).port)));
const book = (...texts: string[]) => ({ v: 1, notes: texts.map((text, i) => ({ id: `n${i}${text.length}`, made: i, edited: i, text })), gone: {} });

test('the notes of a project and of the start window: kept, read since, two windows, a damaged file, a copy of the project', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-plan-')), projects = join(dir, 'projects');
  const { server, registry } = createAppServer({ projectsDir: projects, staticDir: dir, appVersion: 'test' });
  const port = await listen(server), base = `http://127.0.0.1:${port}`;
  const call = async (path: string, method = 'GET', body?: unknown) => {
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), t = await r.text();
    return { status: r.status, body: t ? JSON.parse(t) : null };
  };
  try {
    const made = await call('/api/projects', 'POST', { name: 'Plans' });
    assert.ok(made.status < 300, JSON.stringify(made.body));
    const id = (made.body.id ?? made.body.project?.id) as string, at = `/api/projects/${encodeURIComponent(id)}/plan`;
    for (const path of ['/api/plan', at]) {
      assert.deepEqual((await call(path)).body, { rev: 0, book: null }, 'none written yet');
      assert.deepEqual(await call(path, 'PUT', { rev: 0, book: book('The horde goes south') }), { status: 200, body: { rev: 1 } });
      assert.equal((await call(path)).body.book.notes[0].text, 'The horde goes south');
      assert.equal((await call(`${path}?since=1`)).status, 204, 'nothing written since');
      // Another window, which read it before that, does not write over it: it is told what is there.
      const clash = await call(path, 'PUT', { rev: 0, book: book('Mine') });
      assert.equal(clash.status, 409);
      assert.equal(clash.body.rev, 1);
      assert.equal(clash.body.book.notes[0].text, 'The horde goes south');
      assert.equal((await call(path, 'POST', { rev: 1, book: book('The horde goes south', 'Mine') })).body.rev, 2, 'the closing window\'s last word');
      assert.equal((await call(`${path}?since=1`)).body.book.notes.length, 2);
      assert.equal((await call(path, 'PUT', { rev: 2, book: { notes: 'none' } })).status, 400);
      assert.equal((await call(path, 'DELETE')).status, 405);
    }
    // Beside the database, and never in the project's own history.
    const folder = (await call('/api/projects')).body.find((p: { id: string }) => p.id === id).dir as string, file = join(folder, PLAN_FILE);
    assert.ok(existsSync(file) && existsSync(join(registry.root, PLAN_FILE)));
    assert.ok(!(await (await fetch(`${base}/api/projects`)).text()).includes(PLAN_FILE), 'the start window\'s notes are no project');
    assert.equal(JSON.parse(readFileSync(join(registry.duplicate(id).dir, PLAN_FILE), 'utf8')).book.notes.length, 2, 'a copy takes its notes along');
    // A file that cannot be read is put aside, never written over.
    writeFileSync(file, '{"rev": 7, "book": {"notes": [');
    assert.deepEqual((await call(at)).body, { rev: 0, book: null });
    assert.equal(readdirSync(folder).filter((f) => f.startsWith(`${PLAN_FILE}.damaged-`)).length, 1);
    assert.equal((await call(at, 'PUT', { rev: 0, book: book('Again') })).body.rev, 1);
    assert.equal((await call('/api/projects/no-such-project/plan')).status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    registry.closeAll();
    rmSync(dir, { recursive: true, force: true });
  }
});

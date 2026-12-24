// The local service started beside another one (D9031): the address it asks for is taken, so it goes to the next, and
// it names that one alone. (It named the other's address first and opened the browser there.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MAIN = join(import.meta.dirname, '..', 'src', 'server', 'main.ts');

/** The addresses the service names, once it has said all it says at its start. */
const named = (p: ChildProcess) => new Promise<string[]>((res, rej) => {
  let out = '';
  p.stdout!.on('data', (d) => { out += d; const all = [...out.matchAll(/running at (http:\/\/\S+)/g)].map((m) => m[1]); if (out.includes('Close it to quit')) setTimeout(() => res(all.length ? all : [out]), 300); });
  p.stderr!.on('data', (d) => { out += d; });
  p.on('exit', (code) => rej(new Error(`the service ended (${code}): ${out}`)));
});

test('a service started where another one has the address names its own address alone, and answers there', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'mm-port-')), other: Server = createServer((_q, r) => r.end('another'));
  const port = await new Promise<number>((res) => other.listen(0, '127.0.0.1', () => res((other.address() as { port: number }).port)));
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', MAIN, '--port', String(port), '--projects', folder, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const urls = await named(p);
    assert.equal(urls.length, 1, `named: ${urls.join(' ')}`);
    assert.notEqual(new URL(urls[0]).port, String(port), 'not the address of the other one');
    assert.notEqual(await (await fetch(urls[0])).text(), 'another');
  } finally {
    p.removeAllListeners('exit');
    await new Promise<void>((res) => { p.once('exit', () => res()); p.kill('SIGTERM'); });
    other.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

// (D640, the flat maps' later step 5) The round trip: files linked to a project, kept in `linked.json` in its folder.
// A picture of the map opened in the user's own program ("Edit in…", a copy in the project's `linked` folder), or a
// file sent and kept linked (Send to… with "Keep linked"). The service watches them: each time the page asks (every
// two seconds while the project is open) it says how each file stands on the disk now (its time and size); the page
// compares that with the file as Map Maker last wrote it and as it last noticed it, and does the rest (takes the
// picture in, brings back what was painted, sends again). Programs the user chose to open files with are kept for
// every project; a program is only ever one chosen through the system's own picker, never a path a page names.
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { assetDir } from './assets.ts';

export interface LinkStat { mtimeMs: number; size: number }
export type LinkKind = 'edit' | 'send';
export interface Link {
  id: string;
  kind: LinkKind;
  /** As the list shows it: the picture's name, or the sent file's. */
  name: string;
  /** The folder, within the project's folder ('/' between parts), and the file in it that is watched. */
  dir: string;
  file: string;
  /** The map it belongs to. */
  space: string;
  made: string;
  /** The file as Map Maker last wrote it (or took it in), and as the page last noticed it. */
  wrote: LinkStat | null;
  seen: LinkStat | null;
  /** Edit in…: the picture (a flat thing) and the project's file it shows now. */
  thing?: string; asset?: string;
  /** Send to…: the program it was for, the picture's size, a game's heights, the date shown, kept in sync or not, the map as last sent (a signature). */
  target?: string; across?: number; heights?: number; time?: { day: number; ms: number }; sync?: boolean; sig?: string;
  /** What was brought back from it: every shape's signature, and each picture layer's (its name → signature, thing). */
  brought?: { shapes: string[]; pics: Record<string, { hash: string; thing?: string }> };
  /** The program last used to open it (an id of the chosen programs; '' the computer's own). */
  program?: string;
}
export interface LinkView extends Link { now: LinkStat | null; path: string }

const FILE = 'linked.json';
const PICTURE = /\.(png|jpe?g|webp|gif|svg)$/i;
const ASSET = /^[a-f0-9]{24}\.[a-z0-9]{2,5}$/;
const SAFE = /^[\w\- .]{1,120}$/;

export class LinkError extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status; } }

export function statOf(path: string): LinkStat | null {
  try { const s = statSync(path); return s.isFile() ? { mtimeMs: Math.round(s.mtimeMs), size: s.size } : null; } catch { return null; }
}
export const sameStat = (a: LinkStat | null | undefined, b: LinkStat | null | undefined): boolean => !!a && !!b && a.mtimeMs === b.mtimeMs && a.size === b.size;

/** A project's linked files. */
export class LinkStore {
  readonly projectDir: string;
  constructor(projectDir: string) { this.projectDir = projectDir; }
  private read(): Link[] {
    const f = join(this.projectDir, FILE);
    if (!existsSync(f)) return [];
    try { const o = JSON.parse(readFileSync(f, 'utf8')) as { links?: Link[] }; return Array.isArray(o.links) ? o.links : []; } catch { return []; }
  }
  private write(links: Link[]): void {
    const f = join(this.projectDir, FILE);
    writeFileSync(`${f}.tmp`, JSON.stringify({ links }, null, 1));
    renameSync(`${f}.tmp`, f);
  }
  /** The folder of a link, on this computer. */
  dirOf(l: Link): string { return join(this.projectDir, ...l.dir.split('/')); }
  pathOf(l: Link): string { return join(this.dirOf(l), l.file); }
  get(id: string): Link {
    const l = this.read().find((x) => x.id === id);
    if (!l) throw new LinkError(404, 'That file is no longer linked.');
    return l;
  }
  /** Every link, with how its file stands on the disk now. */
  list(): LinkView[] { return this.read().map((l) => ({ ...l, now: statOf(this.pathOf(l)), path: this.pathOf(l) })); }
  view(id: string): LinkView { const l = this.get(id); return { ...l, now: statOf(this.pathOf(l)), path: this.pathOf(l) }; }

  /**
   * Edit in…: a picture of the project copied into its `linked` folder under a name of its own (the project's files are
   * named by their content and never change). The same picture again: its link, its file brought up to date first
   * when the map now shows another (an undo, a picture put in its place).
   */
  edit(o: { asset: string; name: string; thing: string; space: string }): LinkView {
    if (!ASSET.test(o.asset) || !PICTURE.test(o.asset)) throw new LinkError(400, 'Only pictures (PNG, JPEG, WebP, GIF, SVG) can be edited in another program.');
    const src = join(assetDir(this.projectDir), o.asset);
    if (!existsSync(src)) throw new LinkError(404, 'That picture is no longer in the project.');
    const links = this.read();
    let l = links.find((x) => x.kind === 'edit' && x.thing === o.thing && x.space === o.space);
    // (Its file saved in the other program and not yet taken in: left as it is, for the page to take in.)
    if (l && existsSync(this.pathOf(l)) && (l.asset === o.asset || !sameStat(statOf(this.pathOf(l)), l.wrote))) return this.view(l.id);
    if (!l) {
      const dir = join(this.projectDir, 'linked');
      mkdirSync(dir, { recursive: true });
      const stem = (o.name || 'Picture').replace(/[^\w\- ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Picture';
      const ext = extname(o.asset).toLowerCase();
      let file = `${stem}${ext}`;
      for (let n = 2; existsSync(join(dir, file)) || links.some((x) => x.dir === 'linked' && x.file === file); n++) file = `${stem} ${n}${ext}`;
      l = { id: randomBytes(6).toString('hex'), kind: 'edit', name: o.name || 'Picture', dir: 'linked', file, space: o.space, made: new Date().toISOString(), wrote: null, seen: null, thing: o.thing };
      links.push(l);
    }
    const path = this.pathOf(l);
    copyFileSync(src, `${path}.tmp`);
    renameSync(`${path}.tmp`, path);
    l.asset = o.asset;
    l.wrote = l.seen = statOf(path);
    this.write(links);
    return this.view(l.id);
  }

  /** A file just sent, kept linked: its folder must be one of the project's exports. */
  send(o: { dir: string; file: string; name?: string; space: string; target: string; across: number; heights?: number; time?: { day: number; ms: number }; sync?: boolean; sig?: string }): LinkView {
    const exportsDir = join(this.projectDir, 'exports');
    if (!isAbsolute(o.dir) || !inside(exportsDir, o.dir) || !SAFE.test(o.file) || !existsSync(join(o.dir, o.file))) throw new LinkError(400, 'Only a file just sent into the project\'s exports can be kept linked.');
    const links = this.read();
    const rel = relative(this.projectDir, o.dir).split(sep).join('/');
    const l: Link = {
      id: randomBytes(6).toString('hex'), kind: 'send', name: o.name || o.file, dir: rel, file: o.file, space: o.space, made: new Date().toISOString(), wrote: null, seen: null,
      target: o.target, across: o.across, ...(o.heights ? { heights: o.heights } : {}), ...(o.time ? { time: { day: Number(o.time.day), ms: Number(o.time.ms) } } : {}), sync: !!o.sync, ...(o.sig ? { sig: o.sig } : {}),
    };
    l.wrote = l.seen = statOf(this.pathOf(l));
    links.push(l);
    this.write(links);
    return this.view(l.id);
  }

  /** Settings changed; `seen` or `wrote` set to the file as it is now. */
  patch(id: string, p: { sync?: boolean; sig?: string; brought?: Link['brought']; asset?: string; program?: string; name?: string; seen?: boolean; wrote?: boolean }): LinkView {
    const links = this.read(), l = links.find((x) => x.id === id);
    if (!l) throw new LinkError(404, 'That file is no longer linked.');
    if (typeof p.sync === 'boolean') l.sync = p.sync;
    if (typeof p.sig === 'string') l.sig = p.sig.slice(0, 64);
    if (p.brought && typeof p.brought === 'object') l.brought = { shapes: (Array.isArray(p.brought.shapes) ? p.brought.shapes : []).map(String).slice(-20000), pics: p.brought.pics && typeof p.brought.pics === 'object' ? p.brought.pics : {} };
    if (typeof p.asset === 'string' && ASSET.test(p.asset)) l.asset = p.asset;
    if (typeof p.program === 'string') l.program = p.program.slice(0, 40);
    if (typeof p.name === 'string' && p.name.trim()) l.name = p.name.trim().slice(0, 200);
    const now = statOf(this.pathOf(l));
    if (p.seen) l.seen = now;
    if (p.wrote) l.wrote = now;
    this.write(links);
    return { ...l, now, path: this.pathOf(l) };
  }

  /**
   * The page has noticed the file as `now` and will take it in: true for the first to ask (another window with the
   * project open, asking at the same moment, is told it is taken).
   */
  claim(id: string, now: LinkStat): boolean {
    const links = this.read(), l = links.find((x) => x.id === id);
    if (!l || sameStat(l.seen, now)) return false;
    const cur = statOf(this.pathOf(l));
    if (!sameStat(cur, now)) return false;
    l.seen = cur;
    this.write(links);
    return true;
  }

  /** No longer linked (its files stay where they are). */
  remove(id: string): void { this.write(this.read().filter((x) => x.id !== id)); }

  /** A file of a link's folder (its watched file, or the where-file beside it), on this computer. */
  fileOf(id: string, name?: string | null): string {
    const l = this.get(id);
    const n = name || l.file;
    if (!SAFE.test(n) || n.startsWith('.')) throw new LinkError(400, 'Not a file of this link.');
    const p = join(this.dirOf(l), n);
    if (!existsSync(p)) throw new LinkError(404, `${n} is no longer in its folder.`);
    return p;
  }

  /** A sending into a link's folder is over: what was written beside (`staged`) put in place, the file's state noted. */
  sent(id: string, staged: string, sig?: string): LinkView {
    const links = this.read(), l = links.find((x) => x.id === id);
    if (!l) { rmSync(staged, { recursive: true, force: true }); throw new LinkError(404, 'That file is no longer linked.'); }
    const into = this.dirOf(l);
    const move = (from: string, to: string) => {
      for (const e of readdirSync(from, { withFileTypes: true })) {
        const a = join(from, e.name), b = join(to, e.name);
        if (e.isDirectory()) { mkdirSync(b, { recursive: true }); move(a, b); } else renameSync(a, b);
      }
    };
    mkdirSync(into, { recursive: true });
    move(staged, into);
    rmSync(staged, { recursive: true, force: true });
    l.wrote = l.seen = statOf(this.pathOf(l));
    if (sig) l.sig = sig.slice(0, 64);
    this.write(links);
    return { ...l, now: l.wrote, path: this.pathOf(l) };
  }
}

const inside = (root: string, p: string) => { const r = relative(root, p); return !!r && !r.startsWith('..') && !isAbsolute(r); };

// ------------------------------------------------------------------------------------------------ programs

export interface Program { id: string; name: string; path: string }

/** The programs the user chose to open files with (for every project), in a file of the projects folder. */
export class Programs {
  readonly file: string;
  constructor(file: string) { this.file = file; }
  list(): Program[] {
    try { const o = JSON.parse(readFileSync(this.file, 'utf8')) as { programs?: Program[] }; return Array.isArray(o.programs) ? o.programs.filter((p) => typeof p.path === 'string' && typeof p.id === 'string') : []; } catch { return []; }
  }
  /** A program chosen in the system's picker, added (once). */
  add(path: string): Program {
    const all = this.list();
    const had = all.find((p) => p.path === path);
    if (had) return had;
    const p: Program = { id: randomBytes(4).toString('hex'), name: programName(path), path };
    all.push(p);
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify({ programs: all }, null, 1));
    renameSync(`${this.file}.tmp`, this.file);
    return p;
  }
  remove(id: string): void {
    const all = this.list().filter((p) => p.id !== id);
    writeFileSync(`${this.file}.tmp`, JSON.stringify({ programs: all }, null, 1));
    renameSync(`${this.file}.tmp`, this.file);
  }
}

/** A program's name as people say it: "Photoshop.exe" → "Photoshop", "/Applications/Krita.app" → "Krita". */
export function programName(path: string): string {
  const b = basename(path.replace(/[\\/]+$/, '').replace(/\\/g, '/'));
  return b.replace(/\.(exe|app|bat|cmd|desktop|AppImage)$/i, '') || b;
}

/** How a chosen program is started with a file, on each system: [command, arguments]. */
export function openWithCommand(platform: string, program: string, file: string): [string, string[]] {
  if (platform === 'darwin') return ['open', ['-a', program, file]];
  return [program, [file]];
}

/** Opens `file` in a chosen program (detached: it lives on when Map Maker closes). Resolves once it started, or with why not. */
export function openWith(program: string, file: string, platform = process.platform): Promise<string | null> {
  const [cmd, args] = openWithCommand(platform, program, file);
  return new Promise((resolve) => {
    try {
      const p = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: false });
      p.on('error', (e) => resolve(`${programName(program)} could not be started: ${e.message}`));
      p.on('spawn', () => { p.unref(); resolve(null); });
    } catch (e) { resolve(`${programName(program)} could not be started: ${(e as Error).message}`); }
  });
}

/** Opens `file` in the computer's own program for its kind (the browser version; the desktop app asks Electron). */
export function systemOpen(file: string, platform = process.platform): Promise<string | null> {
  return openWith(platform === 'win32' ? 'explorer' : platform === 'darwin' ? 'open' : 'xdg-open', file, platform === 'darwin' ? 'linux' : platform)
    .then((why) => (why ? 'This computer has no program set to open it.' : null));
}

/** The system's picker for a program, for the browser version (the desktop app gives Electron's own). */
export function systemProgramPicker(): Promise<string | null> | null {
  const run = (cmd: string, args: string[]) => new Promise<string | null>((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let out = '';
    p.stdout.on('data', (d: Buffer) => { out += d.toString('utf8'); });
    p.on('error', reject);
    p.on('exit', () => resolve(out.trim() || null));
  });
  if (process.platform === 'win32') {
    const script = `Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.OpenFileDialog; $f.Title = 'Which program should open the file?'; $f.Filter = 'Programs (*.exe)|*.exe'; $f.InitialDirectory = $env:ProgramFiles; $w = New-Object System.Windows.Forms.Form; $w.TopMost = $true; if ($f.ShowDialog($w) -eq 'OK') { [Console]::OutputEncoding = [Text.Encoding]::UTF8; $f.FileName }`;
    return run('powershell.exe', ['-NoProfile', '-STA', '-Command', script]);
  }
  if (process.platform === 'darwin') return run('osascript', ['-e', 'POSIX path of (choose application with prompt "Which program should open the file?" as alias)']);
  if (process.platform === 'linux' && existsSync('/usr/bin/zenity')) return run('zenity', ['--file-selection', '--title=Which program should open the file?', '--filename=/usr/bin/']);
  return null;
}

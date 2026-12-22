// The projects popup (D440; a whole page before, D372): a window in the middle at the start, as in DaVinci Resolve's
// project manager, and again over the open project (File › Open or start a project…), where it closes without changing anything.
// In the desktop app the window itself is that small at the start and made full once a project is open.
// Plain tiles of the projects with their small
// pictures (as in DaVinci Resolve's project manager), a few words beside them, and more on a right click (as in
// After Effects): open, rename, duplicate, show in its folder, copy its location, information, delete. A deleted
// project waits 30 days in Recently deleted and can be restored from there.
import { Help } from './Help.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, store, type MenuItem } from '../store.ts';
import { useWindowKeys, keyWords } from '../keys.ts';
import { droppedFolder, droppedName, addDroppedProject } from '../project-drop.ts';
import { Api, type DeletedProject, type ProjectDetails, type ProjectInfo } from '../api.ts';
import { openMenu } from './ContextMenu.tsx';
import { Modal, VersionsDialog } from './Dialogs.tsx';
import { carryKept } from '../drafts.ts';
import { startJob, jobFor, useJobs } from '../jobs.ts';
import { Icon } from './Icon.tsx';
import { NotesCell, SideSwitch } from '../plan/PlanNotes.tsx';
import { useOnline, OnlineLine, OnlineMark, OnlineNotices, OnlineDialog } from './OnlineSaving.tsx';
import { onlineAsked } from '../online-now.ts';

type View = 'home' | 'examples' | 'deleted';

const when = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso), now = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === new Date(now.getTime() - 86_400_000).toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
};
const size = (b: number) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(1)} GB` : b >= 2 ** 20 ? `${(b / 2 ** 20).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const daysLeft = (iso: string) => Math.max(0, 30 - Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));

/**
 * A picture file the user chose as a project's picture (D373): any the browser can read (JPEG, PNG, WebP, GIF, AVIF,
 * BMP, SVG…), cut to the tiles' shape from its middle and made a JPEG of at most 1,280 × 720.
 */
export async function pictureForTile(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error(`“${file.name}” is not a picture Map Maker can read. Choose a JPEG, PNG or WebP picture.`); });
    const iw = img.naturalWidth || 1280, ih = img.naturalHeight || 720;
    const W = Math.min(1280, Math.max(320, Math.round(Math.min(iw, (ih * 16) / 9)))), H = Math.round((W * 9) / 16);
    const k = Math.max(W / iw, H / ih), dw = iw * k, dh = ih * k;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
    if (!jpeg) throw new Error('The picture could not be made.');
    return jpeg;
  } finally { URL.revokeObjectURL(url); }
}

function Globe({ size: px = 18 }: { size?: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </svg>
  );
}

/** The first map's kind: a globe, a flat map, the stars. */
function KindIcon({ kind }: { kind: string | null }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {kind === 'plane' ? <><rect x="3" y="5" width="18" height="14" /><path d="M3 12h18M12 5v14" /></>
        : kind === 'space' ? <path d="M12 3l2.2 5.6L20 9l-4.5 3.8L17 19l-5-3.2L7 19l1.5-6.2L4 9l5.8-.4z" />
        : <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>}
    </svg>
  );
}

/** A project's small picture, or a plain frame until the app has taken one (it does while the project is open). */
function Thumb({ p, stamp }: { p: ProjectInfo; stamp: number }) {
  const [missing, setMissing] = useState(false);
  const src = Api.thumbnailUrl(p.id, `${p.modified}-${stamp}`);
  useEffect(() => setMissing(false), [src]);
  return (
    <div className="pp-thumb">
      {missing ? <span className="pp-thumb-none"><Globe size={28} /></span>
        : <img src={src} alt="" draggable={false} className={p.ownThumb ? 'own' : ''} onError={() => setMissing(true)} onLoad={(e) => { if (!(e.target as HTMLImageElement).naturalWidth) setMissing(true); }} />}
    </div>
  );
}

export function ProjectsPage({ over = false }: { over?: boolean }) {
  const s = useStore();
  /** The project open behind the popup (none at the start). */
  const openId = over ? s.projectId : null;
  const close = () => s.set({ dialog: null });
  const [view, setView] = useState<View>('home');
  const [filter, setFilter] = useState('');
  // (start-2, D552) A project chosen from the start: the open one over it, else the last one worked on (the list is
  // newest first), so Enter or "Carry on" opens it.
  const [chosen, setChosen] = useState<string | null>(() => openId ?? s.projects[0]?.id ?? null);
  const firstPick = useRef(chosen !== null);
  useEffect(() => { if (!firstPick.current && s.projects.length) { firstPick.current = true; setChosen(openId ?? s.projects[0].id); } }, [s.projects]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [infoOn, setInfoOn] = useState(() => { try { return localStorage.getItem('mapmaker.projectInfo') === '1'; } catch { return false; } });
  const [details, setDetails] = useState<ProjectDetails | null>(null);
  const [deleted, setDeleted] = useState<DeletedProject[]>([]);
  // (start-42, D554) File › New project…: the New project window at once.
  const [asking, setAsking] = useState<'new' | { del: ProjectInfo; backups: number } | { purge: DeletedProject } | { versions: ProjectInfo } | null>(() => { const n = store.projectsAsNew; store.projectsAsNew = false; return n ? 'new' : null; });
  const [examples, setExamples] = useState<Array<{ id: string; name: string; about: string }>>([]);
  const [building, setBuilding] = useState('');
  useJobs();
  const grid = useRef<HTMLDivElement>(null);

  const refresh = async () => {
    const [projects, gone] = await Promise.all([Api.projects(), Api.deletedProjects().catch(() => [] as DeletedProject[])]);
    store.set({ projects });
    setDeleted(gone);
  };
  // (D11000) Saving online: done by itself each time this window is looked at (the open project's last changes first).
  // (What a project just closed still has to write is written first: closing a project saves it online at once.)
  const online = useOnline(refresh, async () => { await s.flush(); }, openId);
  // (D11002) Its window open at once when File › Online saving… asked for it.
  const [onlineOpen, setOnlineOpen] = useState(() => onlineAsked());
  useEffect(() => {
    Api.examples().then(setExamples).catch(() => setExamples([]));
    Api.deletedProjects().then(setDeleted).catch(() => setDeleted([]));
  }, []);
  useEffect(() => { try { localStorage.setItem('mapmaker.projectInfo', infoOn ? '1' : '0'); } catch { /* storage may be unavailable */ } }, [infoOn]);

  const match = (name: string) => !filter.trim() || name.toLowerCase().includes(filter.trim().toLowerCase());
  const projects = useMemo(() => s.projects.filter((p) => match(p.name)), [s.projects, filter]);
  const current = s.projects.find((p) => p.id === chosen) ?? null;

  // What each card tells (D374), read once for each project as it was last changed.
  const [cards, setCards] = useState<Record<string, ProjectDetails>>({});
  useEffect(() => {
    let gone = false;
    for (const p of s.projects) {
      const key = `${p.id}|${p.modified}`;
      if (cards[key]) continue;
      Api.projectDetails(p.id).then((d) => { if (!gone) setCards((f) => ({ ...f, [key]: d })); }, () => undefined);
    }
    return () => { gone = true; };
  }, [s.projects]);

  // The chosen project's information (read again when it changes on disk).
  useEffect(() => {
    if (!infoOn || !current) { setDetails(null); return; }
    let gone = false;
    Api.projectDetails(current.id).then((d) => { if (!gone) setDetails(d); }, () => { if (!gone) setDetails(null); });
    return () => { gone = true; };
  }, [infoOn, current?.id, current?.modified]);

  const fail = (e: unknown) => s.toast((e as Error).message, 'error');
  const open = (p: ProjectInfo) => { if (renaming !== p.id) void s.switchProject(p.id); };
  /** The open project's folder is in use: renamed or deleted only once it is closed. */
  const inUse = (p: ProjectInfo, what: string) => { if (p.id !== openId) return false; s.toast(`“${p.name}” is open. Close it first (File › Close project) to ${what} it.`); return true; };
  // (start-27, D555) The open project is renamed too: closed, renamed and opened again (the window comes back over it).
  const startRename = (p: ProjectInfo) => { setChosen(p.id); setRenaming(p.id); setNewName(p.name); };
  const finishRename = async (p: ProjectInfo, keep: boolean) => {
    setRenaming(null);
    const name = newName.trim();
    if (!keep || !name || name === p.name) return;
    if (p.id === openId) { void s.renameOpenProject(name).then(() => s.showProjects()); return; }
    try { const r = await Api.renameProject(p.id, name); carryKept(p.id, r.id, 'moved'); await refresh(); setChosen(r.id); } catch (e) { fail(e); }
  };
  const duplicate = async (p: ProjectInfo) => {
    try { const r = await Api.duplicateProject(p.id); carryKept(p.id, r.id, 'copied'); await refresh(); setChosen(r.id); s.result(`Made “${r.name}”.`); } catch (e) { fail(e); }
  };
  const askDelete = async (p: ProjectInfo) => {
    setChosen(p.id);
    if (inUse(p, 'delete')) return;
    const d = await Api.projectDetails(p.id).catch(() => null);
    setAsking({ del: p, backups: d?.backups ?? 0 });
  };
  const remove = async (p: ProjectInfo) => {
    setAsking(null);
    try { await Api.deleteProject(p.id); setChosen(null); await refresh(); s.result(`“${p.name}” is in Recently deleted for 30 days.`); } catch (e) { fail(e); }
  };
  const restore = async (d: DeletedProject) => {
    // (start-38) Back on the first page, the restored project chosen, ready to open.
    try { const r = await Api.restoreProject(d.key); await refresh(); setView('home'); setFilter(''); setChosen(r.id); s.result(`“${r.name}” is back among the projects.`); } catch (e) { fail(e); }
  };
  const purge = async (d: DeletedProject) => {
    setAsking(null);
    try { await Api.purgeProject(d.key); await refresh(); } catch (e) { fail(e); }
  };
  // A picture of the user's own for a project (D373): from a file chosen, or dropped on its tile.
  const picker = useRef<HTMLInputElement>(null);
  const pictureFor = useRef<ProjectInfo | null>(null);
  const setPicture = async (p: ProjectInfo, file: File) => {
    try {
      await Api.saveThumbnail(p.id, await pictureForTile(file), true);
      await refresh();
      store.set({ thumbsAt: Date.now() });
    } catch (e) { fail(e); }
  };
  const choosePicture = (p: ProjectInfo) => { pictureFor.current = p; if (picker.current) { picker.current.value = ''; picker.current.click(); } };
  const mapPicture = async (p: ProjectInfo) => {
    try { await Api.removeOwnThumbnail(p.id); await refresh(); store.set({ thumbsAt: Date.now() }); } catch (e) { fail(e); }
  };
  const reveal = (p: ProjectInfo) => { Api.revealProject(p.id).catch(fail); };
  const copyPath = (p: ProjectInfo) => {
    navigator.clipboard?.writeText(p.dir).then(() => s.result('The location is copied.'), () => s.toast(p.dir));
  };
  const example = async (id: string) => {
    setBuilding(id);
    // (D502) A long job: in the status bar while it builds. (longwork-32) If the projects window was closed or another
    // project opened meanwhile, it is not opened by itself over the work in hand: "Open it" is offered instead.
    const before = store.projectId, name = examples.find((x) => x.id === id)?.name ?? 'The example';
    const job = startJob({ kind: 'example', key: id, name: `Building “${name}”`, share: null, projectId: null, ownWindow: false, open: () => store.showProjects(), here: () => !store.world || store.dialog === 'projects' });
    try {
      const p = await Api.buildExample(id);
      const waiting = store.projectId === before && (!before || store.dialog === 'projects');
      if (waiting) { job.gone(); await s.switchProject(p.id); }
      else job.done(`“${p.name}” is built.`, { label: 'Open it', run: () => void store.switchProject(p.id) });
    } catch (e) { job.failed(`“${name}” could not be built: ${(e as Error).message}`); fail(e); }
    setBuilding('');
  };

  const menuFor = (p: ProjectInfo): MenuItem[] => [
    { label: p.id === openId ? 'Back to the project' : 'Open', shortcut: 'Enter', run: () => open(p), testId: 'pm-open' },
    ...(p.id === openId ? [{ label: 'Close project', run: () => void s.closeProjectAsked(), testId: 'pm-close' }] : []),
    'divider',
    { label: 'Rename', shortcut: 'F2', run: () => startRename(p), testId: 'pm-rename' },
    { label: 'Duplicate', shortcut: 'Ctrl+D', run: () => void duplicate(p), testId: 'pm-duplicate' },
    'divider',
    { label: 'Set thumbnail… (or drop a picture on the tile)', run: () => choosePicture(p), testId: 'pm-thumbnail' },
    ...(p.ownThumb ? [{ label: 'Use the map as thumbnail', run: () => void mapPicture(p), testId: 'pm-thumbnail-map' }] : []),
    'divider',
    { label: 'Show in folder', run: () => reveal(p), testId: 'pm-reveal' },
    { label: 'Copy file location', run: () => copyPath(p), testId: 'pm-copy' },
    'divider',
    { label: 'Information', shortcut: 'Ctrl+I', checked: infoOn, run: () => setInfoOn(!infoOn), testId: 'pm-info' },
    // (D498, continuity-14) Information counts them; here they are, also of a project that is not open.
    { label: 'Versions and backups…', run: () => setAsking({ versions: p }), testId: 'pm-versions' },
    // (D11002) The project's own switch, while online saving is on.
    ...(online.status?.connected && online.of(p.id) ? [{ label: 'Save online automatically', checked: online.of(p.id)?.state !== 'off', run: () => void online.auto(p.id, online.of(p.id)?.state === 'off'), testId: 'pm-online-auto' }] : []),
    'divider',
    { label: p.id === openId ? 'Delete… (close it first)' : 'Delete…', shortcut: 'Del', danger: true, disabled: p.id === openId, run: () => void askDelete(p), testId: 'pm-delete' },
  ];

  // The keyboard on the tiles: arrows to choose, Enter to open, F2 to rename, Delete, Ctrl+D, Ctrl+I.
  const onKey = (e: KeyboardEvent) => {
    // (Over the open project, Escape closes the popup: nothing was changed by looking.)
    if (over && e.key === 'Escape' && !renaming && !asking && !store.menu && !store.ask) { e.preventDefault(); close(); return; }
    if (renaming || view !== 'home' || asking || store.menu || store.ask) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    const i = projects.findIndex((p) => p.id === chosen);
    const p = projects[i];
    const across = projects.length <= 2 ? 2 : 3; // (as the tiles are laid out: three across in the popup, D440; two when few)
    const go = (j: number) => { const q = projects[Math.max(0, Math.min(projects.length - 1, j))]; if (q) { setChosen(q.id); e.preventDefault(); } };
    if (e.key === 'ArrowRight') go(i < 0 ? 0 : i + 1);
    else if (e.key === 'ArrowLeft') go(i < 0 ? 0 : i - 1);
    else if (e.key === 'ArrowDown') go(i < 0 ? 0 : i + across);
    else if (e.key === 'ArrowUp') go(i < 0 ? 0 : i - across);
    else if (!p) return;
    else if (e.key === 'Enter') { e.preventDefault(); open(p); }
    else if (e.key === 'F2') { e.preventDefault(); startRename(p); }
    else if (e.key === 'Delete') { e.preventDefault(); void askDelete(p); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); void duplicate(p); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') { e.preventDefault(); setInfoOn(!infoOn); }
  };

  // (On the whole page, not only the tiles once clicked: a key works after a menu, a rename or a message too. The keys
  // are the popup's own, D440, by the app's shared routing, D497: none reaches the project open behind it.)
  useWindowKeys((e) => { onKey(e); return true; });

  // (start-21) The first page has one name, in the column and as its heading.
  const heading = view === 'home' ? 'Your projects' : view === 'examples' ? 'Examples' : 'Recently deleted';
  // (start-17) The filter only where a list is long (or while it holds words).
  const listLength = view === 'home' ? s.projects.length : view === 'examples' ? examples.length : deleted.length;
  const filterShown = listLength > 8 || !!filter;
  const facts: Array<[string, string]> = details ? [
    ['Maps', details.maps.length ? details.maps.join(', ') : 'None yet'],
    ['Events', String(details.events)],
    ['Places', String(details.places)],
    ['Shots', String(details.shots)],
    ['Versions', String(details.versions)],
    ['Backups', String(details.backups)],
    ['Created', when(details.created)],
    ['Last changed', when(details.modified)],
    ['Size', size(details.bytes)],
  ] : [];

  // (D616, start-40) A project's folder received from someone, dropped here: added under a free name, then chosen.
  const [dropping, setDropping] = useState(false);
  const isFiles = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files');
  const onDrop = (e: React.DragEvent) => {
    if (!isFiles(e)) return;
    e.preventDefault();
    setDropping(false);
    const dir = droppedFolder(e.dataTransfer);
    if (typeof dir === 'string') { s.toast(dir, 'refusal'); return; }
    void (async () => {
      store.set({ busy: `Adding “${droppedName(dir.name)}”…` });
      try {
        const p = await addDroppedProject(dir, (done, all) => store.set({ busy: `Adding “${droppedName(dir.name)}”… ${done} of ${all} files` }));
        await refresh();
        setView('home');
        setChosen(p.id);
        s.result(p.id === droppedName(dir.name) ? `Added “${p.id}”.` : `Added as “${p.id}” (a project called “${droppedName(dir.name)}” is here already).`);
      } catch (err) { s.toast(`The project could not be added: ${(err as Error).message}`, 'error'); }
      finally { store.set({ busy: null }); }
    })();
  };

  return (
    <div className={`pp-back${over ? ' over' : ''}`} data-testid="projects-popup" onPointerDown={(e) => { if (over && e.target === e.currentTarget) close(); }}>
    {/* (D667) The notes that belong to no project: an idea has a place before its project does. */}
    {!over && <div className="start-side"><SideSwitch /></div>}
    <div className="pp" role="dialog" aria-label="Projects" data-testid="projects-page"
      onDragOver={(e) => { if (!isFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (!dropping) setDropping(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false); }}
      onDrop={onDrop}>
      {dropping && <div className="pp-drop" data-testid="pp-drop">Drop a project’s folder to add it</div>}
      <header className="pp-head">
        {/* (start-41) The version number is in Help › About Map Maker. */}
        <Globe /><span className="pp-title">{over ? 'Projects' : 'Map Maker'}</span>
        {over && <button className="pp-close icon-only" aria-label="Close" title="Close (Esc)" onClick={close} data-testid="pp-close"><Icon name="close" /></button>}
      </header>
      <div className="pp-body">
        <nav className="pp-nav">
          <button className="primary" onClick={() => setAsking('new')} data-testid="project-new">New project</button>
          <div className="pp-sep" />
          {/* (start-37) Recently deleted shows once something is in it. */}
          {(['home', 'examples', 'deleted'] as View[]).filter((v) => v !== 'deleted' || deleted.length > 0 || view === 'deleted').map((v) => (
            <button key={v} className={`pp-navlink${view === v ? ' on' : ''}`} onClick={() => { setView(v); setRenaming(null); }} data-testid={`pp-view-${v}`}>
              {v === 'home' ? 'Your projects' : v === 'examples' ? 'Examples' : 'Recently deleted'}
              {v === 'deleted' && deleted.length > 0 && <span className="pp-count">{deleted.length}</span>}
            </button>
          ))}
          <OnlineLine online={online} onOpen={() => setOnlineOpen(true)} />
          <button className="pp-folder" title={s.projectsDir} onClick={() => { Api.showProjectsFolder().catch(fail); }} data-testid="pp-projects-folder">Show projects folder</button>
        </nav>
        <main className="pp-main">
          <div className="pp-bar">
            <h1>{heading}</h1>
            {/* (dialogs-126, start-17, start-18) The box alone with its grey hint, only for a long list; it and the
                Information button keep their places on every page (the button is hidden, not taken out, off Home). */}
            <label className="pp-filter" style={filterShown ? undefined : { visibility: 'hidden' }}><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Filter ${heading.toLowerCase()}`} aria-label="Filter" data-testid="pp-filter" tabIndex={filterShown ? 0 : -1} /></label>
            {(
              <button className={`pp-icon${infoOn ? ' on' : ''}`} style={view === 'home' ? undefined : { visibility: 'hidden' }} tabIndex={view === 'home' ? 0 : -1} aria-label="Information" aria-pressed={infoOn} title={keyWords('Information (Ctrl+I)')} onClick={() => setInfoOn(!infoOn)} data-testid="pp-info-toggle">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></svg> Information
              </button>
            )}
          </div>
          <div className="pp-scroll" onPointerDown={(e) => { if (e.target === e.currentTarget) setChosen(null); }}>
            {view === 'home' && <>
              {/* (D499, feedback-10) The projects could not be read: said so, with Try again, not "No projects yet". */}
              {s.appUnreachable && <div className="pp-empty" data-testid="pp-unreachable">The projects cannot be read: Map Maker’s service did not answer. <button className="small" onClick={() => { s.loadApp().catch(() => undefined); }} data-testid="pp-try-again">Try again</button></div>}
              <OnlineNotices online={online} />
              {/* (start-1, D552) The very first start: two big choices, not one line in an empty box. */}
              {!s.projects.length && !s.appUnreachable && <div className="pp-welcome" data-testid="pp-welcome">
                <button className="pp-big" onClick={() => setAsking('new')} data-testid="pp-welcome-new"><span className="pp-big-icon"><Icon name="plus" size={24} /></span><b>Start a new project</b><small>Choose its first map: the Earth, a planet of your own, a city, the stars…</small></button>
                <button className="pp-big" onClick={() => setView('examples')} data-testid="pp-welcome-examples"><span className="pp-big-icon"><Globe size={24} /></span><b>Open an example</b><small>A finished project to look through and change</small></button>
              </div>}
              {/* (start-2) The project chosen opens with one click or Enter. */}
              {current && !filter.trim() && <div className="pp-carry-row"><button className="primary pp-carry" onClick={() => open(current)} data-testid="pp-carry-on" title={current.name}>{current.id === openId ? 'Go back to' : 'Carry on with'} “{current.name}” <span className="key">Enter</span></button></div>}
              {s.projects.length > 0 && !projects.length && <div className="pp-empty">No project's name has “{filter}” in it.</div>}
              {/* Few projects, bigger tiles: most people have one or two, and each should stand out. */}
              {/* Each project a card (D374): a strip naming its world and years, its picture, its name and what is in it. */}
              {/* (dialogs-68, start-24) One or two projects: two across, larger. */}
              <div className={`pp-grid${projects.length <= 2 ? ' few' : ''}`} ref={grid} data-testid="pp-grid">
                {projects.map((p) => {
                  const d = cards[`${p.id}|${p.modified}`];
                  return (
                  <div key={p.id} className={`project-row pp-tile${p.id === chosen ? ' on' : ''}${p.id === openId ? ' open-now' : ''}`} data-testid={`project-${p.id}`} title={p.name}
                    onClick={() => setChosen(p.id)} onDoubleClick={() => open(p)}
                    // (start-28) No title over the menu: the tile names the project.
                    onContextMenu={(e) => { setChosen(p.id); openMenu(e, menuFor(p)); }}
                    onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.currentTarget.classList.add('drop'); } }}
                    onDragLeave={(e) => e.currentTarget.classList.remove('drop')}
                    onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) void setPicture(p, f); }}>
                    <div className="pp-card-head">
                      <KindIcon kind={d?.kind ?? null} />
                      {/* (dialogs-70, start-25) In plain letters: 'Earth and 2 more maps'. */}
                      {/* (D581, continuity-10) A damaged file said on its tile, with the way to recover it (Open asks). */}
                      {d?.damaged ? <span className="pp-card-kind pp-damaged" title="Its file cannot be read. Open asks to recover it from its newest healthy automatic backup." data-testid={`pp-damaged-${p.id}`}>Damaged file</span> : <span className="pp-card-kind" title={d?.maps.join(', ')}>{d ? (d.maps.length ? d.maps[0] + (d.maps.length > 1 ? ` and ${d.maps.length - 1} more ${d.maps.length === 2 ? 'map' : 'maps'}` : '') : 'No map yet') : ''}</span>}
                      {p.id === openId ? <span className="pp-card-open" data-testid="pp-open-now">Open now</span> : <span className="pp-card-span">{d?.span ?? ''}</span>}
                    </div>
                    <Thumb p={p} stamp={s.thumbsAt} />
                    {/* (start-22, D555) One click opens: an Open button on the tile under the pointer (a click elsewhere chooses it). */}
                    {renaming !== p.id && <button className="pp-tile-open" onClick={(e) => { e.stopPropagation(); open(p); }} onDoubleClick={(e) => e.stopPropagation()} data-testid={`pp-tile-open-${p.id}`}>{p.id === openId ? 'Go back to it' : d?.damaged ? 'Recover…' : 'Open'}</button>}
                    <div className="pp-card-foot">
                      <div className="pp-card-text">
                        {renaming === p.id
                          ? <input className="pp-rename" autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onFocus={(e) => e.target.select()}
                              onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') void finishRename(p, true); if (e.key === 'Escape') { e.preventDefault(); void finishRename(p, false); } }}
                              onBlur={() => void finishRename(p, true)} aria-label="Project name" data-testid="pp-rename" />
                          : <span className="pp-name">{p.name}</span>}
                        {/* (start-26) Counts that are zero left out; Information lists every count. */}
                        <span className="pp-meta">{d && d.events ? `${d.events} ${d.events === 1 ? 'event' : 'events'} · ` : ''}{d && d.shots ? `${d.shots} ${d.shots === 1 ? 'shot' : 'shots'} · ` : ''}{when(p.modified)}</span>
                      </div>
                      <OnlineMark p={online.of(p.id)} />
                      <button className="pp-more" aria-label="More" title="More" data-testid={`pp-more-${p.id}`}
                        onClick={(e) => { e.stopPropagation(); setChosen(p.id); const r = e.currentTarget.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 2, preventDefault: () => undefined }, menuFor(p)); }}
                        onDoubleClick={(e) => e.stopPropagation()}><Icon name="more" /></button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </>}
            {view === 'examples' && (
              <div className="pp-rows">
                <p className="muted pp-note"><Help said label="About the examples" text="Finished projects to explore and change; Build and open makes your own copy." /></p>
                {examples.filter((x) => match(x.name)).map((x) => (
                  <div key={x.id} className="pp-row example-row">
                    <div><b>{x.name}</b><div className="muted">{x.about}</div></div>
                    <button disabled={!!building || !!jobFor('example')} onClick={() => example(x.id)} data-testid={`example-${x.id}`}>{building === x.id || jobFor('example', x.id) ? 'Building…' : 'Build and open'}</button>
                  </div>
                ))}
              </div>
            )}
            {view === 'deleted' && (
              <div className="pp-rows">
                <p className="muted pp-note">Deleted projects are kept here for 30 days, then removed for good.</p>
                {!deleted.length && <div className="pp-empty">Nothing here.</div>}
                {deleted.filter((d) => match(d.name)).map((d) => (
                  <div key={d.key} className="pp-row" data-testid={`deleted-${d.key}`}>
                    <div><b>{d.name}</b><div className="muted">Deleted {when(d.deleted).replace(/^(Today|Yesterday)/, (w) => w.toLowerCase())} · removed for good in {daysLeft(d.deleted)} {daysLeft(d.deleted) === 1 ? 'day' : 'days'}</div></div>
                    <span className="pp-row-tools">
                      <button onClick={() => void restore(d)} data-testid={`restore-${d.key}`}>Restore</button>
                      {/* (start-39) Set apart from Restore, in red. */}
                      <button className="pp-purge" onClick={() => setAsking({ purge: d })} data-testid={`purge-${d.key}`}>Delete for good…</button>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {view === 'home' && current && <footer className="pp-foot">
            {/* (starmap-124) One New project (at the top), one close (×, Esc); a project's place is under Information. */}
            {/* (dialogs-67, D555) No folder path here (Projects folder… shows it on hover); (start-16) Open only when it can open. */}
            <span className="pp-where" />
            <button className="pp-open" onClick={() => open(current)} data-testid="pp-open">{current.id === openId ? 'Go back to it' : 'Open'}</button>
          </footer>}
        </main>
        {infoOn && view === 'home' && (
          <aside className="pp-info" aria-label="Information" data-testid="pp-info">
            <div className="pp-info-head">Information</div>
            {!current && <div className="muted">Choose a project.</div>}
            {current && <>
              <div className="pp-info-name">{current.name}</div>
              <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <div className="pp-sep" />
              <div className="muted">Location</div>
              {/* (start-32) Lines broken at the slashes, not inside a name. */}
              <div className="pp-path" data-testid="pp-path">{current.dir.split(/(?<=[\\/])/).map((part, i) => <span key={i}>{part}<wbr /></span>)}</div>
              {/* (start-34) Real buttons: reached with Tab. */}
              <div className="pp-links"><button className="link" onClick={() => reveal(current)} data-testid="pp-reveal">Show in folder</button><button className="link" onClick={() => copyPath(current)} data-testid="pp-copy">Copy</button></div>
            </>}
          </aside>
        )}
      </div>
      <input ref={picker} type="file" accept="image/*" hidden data-testid="pp-thumbnail-file"
        onChange={(e) => { const f = e.target.files?.[0], p = pictureFor.current; if (f && p) void setPicture(p, f); }} />
      {asking === 'new' && <NewProject onClose={() => setAsking(null)} />}
      {onlineOpen && <OnlineDialog online={online} onClose={() => setOnlineOpen(false)} />}
      {asking && typeof asking === 'object' && 'del' in asking && (
        <Modal title="Delete project" onClose={() => setAsking(null)}>
          <p><b>Delete “{asking.del.name}”?</b></p>
          <p className="muted">It is kept in Recently deleted for 30 days{asking.backups ? `, with its ${asking.backups} ${asking.backups === 1 ? 'backup' : 'backups'},` : ''} and can be restored from there.</p>
          <div className="modal-actions"><button onClick={() => setAsking(null)}>Cancel</button><button className="pp-danger" autoFocus onClick={() => void remove(asking.del)} data-testid="pp-delete-ok">Delete</button></div>
        </Modal>
      )}
      {asking && typeof asking === 'object' && 'versions' in asking && <VersionsDialog project={asking.versions} onClose={() => setAsking(null)} />}
      {asking && typeof asking === 'object' && 'purge' in asking && (
        <Modal title="Delete for good" onClose={() => setAsking(null)}>
          <p><b>Delete “{asking.purge.name}” for good?</b></p>
          <p className="muted">Its file, versions and backups are removed from the computer. This cannot be undone.</p>
          <div className="modal-actions"><button onClick={() => setAsking(null)}>Cancel</button><button className="pp-danger" onClick={() => void purge(asking.purge)} data-testid="pp-purge-ok">Delete for good</button></div>
        </Modal>
      )}
    </div>
    {!over && <div className="start-notes plan-only"><NotesCell /></div>}
    </div>
  );
}

function NewProject({ onClose }: { onClose: () => void }) {
  const s = useStore();
  // (dialogs-72) A name is there already, selected, so typing replaces it.
  const [name, setName] = useState(() => { const taken = new Set(s.projects.map((p) => p.name)); let n = 'New project', i = 2; while (taken.has(n)) n = `New project ${i++}`; return n; });
  const [busy, setBusy] = useState(false);
  // (start-12, start-13, D552) The name is optional: left empty, the project takes its first map's name.
  const create = async () => {
    setBusy(true);
    try { await s.createProject(name.trim()); } catch (e) { s.toast((e as Error).message, 'error'); setBusy(false); }
  };
  return (
    <Modal title="New project" onClose={() => { if (!busy) onClose(); }}>
      <label>Project name (you can leave it empty)<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void create(); }} placeholder="Named after its first map" data-testid="project-name" /></label>
      <p className="muted small-note" title={`Kept in ${s.projectsDir}`}>Next you choose its first map: the Earth, the Earth through time, a planet of your own, a plan, the stars… It can be renamed at any time.</p>
      <div className="modal-actions"><button onClick={onClose} disabled={busy}>Cancel</button><button className="primary" disabled={busy} onClick={create} data-testid="project-create">Choose its first map <span className="key">Enter</span></button></div>
    </Modal>
  );
}

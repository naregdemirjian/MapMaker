// The desktop app (Electron main process). It hosts the same local data service as the browser
// version, in this process, and shows the interface in the app's own window. Nothing else differs:
// the interface still talks to the service over HTTP on this computer only (127.0.0.1).
//
// Run in development:  node scripts/build.mjs && npx electron .
import { app, BrowserWindow, shell, Menu, dialog, screen, ipcMain } from 'electron';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { createAppServer } from '../server/http.ts';
import { readPlace, startRect, projectRect, menuTemplate, type WindowPlace } from './window-place.ts';

declare const __APP_VERSION__: string;
const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

// Tests and power users may choose another projects folder.
const projectsDir = process.env.MAPMAKER_PROJECTS || join(app.getPath('documents'), 'Map Maker Projects');
const staticDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui');
// A stable address keeps the interface's remembered views (they are stored per address).
const PREFERRED_PORT = Number(process.env.MAPMAKER_PORT || 4317);
/** (D440) The window at the start, with the projects alone in it: the popup's own size (the interface fills it). */
const START_SIZE: [number, number] = [1180, 760];

// The terrain, conditions and the globe are drawn with WebGL2. Where the graphics card cannot be used
// (no driver, a blocked one, a machine without one), Chromium draws WebGL in software only when allowed
// to: allowed here, as the window shows nothing but Map Maker's own pages.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
// (D900) When a graphics card resets (Windows does so to a card busy for about two seconds), Chromium otherwise
// refuses WebGL to the page that was drawing until the app starts again: the galaxy's 3D, the globe and the terrain
// then rebuild on the card at once instead.
app.disableDomainBlockingFor3DAPIs();

// (D345) A planet's land in detail is worked out for minutes in the window's background workers. Windows and
// Chromium slow a window that is covered, minimised or not in front (lower priority, timers held back, on some
// processors only the slow cores): the work then took several times as long while the user did something else.
// Map Maker's window is never slowed for being out of sight.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

if (!app.requestSingleInstanceLock()) {
  // Map Maker is already open: that window is brought forward instead (see 'second-instance').
  app.quit();
} else {
  let window: BrowserWindow | null = null;
  const chooseFolder = async (start?: string) => {
    const r = window
      ? await dialog.showOpenDialog(window, { title: 'Where should Map Maker export?', defaultPath: start, properties: ['openDirectory', 'createDirectory'] })
      : await dialog.showOpenDialog({ title: 'Where should Map Maker export?', defaultPath: start, properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0] ?? null;
  };
  // (D640) A linked file opened in the computer's own program for its kind (Electron says when there is none), and a
  // program chosen to open files with: on Windows a program file, on the Mac an application.
  const openFile = async (path: string) => { const why = await shell.openPath(path); return why ? `It could not be opened: ${why}` : null; };
  const chooseProgram = async () => {
    const o = { title: 'Which program should open the file?', defaultPath: process.platform === 'darwin' ? '/Applications' : process.platform === 'win32' ? process.env.ProgramFiles : '/usr/bin', properties: ['openFile' as const], ...(process.platform === 'win32' ? { filters: [{ name: 'Programs', extensions: ['exe'] }] } : {}) };
    const r = window ? await dialog.showOpenDialog(window, o) : await dialog.showOpenDialog(o);
    return r.canceled ? null : r.filePaths[0] ?? null;
  };
  // Downloaded terrain tiles (D101) are kept with the app's own data, not among the projects.
  // (And the satellite photographs' tiles, D138.)
  // (D440) The window opens small, with the projects alone in it, and is made full once a project is open.
  // (Once: a window the user then makes smaller stays as they left it when another project is opened.)
  let madeFull = false;
  // (D610, continuity-18) The screen the window was last on, and its size and place with a project open, kept in the
  // app's own data between runs.
  const placeFile = join(app.getPath('userData'), 'window-place.json');
  const place: WindowPlace = (() => { try { return readPlace(readFileSync(placeFile, 'utf8')); } catch { return {}; } })();
  const keepPlace = () => {
    const w = window;
    if (!w || w.isDestroyed() || w.isMinimized() || w.isFullScreen()) return;
    place.displayId = screen.getDisplayMatching(w.getBounds()).id;
    if (madeFull) { place.bounds = w.getNormalBounds(); place.maximized = w.isMaximized(); }
    try {
      mkdirSync(dirname(placeFile), { recursive: true });
      writeFileSync(`${placeFile}.tmp`, JSON.stringify(place));
      renameSync(`${placeFile}.tmp`, placeFile);
    } catch { /* the place is not worth a fault */ }
  };
  let placeTimer: ReturnType<typeof setTimeout> | null = null;
  const keepPlaceSoon = () => { if (placeTimer) clearTimeout(placeTimer); placeTimer = setTimeout(() => { placeTimer = null; keepPlace(); }, 800); };
  const windowFull = () => {
    if (madeFull || !window || window.isDestroyed()) return;
    madeFull = true;
    if (window.isMaximized() || window.isFullScreen()) return;
    // (D610) The size and place it had with a project open last time, when that is still on a screen.
    const kept = projectRect(place, screen.getAllDisplays());
    if (kept) {
      window.setBounds(kept.bounds);
      if (kept.maximized) window.maximize();
      return;
    }
    window.maximize();
    // (Where nothing maximises windows, as on a Linux screen without a window manager: the whole work area.)
    setTimeout(() => {
      if (window && !window.isDestroyed() && !window.isMaximized() && !window.isFullScreen()) window.setBounds(screen.getDisplayMatching(window.getBounds()).workArea);
    }, 500);
  };
  const { server, registry, online } = createAppServer({ projectsDir, staticDir, appVersion: version, chooseFolder, chooseProgram, openFile, windowFull, settingsFile: join(app.getPath('userData'), 'kept-settings.json'), tileCacheDir: join(app.getPath('userData'), 'terrain-tiles'), photoCacheDir: join(app.getPath('userData'), 'photo-tiles') });

  const listen = (port: number, attempts = 20): Promise<string> => new Promise((resolve, reject) => {
    const onError = (e: NodeJS.ErrnoException) => {
      if (e.code === 'EADDRINUSE' && attempts > 0) resolve(listen(port + 1, attempts - 1));
      else reject(e);
    };
    server.once('error', onError);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', onError);
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    });
  });

  const open = async () => {
    let url: string;
    try {
      url = await listen(PREFERRED_PORT);
    } catch (e) {
      dialog.showErrorBox('Map Maker could not start', (e as Error).message);
      app.quit();
      return;
    }
    console.log(`Map Maker ${version} is running at ${url} (projects: ${projectsDir})`);
    // (D610) Small and centred, with the projects alone in it, on the screen it was last on.
    const start = startRect(place, screen.getAllDisplays(), screen.getPrimaryDisplay(), START_SIZE);
    window = new BrowserWindow({
      x: start.x, y: start.y, width: start.width, height: start.height, minWidth: 1000, minHeight: 640, title: 'Map Maker', backgroundColor: '#1d1d1d', show: false,
      // No title bar of the system's own (white on Windows) above Map Maker's top bar (D214): the top bar is the title
      // bar, the window's minimise, maximise and close buttons drawn over its right end in its colours (on a Mac, the
      // three buttons at its left), and the bar leaves room for them.
      titleBarStyle: 'hidden',
      titleBarOverlay: process.platform === 'darwin' ? true : { color: '#232323', symbolColor: '#e0e0e0', height: 24 },
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, preload: join(dirname(fileURLToPath(import.meta.url)), 'preload.cjs') },
    });
    // (D503, comfort-1, comfort-8) The interface size the page asks for: the whole window zoomed, and the window's own
    // buttons as tall as the top bar (24 pixels at 100 %).
    ipcMain.on('ui-size', (ev, f: unknown) => {
      if (!window || window.isDestroyed() || ev.sender !== window.webContents || typeof f !== 'number' || !(f >= 0.9 && f <= 1.5)) return;
      window.webContents.setZoomFactor(f);
      if (process.platform !== 'darwin') { try { window.setTitleBarOverlay({ color: '#232323', symbolColor: '#e0e0e0', height: Math.round(24 * f) }); } catch { /* not on this system */ } }
    });
    window.once('ready-to-show', () => { window?.show(); });
    // The window only ever shows Map Maker itself; any other address opens in the normal browser.
    window.webContents.setWindowOpenHandler(({ url: target }) => { void shell.openExternal(target); return { action: 'deny' }; });
    // (input-19, D497) A right-click in a text box: the usual small text menu (the window has none of its own).
    window.webContents.on('context-menu', (_ev, p) => {
      if (!p.isEditable || !window || window.isDestroyed()) return;
      const f = p.editFlags;
      Menu.buildFromTemplate([
        { role: 'cut', enabled: f.canCut }, { role: 'copy', enabled: f.canCopy }, { role: 'paste', enabled: f.canPaste },
        { type: 'separator' }, { role: 'selectAll', enabled: f.canSelectAll },
      ]).popup({ window });
    });
    window.webContents.on('will-navigate', (ev, target) => { if (!target.startsWith(url)) { ev.preventDefault(); void shell.openExternal(target); } });
    // (D502, continuity-7) Closing the window while long jobs run (the page says so with beforeunload): asked first,
    // in the app's own words, what would be lost; "Keep working" the default.
    let closingAsked = false;
    window.webContents.on('will-prevent-unload', (ev) => {
      if (closingAsked) { ev.preventDefault(); return; }
      const w = window;
      if (!w || w.isDestroyed()) { ev.preventDefault(); return; }
      void w.webContents.executeJavaScript('window.__mapMakerJobs ? window.__mapMakerJobs() : null', true).catch(() => null).then(async (jobs: { text?: string } | null) => {
        if (!window || window.isDestroyed()) return;
        const r = await dialog.showMessageBox(window, {
          type: 'warning', title: 'Work under way', message: 'Long work is under way in Map Maker.',
          detail: jobs?.text || 'Closing Map Maker stops it, and what it has done so far is lost.',
          buttons: ['Keep working', 'Stop it and close'], defaultId: 0, cancelId: 0, noLink: true,
        });
        if (r.response === 1 && window && !window.isDestroyed()) { closingAsked = true; window.close(); }
      });
    });
    // (D502, longwork-38) A running job's progress on Map Maker's icon in the taskbar or the Dock.
    const bar = setInterval(() => {
      const w = window;
      if (!w || w.isDestroyed()) return;
      void w.webContents.executeJavaScript('window.__mapMakerJobs ? window.__mapMakerJobs() : null', true).then((j: { share: number | null; count: number } | null) => {
        if (!window || window.isDestroyed()) return;
        if (!j || !j.count) window.setProgressBar(-1);
        else window.setProgressBar(j.share == null ? 2 : Math.max(0.01, Math.min(1, j.share)));
      }, () => undefined);
    }, 2000);
    for (const ev of ['move', 'resize', 'maximize', 'unmaximize'] as const) window.on(ev as 'move', keepPlaceSoon);
    window.on('close', () => { if (placeTimer) { clearTimeout(placeTimer); placeTimer = null; } keepPlace(); });
    window.on('closed', () => { clearInterval(bar); window = null; });
    await window.loadURL(url);
  };

  app.on('second-instance', () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  app.on('window-all-closed', () => app.quit());
  // (D11000, D11002) What changed goes online before Map Maker quits: the quitting waits for it (half a minute at
  // most: the rest goes next time), then the projects are closed as before.
  let leaving = false;
  app.on('will-quit', (e) => {
    if (leaving) return;
    leaving = true;
    e.preventDefault();
    const end = () => {
      try { registry.closeAll(true); server.close(); } finally { app.exit(0); }
    };
    void Promise.race([online.saveChanged(), new Promise((r) => setTimeout(r, 30_000))]).then(end, end);
  });

  // (D610, continuity-20) No menu bar on Windows and Linux (the top bar is the app's menu); on a Mac the standard app,
  // Edit and Window menus, so that Cmd+Q quits and Cmd+C, Cmd+V work in text boxes.
  const menu = menuTemplate(process.platform);
  Menu.setApplicationMenu(menu ? Menu.buildFromTemplate(menu as Electron.MenuItemConstructorOptions[]) : null);
  void app.whenReady().then(open);
}

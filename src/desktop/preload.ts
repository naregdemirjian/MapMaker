// (D503, comfort-1) The desktop window's one call into the page: the interface size. The page asks; the main process
// zooms the window and makes its own buttons as tall as the top bar (comfort-8). Sandboxed: only this is given.
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('mapMakerDesktop', {
  setUiSize: (f: number) => { if (typeof f === 'number' && Number.isFinite(f)) ipcRenderer.send('ui-size', f); },
});

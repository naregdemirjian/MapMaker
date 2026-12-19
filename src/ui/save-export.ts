// (D577, feedback-27) A picture, drawing or film saved into the project's exports folder, as posters and exports are:
// "Saved" said only once the file is really written, with "Show in folder". With no project open (or the service not
// there), handed to the browser to save instead, and said so in those words (not "Saved").
import { Api } from './api.ts';
import { store } from './store.ts';

/** Written into a new folder of the project's exports (`folder`: its name), then said, with Show in folder. */
export async function saveToExports(folder: string, file: string, blob: Blob, what = `"${file}"`): Promise<boolean> {
  const projectId = store.projectId;
  const safe = file.replace(/[^\w\- .]+/g, ' ').replace(/\s+/g, ' ').trim() || 'picture';
  if (projectId) {
    try {
      const job = await Api.startSend(projectId, folder);
      await Api.sendFile(projectId, job.job, safe, new Uint8Array(await blob.arrayBuffer()));
      const { dir } = await Api.endSend(projectId, job.job);
      store.result(`Saved ${what} in the project's exports.`, { label: 'Show in folder', run: () => void Api.showFolder(projectId, 'exports', dir) });
      return true;
    } catch (e) {
      store.toast(`${what} could not be saved: ${(e as Error).message}`, 'error');
      return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = safe;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  store.result(`${what} handed to the browser to save.`);
  return true;
}

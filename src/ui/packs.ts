// Packs with their files (D646): a pack saved with the pictures its stamps, starts, own symbols and picture patterns
// use; brought into a project with them (each file put in the project under the same name, which is its content's
// hash, so that what names it finds it); the shared library every project sees.
import { Api, type LibraryPack } from './api.ts';
import { assetUrl } from '../render-engine/assets.ts';
import { packOf, packFrom, type Pack } from '../domain/flat-kinds.ts';
import { packFileNames, assetNamesIn, startFrom, type MyStart } from '../domain/flat-pack.ts';
import type { World } from '../world-model/world.ts';

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(text: string): Uint8Array {
  const s = atob(text), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** A project's library as a pack, with the files it uses. Files that cannot be read are left out and counted. */
export async function packWithFiles(world: World, name: string): Promise<{ pack: Pack; missing: number }> {
  const pack: Pack = packOf(world, name), files: NonNullable<Pack['files']> = [];
  let missing = 0;
  for (const file of packFileNames(pack)) {
    try {
      const res = await fetch(assetUrl(file));
      if (!res.ok) { missing++; continue; }
      files.push({ name: file, data: toB64(new Uint8Array(await res.arrayBuffer())) });
    } catch { missing++; }
  }
  if (files.length) { pack.version = 2; pack.files = files; }
  return { pack, missing };
}

/** Put a pack's files (all, or those named) into a project. Returns how many were put. */
export async function bringFiles(pack: Pick<Pack, 'files'>, projectId: string, only?: readonly string[]): Promise<number> {
  let n = 0;
  for (const f of pack.files ?? []) {
    if (only && !only.includes(f.name)) continue;
    await Api.uploadAsset(projectId, new File([fromB64(f.data) as BlobPart], f.name));
    n++;
  }
  return n;
}

/** A pack read from a text; null: not a pack. */
export function packOfText(text: string): Pack | null {
  try { return packFrom(JSON.parse(text)); } catch { return null; }
}

/** The packs of the shared library (none if the server cannot list them). */
export async function sharedPacks(): Promise<LibraryPack[]> {
  try { return await Api.library(); } catch { return []; }
}

/**
 * A start kept in a pack of the shared library, ready to make a map from: its files are put in the project first.
 */
export async function sharedStart(file: string, id: string, projectId: string): Promise<MyStart> {
  const pack = packOfText(await Api.libraryPack(file));
  const row = pack?.saved?.find((x) => x.block === 'start' && x.id === id);
  const start = row ? startFrom(row.props) : null;
  if (!pack || !start) throw new Error('That start is no longer in the shared library.');
  await bringFiles(pack, projectId, assetNamesIn(JSON.stringify(start)));
  return start;
}

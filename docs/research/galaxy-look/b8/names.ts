// (D3030) Which program of the card's is which: the name its source has in the software, found by how it ends.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(import.meta.dirname, '../../../../src/space');
const files = readdirSync(SRC).filter((f) => /^galaxy.*\.ts$/.test(f)).map((f) => ({ f, text: readFileSync(join(SRC, f), 'utf8') }));
/** The name of one shader: of the constant (or function) whose text ends as it does. */
function nameOf(src: string): string {
  const end = src.trimEnd();
  // (a piece of it near its end that stands in the software's text as it is: nothing was put in there)
  for (let k = end.length; k > 60 && k > end.length - 1500; k -= 20) {
    const piece = end.slice(k - 60, k);
    for (const { f, text } of files) { const at = text.indexOf(piece); if (at < 0 || text.indexOf(piece, at + 1) >= 0) continue; const before = text.slice(0, at), all = [...before.matchAll(/(?:^|\n)(?:export )?(?:const|function) (\w+)/g)]; const m = all[all.length - 1]; if (m) return `${m[1]}${f.startsWith('galaxy6') ? '' : ' (before)'}`; }
  }
  return `? ${end.slice(-40).replace(/\s+/g, ' ')}`;
}
const FLAGS = ['OWN', 'CLOSE', 'LIFTED', 'SWAYS', 'TINTED', 'KEPT', 'LAIN', 'SLIGHT'];
/** The name of a program: its fragment shader's where it goes over a whole picture, else its vertex shader's; with what it was made for. */
export function programName(sources: readonly string[]): string {
  const [vs = '', fs = ''] = sources, named = nameOf(vs), f = nameOf(fs), v = /^PAINTED_VS/.test(named) && !/u_tiles/.test(vs) ? 'PARCEL_VS' : named, flags = FLAGS.filter((x) => new RegExp(`#define ${x}\\b`).test(vs + fs));
  return `${/^(FULL_VS|WHOLE_VS|FULLSCREEN_VS)/.test(v) ? f : v}${/u_blocks/.test(vs) ? ' of a piece' : ''}${flags.length ? ` +${flags.join('+')}` : ''}`;
}

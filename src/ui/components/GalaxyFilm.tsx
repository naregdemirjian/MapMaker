// (D922, the Galaxy Studio's step 17b) The studio's Film… sheet: a simple film of the galaxy as designed, from the
// view shown: the camera round it or through it; its length, size, how fine its frames are drawn and its file. Each
// frame is a full picture through the one final path (as Render… and posters), so a film takes far longer to make
// than to watch: said, with the time here once this computer has been timed. Under way, its progress, Stop and Resume
// are in the header and the status bar; the film goes on if the studio is closed. The choices are kept on this
// computer (as Render…'s, space-30).
import { useState } from 'react';
import type { Camera } from '../../render-engine/camera.ts';
import type { GalaxySettings } from '../../space/galaxy.ts';
import { appearanceOf } from '../../space/galaxy-look.ts';
import { FILM_LENGTHS, FILM_MOVES, FILM_SIZES, filmPlanned, type FilmMove } from '../../presentation/galaxy-film.ts';
import { RENDER_QUALITIES } from '../galaxy-render-job.ts';
import { filmBlocked, filmGuess, makeFilmOf, useGalaxyFilm } from '../galaxy-film-job.ts';
import type { VideoFormat } from '../../export/video-codecs.ts';
import { timeWords } from '../jobs.ts';
import { Help } from './Help.tsx';

interface FilmChoice { move: FilmMove; seconds: number; size: string; samples: number; format: VideoFormat }
const KEY = 'mapmaker.galaxyFilm';
const DEFAULT: FilmChoice = { move: 'round', seconds: 10, size: '720', samples: 48, format: 'mp4' };
function kept(): FilmChoice {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<FilmChoice> | null;
    return {
      move: FILM_MOVES.some((m) => m.id === v?.move) ? v!.move! : DEFAULT.move,
      seconds: FILM_LENGTHS.some((n) => n === v?.seconds) ? v!.seconds! : DEFAULT.seconds,
      size: FILM_SIZES.some((s) => s.id === v?.size) ? v!.size! : DEFAULT.size,
      samples: RENDER_QUALITIES.some((q) => q.key === v?.samples) ? v!.samples! : DEFAULT.samples,
      format: v?.format === 'webm' ? 'webm' : 'mp4',
    };
  } catch { return DEFAULT; }
}

/** The sheet, under the header's Film… button. `camera`: the view shown, which the film starts from. */
export function GalaxyFilmSheet({ g, camera, radius, name, onClose }: { g: GalaxySettings; camera: Camera; radius: number; name: string; onClose: () => void }) {
  const [c, setC] = useState<FilmChoice>(kept);
  const f = useGalaxyFilm();
  const choose = (patch: Partial<FilmChoice>) => { const n = { ...c, ...patch }; setC(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* (not kept) */ } };
  const size = FILM_SIZES.find((s) => s.id === c.size)!.size;
  const p = filmPlanned(size, c.seconds, c.samples), guess = filmGuess(p.units, g);
  const blocked = filmBlocked();
  const make = () => {
    void makeFilmOf({ galaxy: g, look: appearanceOf(g.appearance), camera, radius, name: name.trim() || 'the galaxy', move: c.move, seconds: c.seconds, size, samples: c.samples, format: c.format });
    onClose();
  };
  return (
    <div className="gs-menu gs-film" role="dialog" aria-label="A film of the galaxy" data-testid="gs-film-sheet">
      <h4>A film of the galaxy</h4>
      <label className="range-row" title={FILM_MOVES.find((m) => m.id === c.move)!.tip}>Camera
        <select value={c.move} onChange={(e) => choose({ move: e.target.value as FilmMove })} data-testid="gs-film-move">
          {FILM_MOVES.map((m) => <option key={m.id} value={m.id} title={m.tip}>{m.name}</option>)}
        </select>
      </label>
      <label className="range-row">Length
        <select value={c.seconds} onChange={(e) => choose({ seconds: Number(e.target.value) })} data-testid="gs-film-length">
          {FILM_LENGTHS.map((n) => <option key={n} value={n}>{n} seconds</option>)}
        </select>
      </label>
      <label className="range-row">Size
        <select value={c.size} onChange={(e) => choose({ size: e.target.value })} data-testid="gs-film-size">
          {FILM_SIZES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label className="range-row" title="How finely each frame is drawn, as for Render…: Quick is grainier and much quicker">Quality
        <select value={c.samples} onChange={(e) => choose({ samples: Number(e.target.value) })} data-testid="gs-film-quality">
          {RENDER_QUALITIES.map((q) => <option key={q.key} value={q.key}>{q.label}</option>)}
        </select>
      </label>
      <label className="range-row">File
        <select value={c.format} onChange={(e) => choose({ format: e.target.value as VideoFormat })} data-testid="gs-film-format">
          <option value="mp4">MP4: plays everywhere</option>
          <option value="webm">WebM: for the web</option>
        </select>
      </label>
      <p className="muted gs-film-line" data-testid="gs-film-line">
        {c.move === 'round' ? 'From the view shown, once round.' : 'Heading as the view shown, low over the disc.'} {p.frames.toLocaleString('en-GB')} frames, each a full picture: {guess ? `about ${timeWords(guess)} here.` : 'it takes much longer to make than to watch.'}
        <Help text="One exposure and the same grain for the whole film, so nothing flickers. Stop holds it and Resume carries on; it goes on if the studio is closed, and is saved in the project's exports." />
      </p>
      {(blocked || (f.note && !f.running)) && <p className="muted" data-testid="gs-film-note">{blocked ?? f.note}</p>}
      <div className="row-buttons">
        <button className="primary" onClick={make} disabled={!!blocked} data-testid="gs-film-make">Make the film</button>
        <button onClick={onClose} data-testid="gs-film-cancel">Cancel</button>
      </div>
    </div>
  );
}

// The typefaces shipped with the software (data/fonts): the same files draw the screen and every
// export, so lettering looks the same on every computer whatever fonts it has installed.

interface Face { family: string; weight: number; style: string; file: string; range: string }

let loading: Promise<boolean> | null = null;
let ready = false;

/** Whether the shipped typefaces are loaded (until then, text is drawn in a stand-in from the computer). */
export function fontsReady(): boolean {
  return ready;
}

/**
 * Load every shipped typeface, once. Resolves to true when all are in; to false when some could not
 * be loaded (text then falls back to the computer's own fonts, and nothing else is affected).
 */
export function ensureFonts(baseUrl = 'data/fonts/'): Promise<boolean> {
  if (loading) return loading;
  if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) return (loading = Promise.resolve(false));
  loading = fetch(`${baseUrl}fonts.json`)
    .then((r) => { if (!r.ok) throw new Error('The list of typefaces could not be loaded.'); return r.json() as Promise<Face[]>; })
    .then((faces) => Promise.allSettled(faces.map((f) => {
      const face = new FontFace(f.family, `url("${baseUrl}${f.file}")`, { weight: String(f.weight), style: f.style, unicodeRange: f.range });
      document.fonts.add(face);
      return face.load();
    })))
    .then((results) => { ready = true; return results.every((r) => r.status === 'fulfilled'); })
    .catch(() => { ready = true; return false; });
  return loading;
}

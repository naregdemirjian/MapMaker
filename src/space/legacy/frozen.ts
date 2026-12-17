// Frozen copies (D489) of the random numbers and the names that today's galaxies were made with, so that a change to
// the app's own (src/presentation/looks.ts `seeded`, src/space/invented.ts `nameMaker`, shared with other maps) never
// renames or moves a kept galaxy's star systems. Copied unchanged; do not change them.

/** A random source from a seed (a copy of `seeded` as it was on 16 December 2026). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const START = ['Ka', 'Ve', 'Tor', 'Al', 'Ser', 'Mi', 'Dra', 'Ory', 'Zen', 'Lu', 'Ca', 'Thal', 'Ny', 'Ar', 'Bel', 'Cor', 'Eph', 'Gal', 'Hy', 'Is', 'Jor', 'Kel', 'Lyr', 'Mor', 'Nax', 'Ost', 'Pyr', 'Quel', 'Rhe', 'Sel', 'Tav', 'Ul', 'Vor', 'Wyn', 'Xe', 'Yr', 'Zar', 'Ae', 'Bra', 'Cyr'];
const MIDDLE = ['ra', 'li', 'ne', 'to', 'va', 'ri', 'do', 'sa', 'mi', 'the', 'lo', 'na', 'ce', 'ru', 'ma', 'di'];
const END = ['n', 's', 'x', 'th', 'ra', 'ia', 'on', 'us', 'is', 'ar', 'el', 'or', 'ion', 'eth', 'a', 'e', 'ix', 'ane'];

/** Names made from syllables (a copy of `nameMaker` as it was on 16 December 2026). */
export function nameMaker(rnd: () => number): (bright: boolean) => string {
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const used = new Set<string>();
  return (bright: boolean): string => {
    for (let tries = 0; tries < 20; tries++) {
      const n = pick(START) + (rnd() < 0.55 ? pick(MIDDLE) : '') + pick(END);
      if (!used.has(n)) { used.add(n); return n; }
    }
    for (;;) {
      const n = `${bright ? 'Star' : 'KX'}-${Math.floor(1000 + rnd() * 9000)}`;
      if (!used.has(n)) { used.add(n); return n; }
    }
  };
}

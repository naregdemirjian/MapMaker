// Reference data the data service itself needs. Only one thing so far: the bundled catalogue of real
// stars, read when a project from before file format 4 is upgraded (its star maps pointed at the
// catalogue instead of holding their stars).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkStarFile, OLD_CATALOGUE_FILE, type StarFile } from '../world-model/stars.ts';

export interface ProjectResources { starCatalogue(): StarFile }

// The catalogue as those maps showed it: 978 stars within 50 light-years (new maps use the wider one).
const STAR_FILE = join('stars', OLD_CATALOGUE_FILE);

/**
 * Finds the catalogue in the given data folder, or failing that beside this program: as built
 * (dist/ui/data next to the service, or one level up from the desktop app) and as source (data/).
 */
export function projectResources(dataDir?: string): ProjectResources {
  let cached: StarFile | null = null;
  return {
    starCatalogue(): StarFile {
      if (cached) return cached;
      const here = dirname(fileURLToPath(import.meta.url));
      const places = [...(dataDir ? [dataDir] : []), join(here, 'ui', 'data'), join(here, '..', 'ui', 'data'), join(here, '..', '..', 'data'), join(process.cwd(), 'data')];
      for (const dir of places) {
        const file = join(dir, STAR_FILE);
        if (!existsSync(file)) continue;
        const parsed = JSON.parse(readFileSync(file, 'utf8')) as StarFile;
        checkStarFile(parsed);
        return (cached = parsed);
      }
      // Not damage to the project: a file of Map Maker itself is missing.
      throw Object.assign(new Error("Map Maker's star catalogue file is missing, so this project's star map cannot be brought up to date. Install Map Maker again and reopen the project."), { status: 500, code: 'missing-data' });
    },
  };
}

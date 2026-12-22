// Step 2 (D13002): a war on the globe. The globe draws the map's picture when it is entered, so each photograph is a
// fresh visit: the war placed in one look, the globe entered, a place looked down on from so many km up.
//   OUT_DIR=<folder> node globe.mjs <port> <look> <lon> <lat> <km up> <name> [count]
import { open } from '../lib.mjs';
import { placeWar, WAR_DAY } from './war.mjs';
const [port, look, lon, lat, up, name, count] = process.argv.slice(2);
const a = await open(port);
await placeWar(a, Number(count ?? 1000), look, {});
// (The globe's first move after it is entered is lost: asked twice.)
await a.globe(Number(lon), Number(lat), Number(up), WAR_DAY + 1, 5000);
await a.globe(Number(lon), Number(lat), Number(up), WAR_DAY + 1, 16000);
await a.shootArea(`globe-${name}-${look}`);
console.log(JSON.stringify(await a.run(() => ({ ...window.__disasterLooks.lastLooks }))), [...new Set(a.errs)].join('\n').slice(0, 600));
await a.b.close();

// A worker of s3.ts: tiles of a planet's ground with their kinds of land.
import { parentPort, workerData } from 'node:worker_threads';
const R0 = workerData.root;
const { groundTile } = await import(`${R0}/src/planet/detail/ground.ts`);
parentPort!.on('message', (job: any) => { const r = groundTile(job, { kinds: true, climate: true }); parentPort!.postMessage(r); });
parentPort!.postMessage('ready');

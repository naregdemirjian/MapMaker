// The same studio galaxies in the look before this one: ask <port> old <width>x<height> <name of the try> '<{"a":{"start":"lens","rings":[{"where":1}]}}>' 89.9,-60,0 [latitude,longitude,zoom ...]
const [size, name, list, ...views] = A, [W, H] = size.split('x').map(Number), out = [];
for (const [id, o] of Object.entries(JSON.parse(list))) for (const v of views) { const t = performance.now(), [lat, lon, zoom = 0] = v.split(',').map(Number); await B.png(`${name}-${id}-${v}`, await B.oldOf(o, lat, lon, zoom, W, H, true), W, H); out.push(`${id} ${v}: ${Math.round(performance.now() - t)} ms`); }
return out.join('\n');

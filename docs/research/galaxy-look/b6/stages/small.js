// The app's own small pictures (GalaxyThumb.tsx, a map's card), made by its engine with the look on: ask <port> small <width>x<height> <name of the try> '<{"m51":{"start":"m51"}}>' 28,-60,0.35 [latitude,longitude,zoom[,framed as a galaxy so large (light-years)] ...]
const [size, name, list, ...views] = A, [W, H] = size.split('x').map(Number), out = [];
try { for (const [id, o] of Object.entries(JSON.parse(list))) for (const v of views) { const t = performance.now(), [lat, lon, zoom = 0.35, radius] = v.split(',').map(Number); await B.png(`${name}-${id}-${v}`, await B.smallOf(o, lat, lon, zoom, W, H, radius), W, H); out.push(`${id} ${v}: ${Math.round(performance.now() - t)} ms`); } } finally { B.smallDone(); }
return out.join('\n');

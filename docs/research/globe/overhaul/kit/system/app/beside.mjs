// The world the camera is at with another behind it, as a hand could turn the globe: args { behind: name, far: radii, side, up: degrees, toward: share of the way to look from the one to the other, fov, shot }.
export default async ({ page, args, world, still, screen, out, wait, at }) => {
  const id = await world(args.behind);
  const got = await page.evaluate(({ id, far, side, up, toward, fov }) => {
    const v = window.__globe, sys = v.sys, t = v.settings.time, here = sys.stand(t), there = sys.stand(t, id), rad = Math.PI / 180;
    const sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b) => a.map((x, i) => x + b[i]), k = (a, s) => a.map((x) => x * s), len = (a) => Math.hypot(...a), norm = (a) => k(a, 1 / len(a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const d = norm(sub(there.at, here.at)), r = norm(cross(d, [0, 0, 1])), u = cross(r, d);
    const back = add(add(k(d, -Math.cos(side * rad) * Math.cos(up * rad)), k(r, Math.sin(side * rad) * Math.cos(up * rad))), k(u, Math.sin(up * rad)));
    const eye = add(here.at, k(back, far * here.R)), a = norm(sub(here.at, eye)), b = norm(sub(there.at, eye)), fwd = norm(add(k(a, 1 - toward), k(b, toward)));
    const right = norm(cross(fwd, u)), top = cross(right, fwd);
    v.view = sys.view({ eye, fwd, up: top, fov }, t); v.touch();
    return { wide: (2 * Math.asin(Math.min(1, there.R / len(sub(there.at, eye))))) / rad, here: (2 * Math.asin(here.R / len(sub(here.at, eye)))) / rad, apart: Math.acos(a.reduce((s, x, i) => s + x * b[i], 0)) / rad };
  }, { id, far: args.far ?? 4, side: args.side ?? 12, up: args.up ?? 6, toward: args.toward ?? 0.4, fov: args.fov ?? 50 });
  await wait(300); await still(); if (args.shot) await screen(args.shot, { type: 'jpeg', out });
  return { ...got, ...(await at()) };
};

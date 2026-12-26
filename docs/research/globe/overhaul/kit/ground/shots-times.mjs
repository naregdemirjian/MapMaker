// The views timed for step 9 (README.md): the invented planet `sim:-` (names h-), `system:home` (t-), the real Earth (e-), `solar` (s-).
const set = { clouds: true, rings: false }, bare = { clouds: false, rings: false }, T = '2026-06-21T06:00:00Z', ev = { side: 'evening' };
export default [
  { name: 'h-whole', whole: [30, 3.2, 45, 0.2], set, time: T },
  { name: 'h-day', to: [150.5, 9.8], sun: 50, ...ev, km: 410, far: 700, turn: 60, fov: 58, set },
  { name: 'h-low', to: [150.5, 9.8], sun: 6, ...ev, km: 410, far: 700, turn: 75, fov: 58, set },
  { name: 'h-low-bare', to: [150.5, 9.8], sun: 6, ...ev, km: 410, far: 700, turn: 75, fov: 58, set: bare },
  { name: 'h-sea', to: [148, 6], sun: 45, ...ev, km: 410, far: 500, turn: 0, fov: 58, set },
  { name: 'h-down', to: [60, 8], sun: 40, ...ev, km: 410, down: true, turn: 0, fov: 58, set },
  { name: 'h-down-2300', to: [60, 8], sun: 40, ...ev, km: 2300, down: true, turn: 0, fov: 58, set },
  { name: 't-whole', whole: [30, 3.2, 45, 0.2], set, time: T },
  { name: 't-low', to: [118, 12.7], sun: 6, ...ev, km: 410, far: 700, turn: 75, fov: 58, set },
  { name: 't-sea', to: [100, -20], sun: 35, ...ev, km: 410, far: 500, turn: 0, fov: 58, set },
  { name: 'e-whole', whole: [30, 3.2, 45, 0.2], set, time: T },
  { name: 'e-day', to: [86, 28], sun: 45, ...ev, km: 410, far: 700, turn: 60, fov: 58, set, time: T },
  { name: 'e-low', to: [86, 28], sun: 5, ...ev, km: 410, far: 700, turn: 75, fov: 58, set, time: T },
  { name: 'e-down', to: [-60, -5], sun: 45, ...ev, km: 600, down: true, turn: 0, fov: 58, set, time: T },
  { name: 's-saturn', world: 'saturn', whole: [40, 5, 45, 0.3], time: '2000-01-01T15:37:00Z' },
  { name: 's-saturn-far', world: 'saturn', whole: [40, 9, 30, 0.35], time: '2000-01-01T15:37:00Z' },
  { name: 's-jupiter', world: 'jupiter', whole: [40, 5, 34, 0.2], time: '2000-01-01T15:37:00Z' },
];

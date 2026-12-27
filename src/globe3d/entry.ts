// The globe's own bundle (D444, P11): built apart from the app (dist/ui/globe3d.js) and loaded only when the Globe
// studio first opens, so the app starts and runs as before. The studio's panels (src/ui/components/Globe*.tsx) call
// what is exported here; nothing in it reaches into the app.
export { GlobeView, DEFAULT_SETTINGS, PRESETS, presetView, type GlobeSettings, type Stats, type SpeedRow, type Preset } from './view.ts';
export { sound as soundView, eclipseView, overPlace, type View, type Projector, type Footprint } from './camera.ts';
export { findEclipse, type Eclipse, type EclipseKind, type EclipseType } from './eclipses.ts';
export { filmLegs, filmOrder } from './system-films.ts';
export { unsupportedReason } from './renderer.ts';

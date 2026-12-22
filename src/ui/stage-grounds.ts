// The stage's backgrounds (D7003, D7007): `map`: a pale sea, with the real land under an event's change.
export const BACKGROUNDS = [
  { id: 'dark', name: 'Near-black', color: '#17181b' }, { id: 'black', name: 'Black', color: '#000000' }, { id: 'darkgrey', name: 'Dark grey', color: '#3b3e44' }, { id: 'grey', name: 'Grey', color: '#6f7277' }, { id: 'white', name: 'White', color: '#ffffff' }, { id: 'map', name: 'Pale map', color: '#c9d8df' },
] as const;
export const PALE_LAND = '#ece8dc', PALE_SEA = '#c9d8df';
export type BackgroundId = (typeof BACKGROUNDS)[number]['id'];

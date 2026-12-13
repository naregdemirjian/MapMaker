// Bringing star maps from file format 3 to format 4.
//
// Until format 4 a star map only pointed at the bundled catalogue: its stars were not in the project.
// From format 4 the stars are the project's own rows. This works out, for the map spaces of an older
// file, the rows that make the same map in the new form: the catalogue's stars copied in (exactly as
// catalogued, positions locked), lanes re-keyed from catalogue numbers to those rows, and the
// "featured" stars turned into a group. Row ids are derived from the map's id and the catalogue
// number, so upgrading the same file twice gives the same rows; restoring an older backup into an
// upgraded project therefore changes only what really differs.
import type { MapSpaceRow, StarRow, StarGroupRow, StarGroupMemberRow, EntityTypeRow } from './schema.ts';
import type { Snapshot } from './world.ts';
import { worldSettings } from './world-settings.ts';
import { DEFAULT_STAR_MAP, laneKey, type StarMapSettings } from './star-map.ts';
import { seedsFromCatalogue, seedToRow, type StarFile } from './stars.ts';

export interface StarUpgrade { spaces: Array<{ before: MapSpaceRow; after: MapSpaceRow }>; stars: StarRow[]; groups: StarGroupRow[]; members: StarGroupMemberRow[] }

export const FEATURED_GROUP_COLOR = '#ffd27a';

/** The id a catalogue star gets on a map when an older file is upgraded. */
export function upgradedStarId(spaceId: string, catalogueId: number): string {
  return `star_h${catalogueId}_${spaceId.replace(/^space_/, '')}`;
}

export function upgradeStarMapsTo4(spaces: MapSpaceRow[], catalogue: () => StarFile): StarUpgrade {
  const out: StarUpgrade = { spaces: [], stars: [], groups: [], members: [] };
  for (const space of spaces) {
    if (space.kind !== 'plane') continue;
    const all = worldSettings(space);
    const old = all.stars ?? {};
    const real = old.catalogue !== 'none';
    const known = new Set<number>();
    if (real) {
      const file = catalogue();
      const seeds = seedsFromCatalogue(file);
      file.stars.forEach((s, i) => { known.add(s[0]); out.stars.push(seedToRow(seeds[i], upgradedStarId(space.id, s[0]), space.id)); });
    }
    const lanes: Array<[string, string]> = [];
    for (const l of Array.isArray(old.lanes) ? old.lanes : []) {
      if (!Array.isArray(l) || l.length !== 2 || !known.has(l[0]) || !known.has(l[1]) || l[0] === l[1]) continue;
      const key = laneKey(upgradedStarId(space.id, l[0]), upgradedStarId(space.id, l[1]));
      if (!lanes.some((x) => x[0] === key[0] && x[1] === key[1])) lanes.push(key);
    }
    const featured = [...new Set((Array.isArray(old.featured) ? old.featured : []).filter((n): n is number => known.has(n as number)))];
    let depthFor = 'all';
    if (featured.length) {
      const groupId = `sgrp_feat_${space.id.replace(/^space_/, '')}`;
      out.groups.push({ id: groupId, space_id: space.id, name: 'Featured', color: FEATURED_GROUP_COLOR, sort_order: 0, created_seq: 1, visible: 1, style: JSON.stringify({ ring: true, named: true }) });
      for (const n of featured) { const star = upgradedStarId(space.id, n); out.members.push({ id: `${groupId}|${star}`, group_id: groupId, star_id: star }); }
      if (old.depthFor === 'featured') depthFor = groupId;
    }
    const stars: StarMapSettings = {
      ...DEFAULT_STAR_MAP,
      names: old.names !== false,
      heights: old.heights === true,
      faintest: typeof old.faintest === 'number' && Number.isFinite(old.faintest) ? old.faintest : null,
      lanes,
      laneArcs: old.laneArcs !== false,
      laneDistances: old.laneDistances !== false,
      stalks: old.stalks === true,
      depthFor,
    };
    out.spaces.push({ before: space, after: { ...space, settings: JSON.stringify({ ...all, stars }) } });
  }
  return out;
}

/** Upgrade a whole snapshot read from an older file, in memory (used when restoring an older version or backup). */
export function upgradeSnapshotTo4(s: Snapshot, catalogue: () => StarFile): Snapshot {
  const up = upgradeStarMapsTo4(s.map_space ?? [], catalogue);
  const changed = new Map(up.spaces.map((c) => [c.after.id, c.after]));
  return {
    ...s,
    map_space: (s.map_space ?? []).map((r) => changed.get(r.id) ?? r),
    star: [...(s.star ?? []), ...up.stars],
    star_group: [...(s.star_group ?? []), ...up.groups],
    star_group_member: [...(s.star_group_member ?? []), ...up.members],
  };
}

// Bringing a file from format 4 to format 5 (borders from held stars).
//
// Nothing stored changes shape: claims are a new kind of effect and border settings live in a layer's
// style. The one row every project needs is the built-in type for an area nobody may hold.

export const ZONE_ENTITY_TYPE: EntityTypeRow = { id: 'zone', name: 'Neutral zone or keep-clear area', category: 'political', builtin: 1 };

/** The entity type rows a format 4 file lacks (none if it already has them, so upgrading twice changes nothing). */
export function typeRowsFor5(existing: EntityTypeRow[]): EntityTypeRow[] {
  return existing.some((t) => t.id === ZONE_ENTITY_TYPE.id) ? [] : [{ ...ZONE_ENTITY_TYPE }];
}

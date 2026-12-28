// The long hand-drawn coast roads of a plan project, for the picture of the plan.
import { cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
const S = '../../../../../../src/', E = process.env.EX + '/projects/';
const { ProjectRegistry } = await import(S + 'server/projects.ts'), { World } = await import(S + 'world-model/world.ts'), flat = await import(S + 'domain/flat.ts');
for (const c of process.argv.slice(2)) {
  rmSync(E + 'tmp-' + c, { recursive: true, force: true }); cpSync(E + c + '/plan.mapmaker', E + 'tmp-' + c + '/plan.mapmaker', { recursive: true });
  const reg = new ProjectRegistry(E + 'tmp-' + c), info = (reg as any).list()[0], w = World.fromSnapshot(reg.get(info.id).snapshot()), id = [...w.all('map_space')].find((x: any) => x.kind === 'plane').space_id ?? [...w.all('map_space')].find((x: any) => x.kind === 'plane').id;
  const long = flat.thingsOf(w, id).filter((t: any) => t.kind === 'road' && t.props.straight && t.geom.length > 120).map((t: any) => t.geom);
  const j = JSON.parse(readFileSync(E + c + '.json', 'utf8')); j.strokes = [...j.strokes.filter((g: any) => g.length <= 120), ...long]; writeFileSync(E + c + '.json', JSON.stringify(j)); console.log(c, long.map((g: any) => g.length)); reg.closeAll(); rmSync(E + 'tmp-' + c, { recursive: true, force: true });
}

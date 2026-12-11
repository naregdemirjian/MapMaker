// The globe's shaders within what every graphics card must allow (D394): a program may read 16 pictures at most
// (WebGL2's least, and all Direct3D gives on Windows). One over, and the globe is not drawn at all there, while the
// test machines, which draw in software through Vulkan, allow more and show nothing wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airShader, compositeShader, TRANSMITTANCE_FS, MULTISCAT_FS, NORMALS_FS, DOWN_FS, UP_FS, FINAL_FS, STARS_FS, STARS_VS, FULLSCREEN_VS } from '../src/globe3d/shaders.ts';

/** The pictures a shader's source declares (each `uniform sampler… a, b;` counted name by name). */
function pictures(src: string): string[] {
  const names: string[] = [];
  for (const m of src.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?sampler\w+\s+([^;]+);/g)) names.push(...m[1].split(',').map((n) => n.trim()));
  return names;
}

test('no program of the globe reads more than 16 pictures, the most Direct3D allows (D394)', () => {
  const programs: Record<string, string[]> = {
    trans: [FULLSCREEN_VS, TRANSMITTANCE_FS], ms: [FULLSCREEN_VS, MULTISCAT_FS], normals: [FULLSCREEN_VS, NORMALS_FS],
    air: [FULLSCREEN_VS, airShader()], comp: [FULLSCREEN_VS, compositeShader()], down: [FULLSCREEN_VS, DOWN_FS], up: [FULLSCREEN_VS, UP_FS],
    final: [FULLSCREEN_VS, FINAL_FS], stars: [STARS_VS, STARS_FS],
  };
  for (const [name, [vs, fs]] of Object.entries(programs)) {
    const n = new Set(pictures(fs)).size, v = new Set(pictures(vs)).size;
    assert.ok(n <= 16, `${name} reads ${n} pictures in its fragment shader`);
    assert.ok(v <= 16 && n + v <= 32, `${name}: ${v} in its vertex shader, ${n + v} in all`);
  }
  // (The scene's own count, so that a picture added is seen here first.)
  assert.equal(new Set(pictures(compositeShader())).size, 16);
});

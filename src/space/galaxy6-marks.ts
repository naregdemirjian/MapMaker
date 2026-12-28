// Marks set behind some work on the graphics card, and asked whether that work is done (D3033). A mark can be lost: Apple's
// cards never tell of one whose work they broke off (a card kept busy for too long, a computer that slept). What waited for
// it waited for good: a map's coarse picture stayed as it was. So each has a limit; what was laid behind it is then fetched
// all the same, and waited for as ever.

/** So long after it was set (ms) a mark that has not been told as done counts as lost. */
export const LOST_MS = 5e3;
const since = new WeakMap<WebGLSync, number>();
/** A mark behind all the card has been given by now. */
export function mark6(gl: WebGL2RenderingContext): WebGLSync { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; if (f) since.set(f, performance.now()); return f; }
/** Whether the card says that it is done with it (a browser tells only between two of the page's tasks). */
export const told6 = (gl: WebGL2RenderingContext, f: WebGLSync): boolean => gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED;
/** Whether it was set so long ago that it will never tell. */
export const lost6 = (f: WebGLSync): boolean => performance.now() - (since.get(f) ?? Infinity) > LOST_MS;
/** Whether what waits for it may go on. */
export const done6 = (gl: WebGL2RenderingContext, f: WebGLSync | null): boolean => !f || told6(gl, f) || lost6(f) || gl.isContextLost();

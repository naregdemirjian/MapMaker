// A file made in memory from a video writer's writes (D405: the globe's films, saved by the browser as a download).
// The MP4 and WebM writers (mp4-mux.ts, webm-mux.ts) append their bytes in order and write a few of them again at
// the end (the sizes of boxes, the length): appended pieces are kept as they come, and the bytes written again are
// laid over them when the file is asked for.
import type { WriteAt } from './mp4-mux.ts';

export class MemoryFile {
  private parts: Uint8Array[] = [];
  private starts: number[] = [];
  private again: Array<[number, Uint8Array]> = [];
  /** The file's size so far, in bytes. */
  size = 0;

  readonly write: WriteAt = (at, bytes) => {
    if (at === this.size) {
      this.starts.push(at);
      this.parts.push(bytes.slice());
      this.size += bytes.length;
    } else if (at >= 0 && at + bytes.length <= this.size) this.again.push([at, bytes.slice()]);
    else throw new Error(`A video file cannot be written at ${at} (it is ${this.size} bytes long).`);
  };

  /** The file's bytes, the bytes written again laid over those first written. */
  bytes(): Uint8Array {
    const out = new Uint8Array(this.size);
    this.parts.forEach((p, i) => out.set(p, this.starts[i]));
    for (const [at, b] of this.again) out.set(b, at);
    return out;
  }

  /** The file as a Blob of a type (the pieces let go: the file is made once). */
  blob(type: string): Blob {
    const b = new Blob([this.bytes() as BlobPart], { type });
    this.parts = []; this.starts = []; this.again = [];
    return b;
  }
}

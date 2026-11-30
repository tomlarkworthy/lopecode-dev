// The module the pool engine runs, one copy on each Worker. Copy poolIndex of poolSize computes the rows y with
// y % poolSize === poolIndex: rows spread over the whole picture, so each copy gets rows near the set (slow) and
// far from it (fast). Each part says poolSize, so the page knows how many parts make one picture.
type View = { readonly cx: number; readonly cy: number; readonly span: number };
// key: what the page compares to know which picture a part is of
type Job = { readonly width: number; readonly height: number; readonly maxIter: number; readonly view: View; readonly key: string };
type Part = { readonly key: string; readonly size: number; readonly index: number; readonly rows: readonly (readonly [number, Uint8ClampedArray])[] };
// the page gives job; this one (no rows) is what the module computes where it is not given one
const job = (): Job => ({ width: 0, height: 0, maxIter: 0, view: { cx: -0.75, cy: 0, span: 3.5 }, key: "" });

// Escape-time Mandelbrot for row y, four bytes (RGBA) per pixel. The smooth iteration count goes through a cosine
// palette, dark indigo far out through steel blue to gold near the set; points that never escape are black.
const rowOf = () => (job: Job, y: number): Uint8ClampedArray => {
  const { width, height, maxIter, view } = job;
  const out = new Uint8ClampedArray(width * 4);
  const scale = view.span / width;
  const ci = view.cy + (y - height / 2) * scale;
  for (let x = 0; x < width; x++) {
    const cr = view.cx + (x - width / 2) * scale;
    let zr = 0, zi = 0, i = 0;
    while (i < maxIter && zr * zr + zi * zi < 256) {
      const t = zr * zr - zi * zi + cr;
      zi = 2 * zr * zi + ci;
      zr = t;
      i++;
    }
    const at = x * 4;
    out[at + 3] = 255;
    if (i < maxIter) {
      const nu = i + 1 - Math.log2(Math.log2(zr * zr + zi * zi) / 2);
      const t = Math.sqrt(nu / 64);
      out[at] = 255 * (0.5 + 0.45 * Math.cos(6.2832 * (t + 0.2)));
      out[at + 1] = 255 * (0.45 + 0.38 * Math.cos(6.2832 * (t + 0.3)));
      out[at + 2] = 255 * (0.4 + 0.25 * Math.cos(6.2832 * (t + 0.5)));
    }
  }
  return out;
};

// this copy's rows of the picture
const band = (job: Job, rowOf: (job: Job, y: number) => Uint8ClampedArray, poolIndex: number, poolSize: number): Part => ({
  key: job.key, size: poolSize, index: poolIndex,
  rows: Array.from({ length: Math.max(0, Math.ceil((job.height - poolIndex) / poolSize)) }, (_, k): readonly [number, Uint8ClampedArray] => [poolIndex + k * poolSize, rowOf(job, poolIndex + k * poolSize)]),
});

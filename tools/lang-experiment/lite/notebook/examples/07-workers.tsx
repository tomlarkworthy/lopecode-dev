// The picture is computed by @tomlarkworthy/soundscript-mandelbrot-band on the pool engine: one copy of that module
// on each Worker, each given the same job. This module asks for the picture and puts the parts together.
const width = () => 640;
const height = () => 420;
const maxIter = (): StateCell<number> => state(600);

// The view (the band module's type): the point of the plane at the centre of the picture, and the width of the plane
// that the picture shows.
const home = () => (): View => ({ cx: -0.75, cy: 0, span: 3.5 });
const view = (home: () => View): StateCell<View> => state<View>(home());

// What every copy computes. The key names the picture; a part of another picture has another key.
const job = (width: number, height: number, maxIter: number, view: View): Job => ({ width, height, maxIter, view, key: `${width} ${height} ${maxIter} ${view.cx} ${view.cy} ${view.span}` });
// One instance on the pool: each value of bands.band is one copy's part.
const bands = (poolEngine, job: Variable<Job>) => poolEngine.instantiate("@tomlarkworthy/soundscript-mandelbrot-band", { job });

// Each copy's last part. One copy's parts arrive in the order it computed them, so a copy's part of the current
// picture is never replaced by an older one; a copy still on an old picture holds an old key until it catches up.
const got = (): StateCell<Map<number, Part>> => state<Map<number, Part>>(new Map());
const takePart = (got: State<Map<number, Part>>) => action((p: Part) => got.update((m) => new Map([...m, [p.index, p]])));
const showBands = (bands, takePart: Action<[Part]>) => on(bands.band, takePart);

// The picture of the current job, when every copy's part of it is in (each part says how many copies there are); null before.
const image = (got: Map<number, Part>, job: Job): Uint8ClampedArray | null => {
  const parts = [...got.values()].filter((p) => p.key === job.key);
  if (parts.length === 0 || parts.length < (parts[0]?.size ?? 1)) return null;
  const out = new Uint8ClampedArray(job.width * job.height * 4);
  for (const p of parts) for (const [y, r] of p.rows) out.set(r, y * job.width * 4);
  return out;
};

const setMaxIter = (maxIter: State<number>) => action((s: string) => maxIter.set(Number(s)));

// A click on the picture zooms in two times; the point clicked becomes the centre. x and y are canvas pixels.
const zoomIn = (view: State<View>, width: number, height: number) =>
  action((p: PointerData) => view.update((v) => ({ cx: v.cx + (p.x - width / 2) * (v.span / width), cy: v.cy + (p.y - height / 2) * (v.span / width), span: v.span / 2 })));
const zoomOut = (view: State<View>) => action(() => view.update((v) => ({ ...v, span: v.span * 2 })));
const reset = (view: State<View>, home: () => View) => action(() => view.set(home()));

// The picture is drawn by the page; this transparent canvas lies on it and takes the clicks. Neither canvas is scaled,
// so a CSS pixel of the click is a canvas pixel.
const clicks = (width: number, height: number, zoomIn: Action<[PointerData]>) => (
  <canvas width={width} height={height} style="position:absolute;left:0;top:0;cursor:zoom-in" onPointerDown={zoomIn} />
);
const app = (maxIter: number, view: View, setMaxIter: Action<[string]>, zoomOut: Action<[]>, reset: Action<[]>) => (
  <div>
    <label>
      iterations <input type="range" min={50} max={3000} step={50} value={maxIter} onInput={setMaxIter} /> <output>{maxIter}</output>
    </label>{" "}
    <button onClick={zoomOut}>zoom out</button> <button onClick={reset}>reset</button>{" "}
    <output>{`zoom ${3.5 / view.span}×, centre ${view.cx.toFixed(8)} ${view.cy < 0 ? "−" : "+"} ${Math.abs(view.cy).toFixed(8)}i`}</output>
  </div>
);

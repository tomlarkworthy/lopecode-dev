// One of each kind of variable the runner makes. Press the button and see which cells run again.
const count = (): StateCell<number> => state(0);
const bump = (count: State<number>) => action(() => count.update((c) => c + 1));
const doubled = (count: number) => count * 2;
const stamped = (doubled: number, now) => `${doubled} at ${Math.round(now())} ms`;
const side = () => 3;
const scale = (count: number) => count + 1;
const area = (side: number, scale: number) => side * side * scale;
// The same area, computed by an instance of @tomlarkworthy/soundscript-area on hereEngine (a second Runtime on this
// thread). side and scale are fed to the instance; on gives each value of its area to setAreaHere.
const areaOf = (hereEngine, side: Variable<number>, scale: Variable<number>) => hereEngine.instantiate("@tomlarkworthy/soundscript-area", { side, scale });
const areaHere = (): StateCell<number> => state(0);
const setAreaHere = (areaHere: State<number>) => action((a: number) => areaHere.set(a));
const showAreaHere = (areaOf, setAreaHere: Action<[number]>) => on(areaOf.area, setAreaHere);
const app = (count: number, bump: Action<[]>, stamped: string) => (
  <div>
    <button onClick={bump}>bump</button> <output>count {count}, {stamped}</output>
  </div>
);

// A state cell holds a value that actions change. Its value is a dependency like any other cell.
function count(): StateCell<number> {
  return state(0);
}

// A parameter typed State<number> receives the reference, not the value, and is not a dependency.
// Writes are legal only inside action(...).
const increment = (count: State<number>) => action(() => count.update((c) => c + 1));
const clear = (count: State<number>) => action(() => count.set(0));

// An action reads state with read(...): save stores the count as it is when save is called.
const saved = (): StateCell<number> => state(0);
const save = (count: State<number>, saved: State<number>) => action(() => saved.set(read(count)));

// The view is a value: a tree of elements, rebuilt whenever count or saved changes.
const app = (count: number, saved: number, increment: Action<[]>, clear: Action<[]>, save: Action<[]>) => (
  <div>
    <button onClick={increment}>add one</button> <button onClick={clear} disabled={count === 0}>clear</button>{" "}
    <output>{count}</output> <button onClick={save}>save</button> <span>saved {saved}</span>
  </div>
);

const twice = (count: number) => count * 2;

// The state that keeps the values.
const trail = () => state<readonly number[]>([]);

// The action that writes the state.
const remember = (trail: State<readonly number[]>) => action((n: number) => { trail.set([...read(trail), n]); });

// An events cell at the end of the chain. It runs again when twice changes, and yields the new value.
const twiceEvents = function* (twice: number) { yield twice; };

// A listener. The runtime calls remember one time for each value that twiceEvents yields.
const onTwice = (twiceEvents: Events<number>, remember: Action<[number]>) => on(twiceEvents, remember);

const trailView = (trail: readonly number[]) => <p>Values of twice so far: {trail.join(", ")}</p>;

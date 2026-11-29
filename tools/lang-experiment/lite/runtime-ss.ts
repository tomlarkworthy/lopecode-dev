// The runtime's SoundScript cells (runtime.ss.ts, events.ss.ts, store.ss.ts, render.ss.ts, cross.ss.ts) and the pool's: their types.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type { Shape, PointerLike, Ptr, Place, Compiler, Data } from "./runtime.ss.ts";
export type { Delivery, DeliveryEvent, Effect } from "./events.ss.ts";
export type { StoreState, StoreEvent, StoreEffect, StoreRecord, Seen } from "./store.ss.ts";
export type { Key, Props, Kid, Drawn, PropOp, ChildOp } from "./render.ss.ts";
export type { ValueSeen, Dispatch } from "./cross.ss.ts";
export type { PoolState, PoolEvent, PoolEffect, PoolResult } from "./pool.ss.ts";

// The cells' values, for tsc and an editor: the cell files import them from here. Bun takes the values from rt.ts
// cells(), and the build drops a cell file's imports. This file does not run: `cells` has no value.
import type { Linked } from "./rt.ts";
import type * as C0 from "./cross.ss.ts";
import type * as C1 from "./events.ss.ts";
import type * as C2 from "./freeze.ts";
import type * as C3 from "./pool.ss.ts";
import type * as C4 from "./render.ss.ts";
import type * as C5 from "./runtime.ss.ts";
import type * as C6 from "./store.ss.ts";
declare const cells: Linked<typeof C0> & Linked<typeof C1> & typeof C2 & Linked<typeof C3> & Linked<typeof C4> & Linked<typeof C5> & Linked<typeof C6>;
export const { describeSeen, elemShape, fnPlan, isSoleMiss, memberTakes, mismatchText, primFits, propStep,
  soleMembers, tagDispatch, thrownText, triesMember, trimPath, unionMiss, emptyDelivery, handleAtKey,
  liveEventsCount, pullingCount, runningCount, step, sweepCandidates, SsMap, SsSet, SsURL, closure, deepFreeze,
  methods, out, yielded, answeredOf, newPool, poolStep, childOps, drawnTag, keepsNode, propOps, DOM_EVENTS,
  compileFor, deepEqual, flat, orderKeyed, rejected, published, freezeAt, publishedAt, madeFnIn, evaluating, freeze,
  borrow, emptyStore, storeStep, isIdle, committedOf, updateSees, readSees, refPlan, mut } = cells;

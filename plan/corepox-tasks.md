# Corepox — working task list

Updated 2026-08-23. Ticked only when verified, not when written.

## Now

- [x] **The bank the original shipped, resynthesised — 2026-08-23.** Tom: "We had some sound
      effects as well, put them in corepox-audio and make them easily triggered and wire in a few."

      **The samples are not in the repo.** `vendor/corepox/fmod/corepox/` holds `Build/GUIDs.txt`
      and `Metadata/` only — no `.wav`, `.ogg`, `.bank` or `.aiff` anywhere under it. What survives
      is 20 event names with GUIDs, 171 `AudioFile` records carrying source filename, length, rate
      and channel count, and **exactly one** event definition: `LAZER_FIRE`
      (`Metadata/Event/{f8c946c0-…}.xml`). From that one file the round-robin size (7 sounds), the
      event length (0.58s), the pitch offset (+0.6 st), the pitch randomiser (±2.083 st) and the
      voice cap (maxVoices 2, stealing on) are all read off the project rather than chosen.

      `@tomlarkworthy/corepox-audio` is 20 WebAudio recipes over one shared noise buffer and a
      tanh waveshaper — no samples, no files, no new attachments. `sfx("EXPLOSION")` is the whole
      interface; `sfx.drain(world)` plays a queue; `sfxBoard` gives every event a button and a QA
      handle. 15 of the 20 events are matched to a filename group (`Explosion 1..4`,
      `Menue Button 1..7`, `Component Info 1..3`, `Wires`, `Nav_*`); 5 have no recoverable source
      and each says so in its own comment. **Every timbre is invented** — there is no reference
      audio in the repo to check one against, and the module header says that first.

      **Sound is opt-in by region, and defaults off — 2026-08-24.** Tom: "the audio is
      firing in the background all the time and I can't find the source. I want it only for
      the corepox-app play." Six call sites mount a `battlefield` and four are demo cells that
      run forever: `corepox-duel` and `corepox-mining` are booted mains, so their demos were
      firing lazers over the landing page from panes nobody had open (measured: 61 + 44 plays
      in 12s on a default boot, attributed by stack trace to `corepox-duel:424` and
      `corepox-mining:549`). A battlefield now plays only when it is mounted inside
      `[data-cpx-sound]`, which `corepox-app-impl` puts on its `.cx-app` shell; `api.sound`
      forces it either way. The region test walks through shadow boundaries, because
      `Element.closest` stops at the shadow root and lopepage mounts panes inside one. The
      queue is drained either way, so a silent battlefield never sits on a full ring. Default
      boot after the change: 0 played, 3 battlefields on the landing page, all in-region.

      Checked differentially rather than by absence: two identical duels mounted in the SAME
      page, one appended to the live `.cx-app` shell and one to a detached div, played **157
      and 0**, both rings fully drained. `tools/corepox/corepox-audio-check.ts` runs the same
      comparison on one duel across two time windows — 102 queued / 0 played with the marker
      off, 77 / 77 with it on — so a pass cannot come from the duel simply being quiet.
      Driving the app's map into a real encounter headlessly is still not solved: node
      selection works but JUMP never enables under synthetic pointer events, so the
      end-to-end play-through is not gated.

      Wired to the three events the C# fires from the combat path, at the same lines:
      `EXPLOSION` on a Brain reaching 0hp and `Block_Break` on anything else
      (`ShipComponent.cs:95-98`, beside the core burst), and `LAZER_FIRE` at the muzzle
      (`LaserFn.cs:19`, `TurretFn.cs:69`). The engine only *records* — `World.sound()` pushes to a
      24-deep ring — and `battlefield`'s draw drains it, so a headless run fills a capped array and
      never touches WebAudio.

      Gated two ways. `tools/corepox/corepox-audio-queue.ts` (no browser) holds the queue contract: the
      right event per death, the point read BEFORE `reindex` moves the hull, a hull split is
      silent, and the ring stays capped drained or not. `tools/corepox/corepox-audio-check.ts` renders
      every recipe through an `OfflineAudioContext` and asserts a **non-silent, non-clipping**
      buffer — "it did not throw" would have passed a mis-scheduled envelope, which produces exact
      silence and no error. It also instruments the drain in a live duel: 161 queued, 161 played,
      0 left, deepest 6 of 24.

- [x] **The Radar measured from 3.0 tiles off its own ring — 2026-08-23.** Tom: "the radar dotted
      lines are not coming from the component center. The radar should be measuring relative to its
      center and the dotted line should be visualizing this."

      `SENSOR` is written `+y FORWARD`, to match the art it was measured off. `geom.rot` is
      documented "clockwise-positive in **+Y-DOWN** space". `sensorOf` passed the offset straight
      through, so the sensor landed 1.5 tiles *behind* the part instead of 1.5 ahead — **3.0 tiles**
      from the ring the renderer draws, which is worse than applying no offset at all. Fixed by
      negating the y at the call.

      Three independent sources agree on the true position, and they were checked before the sign
      was changed: `Radar.prefab`'s `arrow` (which carries `radar_trace`, the thing RadarFn sizes to
      `nearest.distance - 0.64`) has localPosition **(0.32, 0.96)** world units = **(0.5, 1.5)
      tiles**; the shipped sprite puts the ring centre (+0.494, +1.494) tiles ahead of the pivot;
      and our own drawn art agrees to 0.001 tiles. `tools/corepox/corepox-radar-sensor.ts` is a **DOM**
      gate on purpose — it compares the engine's sensor against where the renderer actually stamps
      the sprite, so it cannot pass by agreeing with a number this repo chose twice. Gap before
      3.0 tiles, after 0.001.

- [ ] **The radar fix costs two missions, and that is a second bug it uncovered.** The
      reference-solution gate goes **11/12 → 9/12** (`tools/corepox/corepox-play-missions.ts`):

      | variant | score | Aim | TwinTurrets | FollowBoss | SideShooter |
      |---|---|---|---|---|---|
      | sensor 1.5 tiles BEHIND (the bug) | 11/12 | loss 25.5s | **win 13.6s** | win 16.8s | win 13.2s |
      | no sensor offset (control) | 10/12 | loss 25.5s | loss 1.4s | win 27.3s | win 6.6s |
      | sensor 1.5 tiles AHEAD (correct) | 9/12 | loss 25.5s | loss 1.4s | timeout | win 6.6s |

      TwinTurrets passes **only** with the sensor behind the part, and fails identically with the
      offset removed — so the old sign was not helping the radar, it was cancelling something else.
      The engine already documents an unresolved geometry error on the other end of that same wire
      (`World.fire`: "half a tile of lateral bias is enough to break the two missions built around
      the radar-to-turret wire"), and Aim and TwinTurrets are exactly those two missions. Aim was
      already failing before any of this.

      Not a ram death: `RAM_DMG = 0` still loses TwinTurrets at 1.4s. The next step is to find what
      kills the player's Brain in 70 ticks, with the turret pivot as the first suspect.
      `tools/corepox/corepox-mission-trace.ts` is currently broken on an over-supplied `PORTS` override and
      needs fixing before it can attribute this.

- [x] **WASDQE was dead on every ship you are taught to build — fixed 2026-08-24.** Tom: "I don't
      think the WASDQE controls work at all. I am struggling to get anything working other than D
      for a small ship with two turrets." `pilotActuators` skipped any Engine with a wire into it.
      That was not a policy, it was an admission: `pilot` runs before `World.step`, and
      `Ship.propagate` rewrites every wired input from its wire, so a throttle the pilot wrote into
      a wired engine was gone before it was read.

      What that cost, measured over every hull this game ships (`tools/corepox/corepox-drive-keys.ts`): of
      the 26 with an engine, **18 answered no key at all** and 22 could not be turned with Q or E.
      Among the 18 is every reference solution the campaign teaches — wiring your engines, which is
      the point of the game, killed your controls. It also explains "nothing but D": the few hulls
      that did answer were ones with unwired engines, and each answered only the directions its
      build happened to have thrust in.

      The claim is now applied AFTER the wires, in `propagate`, and only while a command stands:

          if (this.override) for (const [c, v] of this.override) if (c.hp > 0) c.in.in = v;

      `pilot` takes every engine on the core's island while `cmd.drive` or `cmd.target` is set
      (`pilotActuators(ship, {all: true})`) and sets `ship.override` to what it wants them at; with
      no command it sets `override` to null and a wired ship flies its program untouched, which is
      what the campaign gate checks. The rule is one sentence: **your hands on the stick outrank the
      program, and letting go gives it back.** It lines up with what `corepox-duel` and
      `corepox-mining` already meant by `control === "wired"`.

      After: 0 of the 21 hulls that put an engine on the core's island ignore every key, and the 4
      that still cannot turn are single-engine centreline builds with no torque to give — the
      failure is the build's, which is the property the rest of the flight model already has.
      Gates: `tools/corepox/corepox-drive-keys.ts` (headless, every hull) and
      `tools/corepox/corepox-drive-browser.ts` (real key presses on Avoid, whose engines are both wired —
      Q turns it 131 degrees in a second and W drives it at 4.7 tiles/s, where before the fix
      neither did anything). Campaign gate unchanged at 9/12, same three missions as the muzzle
      change.

- [x] **A rebuild dropped every part's running state, and scrubbing a Constant showed it — fixed
      2026-08-24.** Tom: "turret angle resets itself as the constant is changed, it looks very
      glitchy on the aim mission." `setParam` rebuilds the whole ship on every scrub, deliberately
      (2026-08-21: pausing hides the thing being tuned), and a rebuilt component is a NEW object
      built from the spec. `turret`, `t` and `lock` are running state no spec carries, so all three
      were dropped on every write — the barrel snapped toward zero, and the firing cycle restarted,
      which means a ship being tuned could not shoot at all.

      `rebuild` now carries them across for a component that is still there, matched the same way
      it already matched for `initialParams`. Gate `tools/corepox/corepox-turret-hold.ts` drives ManualAim
      — the mission whose Constant IS wired to the turret's angle — and scrubs it from -60 to -27
      in threes: the barrel tracks to within 0.9 degrees and the cycle runs on. The same gate
      against the old code showed the cycle resetting (t 0.400 -> 0.080) and the barrel wandering
      to -28 while the number had only moved to -49.

- [x] **A turret's bolt leaves the barrel now — 2026-08-23.** Tom: "the turret lazer does not
      seem to spawn lazers out of its barrel properly". `World.fire` emitted from
      `ship.worldOf(c)`, the component's ANCHOR cell, plus `TURRET_MUZZLE` along the aim. The
      renderer hinges the barrel at `TURRET_PIVOT`, which is the gear at the centre of the 2x1
      base — half a tile to the +x side of the anchor and 0.39 tiles up. So the bolt was born
      somewhere the gun is not, and because the offset is fixed in the component frame while the
      barrel turns, the error MOVED with the aim: 0.46 tiles at 60 degrees, 1.63 at -90
      (`tools/corepox/corepox-muzzle.ts` prints the table).

      Both numbers now come from the drawing that is on screen. art_LaserTurret2 hinges the barrel
      on the gear at (112,174) and ends it at x=209, against an anchor at (84,196) and 56 art units
      to the tile: hinge (0.5, -0.393) tiles, barrel 1.732. `fire` takes a `hinge` offset in the
      component's own frame; a gun that does not pivot passes nothing. Gate: drawn muzzle vs engine
      spawn, five poses x seven turret angles, worst gap 0.000 tiles.

      This was tried once before as `TYPES[c.type].pivot` and reverted because it broke Aim and
      TwinTurrets — read at the time as evidence against offsetting at all. The offset was simply
      the wrong one: `pivot` is [0.5, 0.5] from recollection, the art says (0.5, -0.393).

- [ ] **The corrected muzzle makes turrets ACCURATE, and three missions were balanced against
      turrets that missed.** Same day, and it is the reason the campaign gate is 9/12. Measured
      with `tools/corepox/corepox-play-missions.ts` (now seeded, see below), engine-only change, arcs and
      solutions untouched:

      | mission | before | after |
      |---|---|---|
      | Aim | win 4/5 seeds | 0/5 |
      | FollowBoss | 5/5 | 0/5 |
      | TwinTurrets | 5/5 | 0/5 |

      The cause is not self-fire (`self` beam hits went 1 -> 0 on TwinTurrets and 3 -> 0 on
      FollowBoss) and it is not accuracy loss. It is the opposite: a Radar's sensor is the centre
      of its 2x2 top block, +0.5 tiles across from ITS anchor, and a turret's hinge is the centre
      of its 2x1 base, +0.5 across from its own. A radar mounted directly behind a turret therefore
      has its sensor exactly in line with the muzzle, and the mission file already says that is the
      point — "the radar sits directly behind the turret, which is the arrangement that zeroes the
      aim parallax dead ahead". `SHIPS.laserpost` is wired that way verbatim from TwinTurrets.unity.
      Firing from the anchor was defeating a designed alignment by half a tile, and every level was
      tuned with that handicap in place. FollowBoss's boss lands 30 beam hits where it used to land
      10; TwinTurrets' posts destroy the 5-hp Explosive the level bolts to the player's hull with
      their first shot, and it detonates on the player's own core at 1.4s.

      `tools/corepox/corepox-solve.ts TwinTurrets` finds 0 of 140 builds that win, against 1 of 140 before.
      That search is an AUTOPILOT proxy — it does not dodge — so it is evidence the level is harder,
      not proof a human cannot clear it. UNRESOLVED, and it is a balance call: either the three
      levels get re-solved against an accurate gun, or the accuracy is the thing to soften.

- [x] **The missions gate was one long chain of shared randomness — fixed 2026-08-23.**
      `World.rng` defaults to `Math.random` and `tools/corepox/corepox-play-missions.ts` never set it, so
      the twelve missions shared one stream and each result depended on how many draws the eleven
      before it made. Changing ONE mission's spawn arc moved FollowBoss from a 16.8s win to a
      timeout and TwinTurrets from a 13.6s win to a 1.4s loss, neither of which had been touched —
      which is how it was found. `World.rng` is now seeded per (mission, arm, seed), and a mission
      counts as winnable on a MAJORITY of 5 seeds rather than on one draw.

      That second half matters as much as the first. Aim wins on 8 of 60 spawn arcs, the winning
      set differs between two engines, and neighbouring arcs disagree ([-3,3] wins where [-2,2] and
      [-4,4] lose) — so the old comment's "every arc centred on zero wins and every arc centred
      anywhere else loses, which is parallax and not luck" was a conclusion drawn from single draws
      of a chaotic outcome. A winning run there ends with the core on 5 hp of 20 and six beam hits
      landed in the whole mission. The arc is left at [-6,6]; what the level needs is margin.

- [x] **Every run rolls its own galaxy — 2026-08-23.** Tom: "We should get a random seed every
      corepox-app galaxy explore map". `mapParams.seed` was `Inputs.range([1,999], {value: 41})`,
      so the slider defaulted to 41 on every load and every player who ever opened the map explored
      the same 7 stops. It is now `1 + Math.floor(Math.random() * 999)`; the slider still pins a
      seed deliberately, and `genRun` is pure in it, so a run stays stable while it is played.

      The second half was the landing screen. `corepox-app-impl.routePreview` called `genRun()`
      bare, which took the generator's own default of 41 — correct only while the map's default was
      also 41. It now takes the live `mapParams` (added to the corepox-map import loop and to the
      cell's deps), which restores the claim the module documents: the graph on the landing IS the
      board LAUNCH opens.

      Gate: `tools/corepox/corepox-run-seed.ts` — two page loads, seed differs, and in each load the
      landing's `RUN nnn` equals the header of the map LAUNCH mounts (655/655, 426/426). PASS.

      The roll is once per page LOAD, not once per LAUNCH: the shell holds `viewof galaxyMap` as a
      live stateful node, so recomputing `mapParams` would rebuild it and orphan whatever the
      player had going. A per-launch reroll needs a rebuild-safe path or a NEW RUN control inside
      the map. Not done.

- [x] **The core explosion is back, and the duel waits for it — 2026-08-23.** Tom: "The prior
      corepox has an amazing explosion animation when a brain dies. A dual should end shortly after
      that animation plays. We should try to create that effect again but using cheap methods."

      **Recovered whole, not reinvented.** `prefabs/fx/CoreExplosion.prefab` is YAML and its
      MonoBehaviour block carries the three numbers:

      ```
      trails: 120
      radius: 3          <- world units, /0.64 = 4.6875 tiles
      trailTime: 1
      repeat: 0
      ```

      `fx/Explosion.cs` is the whole effect: an initial burst sprite, then `trails` streaks on even
      bearings with +-0.1 rad of jitter, each at `magnitude = 1 - 1/Random.Range(1, 10f)` so most
      are short and a few reach. Each tweens outward on `Ease.OutCubic` while its colour goes to
      clear and its length to zero on `Ease.InCubic`. `ShipComponent.cs:96` fires it in exactly one
      place — a component reaching 0hp **whose name is "Brain"**; everything else plays
      `Block_Break` and no effect.

      What could NOT be recovered: `initial_burst_prefab` and `trail_prefab` are referenced by guid
      and the `.meta` files are not in the repo, so the sprites themselves are unknown. The streak
      length (0.9 tiles at magnitude 1) and the colour ramp are therefore CHOSEN, not measured.

      **Cheap means no particles and no nodes.** The burst is not fed through `stepParticles`: 120
      streaks would be 120 more particle x ship collision tests a tick, for something that must not
      touch anything, and `stepParticles` is already 45% of the frame. Instead `World.fx` records
      that a Brain died at a point, and the renderer draws the streaks into the per-colour lane
      paths it already had. Measured across the burst:

      ```
      +  48ms   120 trails   reach  29px   1 colour band    592 svg nodes
      + 263ms   120 trails   reach 140px   3 colour bands   592 svg nodes
      + 543ms   120 trails   reach 213px   3 colour bands   592 svg nodes
      + 924ms   120 trails   reach 236px   2 colour bands   592 svg nodes
      ```

      Node count is flat at 592 — the whole effect adds seven paths at construction and not one
      node per frame. The reach decelerates 29 -> 140 -> 213 -> 236px, which is OutCubic, and 236px
      is exactly `CORE_R * 0.9 * TILE` — the longest trail arriving at the prefab's radius.

      The angles and magnitudes come from a hash of the trail index, not `Random`, so the same death
      draws the same burst twice and a re-render of a replay cannot differ. No rng is drawn, so
      `corepox-determinism.ts` is byte-identical.

      **The duel now holds `CORE_TIME + 0.15s` after the verdict**, measured at 1168ms. The world is
      NOT stepped during the hold, and that is deliberate: `onEnd` reads the winner's surviving hull
      (`survivingHull(D.a, ...)`) to decide what they carry out, so a second of extra physics after
      the verdict could take parts off a ship that had already won.

      **Two things that were measured wrong first, both recorded.**

      1. *The burst was tied to the view's `speed`.* At `speed: 8` it played the 1s effect in 125ms
         while the hold still waited 1.15s — 146 segments on the first frame and 26 (residue, not
         burst) on every frame after. A death explosion is a beat for the player, not a simulated
         quantity, so it runs on WALL time; the burst and the hold then agree at any speed.
      2. *The probe counted the exhaust plume as part of the burst.* `EXHAUST_RAMP`'s brightest lane
         is `#ffffff` and so is `CORE_RAMP`'s, so filtering the fx layer by stroke colour reported
         125 trails and a 535px reach for an effect that is 29px across on its first frame. The
         core lanes now carry `data-fx="core"` and the probe addresses that.

      A third was mine and the reel corrected it (below): I graded each trail's colour by how far it
      had travelled, which gave a white-hot core with cooling tips. That is a bonfire, not a
      detonation, and it is not what the original does -- `Explosion.cs` tints every trail from one
      sprite and tweens them together. Reverted to ONE band for the whole burst, stepped by age.

      **Colour-matched against the promo reel, 2026-08-23.** Tom: "the promo reel shows the
      explosions." `data/corepox/video/reel-CE4bDuaCGIe.mp4`, 720x720 at 30fps. Finding the right
      frames took two wrong turns worth recording:

      1. A warm-pixel detector found flashes at 10.7s, 46.0s and 55.0s. The first two are static
         taglines, not transients. The effect is not warm-coloured at all, so the detector was
         looking for the wrong thing and found it only by the white core.
      2. Re-detecting on GREEN found a bright starburst at 54.6s and 55.7s, which is where I nearly
         matched the palette to the wrong effect. Those are on the BUILD GRID and they converge
         INWARD -- they are `fx/Placement.cs`, the sparks that land on a component as it is placed
         (`n` trails from a ring at `radius`, `DOColor(clear -> white)`, `DOScaleY` up then down).
         A different effect with its own prefab. Their whole run is ~0.25s.

      The core explosion is at **30.1s**, where a ship dies against open space, and it looks like
      this (25fps, cropped to the death point):

      ```
      +0.12s   a small blazing WHITE disc, the initial_burst sprite
      +0.25s   a ring of short radial streaks, white, interior already dark
      +0.50s   the ring is PINK/MAGENTA and still expanding, decelerating
      +0.90s   dim VIOLET, the streaks shortened to separated dots
      +1.10s   gone
      ```

      Three things read straight off that: it is **white -> pink/magenta -> violet**, it is a **RING
      with a dark interior** rather than a filled starburst, and it runs the **full second** the
      prefab's `trailTime` says -- which also settles that the reel is not sped up, and that the
      ~0.25s green bursts really are a different, shorter effect.

      The ramp is now `#6a3a8f -> #ffffff` and the band steps on age, so the ring is one colour at
      any instant. Streak length went 0.9 -> 0.75 tiles, which is what opens the dark interior.

      **Gates.** `bun tools/corepox/corepox-core-burst.ts` holds the engine half — the event fires for a
      Brain and not an Armour, at the Brain's world point read BEFORE `reindex` moves the hull, not
      on a `detach` transfer, capped at `CORE_MAX`, and rng-free. `bun tools/corepox/corepox-core-burst-shot.ts`
      holds the drawn half and the hold, in a real duel in a browser. `corepox-determinism.ts`,
      `corepox-collision-energy.ts`, `corepox-encounter-check.ts` and `corepox-mining-check.ts` all
      still pass, and `corepox-duel-check.ts` is byte-identical to before the change.

      **One tool needed updating and it is worth knowing why.** `duelView` gained a `UNITS`
      dependency, and `corepox-encounter-check.ts` mirrors `corepox-duel`'s engine-import list by
      hand — so the mirror had to gain `UNITS` too, in BOTH places (the `E` map and the `pick` call;
      `pick` filters on `n in E`, so adding it to one alone silently did nothing). `UNITS` is
      fetched first there now, per [[feedback_notebook_import_fetch_config_cell_first]].
- [x] **DUEL CLEARED grew past the viewport instead of scrolling its salvage — fixed 2026-08-23.**
      Tom, with a screenshot: "When Duel cleared has multiple rows of items, the items part should
      scroll, not the whole dialoge so that the TAK button is offscreen."

      `spoilsPopup` (`corepox-board.js`) put `overflow:auto` on the whole panel, so a second row of
      cards grew the dialog past the screen and carried the TAKE button off the bottom with it.

      **Reading the report off the screenshot.** The capture is 1930x1090 and the panel is
      `width:min(1060px,100%)` yet spans nearly the whole image, with the grid down to 2 columns —
      both only true at a **965x545 CSS viewport at dpr 2**. That is now a case in the gate rather
      than a guess.

      **Two layouts, switched on width, because what decides it is whether the columns sit side by
      side.** Side by side the body is `flex-wrap:nowrap`, so the columns take the panel's height,
      the salvage grid is the only scroller and the footer stays put. Stacked (under 900px) `wrap`
      returns and the panel scrolls whole, which is the only sane thing when each column already
      uses the full height. It needs a real media query, so the popup carries a scoped `<style>`;
      there is no stylesheet in `corepox-board` and `encCss` is an inline-property string, not one.

      **The dead end, recorded because it looks like it should work.** `max-height:100%` on the
      columns does nothing: a *wrapped* flex line is sized to its tallest item and
      `align-content:stretch` only ever grows lines, so the column stayed at its content height
      inside a shorter body and the percentage had nothing to resolve against. Measured from the
      live chain:

      ```
      div h=605 scroll=605 flex=1 1 380px minH=0px      <- right column, would not shrink
      div h=461 scroll=605 flex=1 1 auto   minH=0px     <- body, correctly shrunk
      div h=522 scroll=665                             <- panel, correctly capped at the viewport
      ```

      That is what `nowrap` fixes — a single flex line takes the container's cross size.

      **Gate: `bun tools/corepox/corepox-spoils-scroll.ts`.** Mounts the popup through the live runtime at
      five viewports and asserts TAKE is inside the viewport, the panel fits, and the panel itself
      does not scroll.

      ```
      ok   reported-965x545  965x545,  3 cards   TAKE bottom 466.5 of 545   panel 434px
      ok   6-cards-short    1400x760,  6 cards   TAKE bottom 691   of 760   panel 668px
      ok   6-cards-tiny     1400x560,  6 cards   TAKE bottom 518   of 560   panel 522px, grid scrolls 145px
      ok   2-cards-tall    1400x1000,  2 cards   TAKE bottom 679  of 1000   panel 404px
      ok   narrow-stack      720x760,  4 cards   TAKE bottom 601.5 of 760   panel 489px
      ```

      Before the fix `6-cards-tiny` read `TAKE bottom 663.3 of 560` — the button was 103px below the
      screen. `corepox-encounter-spoils.ts` and `corepox-encounter-check.ts` both still PASS.

      **No scrollbar styling, deliberately.** A clipped row with no visible bar reads as a rendering
      fault, so a styled track was tried — but headless Chromium reports `0px bar` whichever rules
      are set (`offsetWidth - clientWidth`, measured), so any such rule is unverifiable from here.
      The affordance left standing is the half-visible card row the clip produces, which is in
      `tools/screenshots/spoils-scroll-6-cards-tiny.png`. If Tom finds it unclear in a real browser,
      a bottom fade mask is the fix that does not depend on scrollbar behaviour.

      The same shape of bug was fixed in the no-cards SUMMARY branch at the same time: the summary
      text is now the scroller and its button is pinned.
- [x] **A bomb goes off however it dies — fixed 2026-08-23.** Tom: "Explosives don't trigger on
      contact destruction." The rule sat in the particle path alone (`if (died && hit.c.type ===
      "Explosive")` in `World.stepParticles`), so a bolt set an Explosive off and a ram or an Orb
      killed it silently. `ShipComponent.cs:84 damage()` calls `this.destroy()` at hp<=0 and
      `ExplosiveFn.destroy()` fires its 32 fragments before `base.destroy()` — one place, which is
      now `Ship.damage`.

      ```
      ram a bomb, tick 5      destroyed, 0 fragments  ->  destroyed, 32 fragments
      Orb field, tick 0                 0 fragments  ->             32 fragments
      shot outright                    32 fragments  ->             32 fragments
      a split (detach)                  0 fragments  ->              0 fragments
      ```

      The split case is the reason `damage(comp, n, transfer = false)` grew a flag: `Ship.detach`
      removes a component from the parent by damaging it to 0 *after* copying it onto the fragment,
      and a bomb that detonated every time a hull came apart would be a different game. `World`
      claims `ship.world` every tick, not only in `add()`, because four call sites build a world by
      pushing onto `world.ships` directly.

      Gated by `tools/corepox/corepox-explosive-death.ts` — PASS on this engine, FAIL 4 on the pre-fix engine
      extracted from HEAD, A/B in one session through `ENGINE=`. Two of that gate's first three
      failures were the fixture, not the code, and both are written into it: `ORB_R` is 0.567 tiles
      so a bomb at (0.9, 1.2) is outside the field, and after a split the *parent* keeps a dead copy
      of the transferred component, so `at()` on the parent finds the corpse.

      **Blast radius, measured.** `corepox-qa-campaign` is 10/12 here and 10/12 on HEAD, the same two
      failures. Aim's browser defeat is not this change: HEAD loses it 3/3 at t=25.7s
      deterministically, and with bombs live on contact the loss merely arrives sooner (21.0s).
      FollowBoss is the long-standing one. `corepox-play-missions` 11/12 on both engines, only
      SideShooter's solution time moving (16.3s -> 13.2s).
- [x] **CORPUS enemies disarm themselves on spawn — fixed 2026-08-23.** Tom: "Some
      CORPUS enemies have front firing lazers but seem to destroy their weapon on spawn. e.g.
      CEC3F746 seems to spontaneously destroy themselves." Reproduced on the named ship in
      `bun tools/corepox/corepox-spawn-selfkill.ts CEC3F746`; the corpus-wide count is
      `bun tools/corepox/corepox-spawn-split.ts`.

      **Two events, one root.** `CEC3F746A29E1519D7B380A3F87B74FA` is three components. Its local
      occupancy, from the probe (`B` Brain, `L` Lazer, `LT` LaserTurret2):

      ```
      y=4  .   .   LT  LT  .
      y=3  L   LT  LT  LT  LT
      y=2  L   LT  LT  LT  LT
      y=1  L   .   LT  LT  .
      y=0  B   .   .   .   .
      ```

      The Lazer bonds only on its aft edge (`JOINTS.Lazer` is `{"0,0": {E:[0], S:[0,1], W:[0]}}`, one
      cell, "only connector on the bottom"), and the turret's joints are all on its 2x1 base at
      `(2,1)`/`(3,1)`, whose south face is empty space. Nothing mates: `islands()` reads `[2, 1]`.
      So `splitDetached` fires on the FIRST tick and the turret leaves as its own body.

      **That first part is faithful and should not be changed.** `Ship.cs:104` calls `maybeSplit()`
      from `Awake`, and `DeathMatch.cs:132` calls it again on the first `FixedUpdate` — the original
      splits disconnected designs at spawn too. The corpus is full of them because
      `ShipComponent.cs:117 canPlace` only tests occupancy, so the editor never made a player join
      their design up: **329 of 878 designs (37%) arrive as more than one body.**

      **The second part is ours.** The fragment is placed at the pointwise velocity of the pre-split
      body at its own centre of mass — which is what `Ship.cs:556` does too (`v1`/`v2` from
      `GetRelativePointVelocity`), so that is faithful as well. For a ship at rest both are zero, and
      the two bodies are left in exact face contact and never separate:

      ```
      closest cell pair  Lazer (-0.8333, -0.5)  <->  LaserTurret2 (0.1667, -0.5)
        d              1        collide() skips on  d > 1,  so d === 1 COUNTS as contact
        rel            0        collide() skips on  rel > 0, so rel === 0 COUNTS as approaching
        impulse        applied only when rel < 0   -> none
        depenetration  push = (1 - d) * 0.5 = 0    -> none
        damage         RAM_DMG every tick, forever

        tick   gap   A live   B live
           1  1.000   2        1
          12  1.000   2        1
          20    --    1        0
      ```

      Both boundary tests are inclusive, so **a resting flush contact is scored as a collision that
      deals damage but produces no impulse and no separation**. 5 hp/tick each way, 100 hp of Lazer,
      dead in 20 ticks = 0.40s. The single-variable control confirms it is the only cause: with
      `UNITS.RAM_DMG = 0` the ship ends `Brain:50+Lazer:100 | LaserTurret2:100`, everything at full
      health.

      **Instrument gotcha, recorded because it cost a wrong control.** `UNITS` must be fetched from
      the module BEFORE `World`/`Ship`. Observing it afterwards recomputes the cell, and since
      `_UNITS` returns a fresh object literal, the mutation lands on an object `World` never
      captured — the first run of this control reported "RAM_DMG 0 changes nothing", which is false.

      **Corpus-wide, flying each design ALONE for 5s (no enemy, no terrain), 878 designs:**

      ```
      329 (37%)  arrive as MORE THAN ONE BODY
      102 (12%)  lose a component with no enemy present
       50  (6%)  lose a WEAPON
       11  (1%)  end up with NO weapon at all, having spawned armed
       78  (9%)  lose their last Brain
      ```

      All self-inflicted damage by source, pooled: `stepParticles` 10376 hp (45%), `collide`
      10240 hp (45%), the Orb block 2225 hp (10%), `detonate` 15 hp (0%). The top single killer is
      `collide kills Lazer`, 31 times — which is exactly the class Tom reported.

      **Fixed by insetting the collision bound inside the cell.** Tom, 2026-08-23, after reading the
      diagnosis: "all collision bounds should be inside their square, not actually right to the
      edge, so anything with velocity 0 on start should not be touching if no movement has occured,
      even if they do not join poroperly." That is a stronger rule than either candidate above and
      it removes the boundary case rather than special-casing it. `UNITS.CELL_R = 0.45` is now the
      cell's collision half-extent; `collide()` tests `d > 2 * CELL_R` and depenetrates to the same
      threshold. Two cells one tile apart are 0.1 tiles clear, so the contact never forms.

      It is a deliberate departure from the original, not a fidelity fix: `fx/Placement.cs:30` gives
      each component a collider covering the whole part, flush to the edge.

      ```
                                        lose a part   lose a weapon   disarmed   lose last Brain
      shipped                              102 (12%)       50 (6%)     11 (1%)        78 (9%)
      strict contact    d >= 1 -> skip       81  (9%)       37 (4%)      9 (1%)        76 (9%)
      approaching only  rel >= 0 -> skip     77  (9%)       34 (4%)      9 (1%)        76 (9%)
      CELL_R 0.45                            69  (8%)       28 (3%)      8 (1%)        76 (9%)
      ```

      CEC3F746 ends `Brain:50+Lazer:100 | LaserTurret2:100` — the front-firing lazer survives at
      full health, and the turret still leaves as its own body, which is the faithful half.

      **Gates, all re-run 2026-08-23 after the change:**

      ```
      corepox-collision-energy.ts   PASS   0/240 rising ticks, unchanged
      corepox-hitbox.ts             PASS   11/11, including "Radar is solid on all 6 of its cells"
      corepox-encounter-check.ts    PASS   run trace unchanged
      corepox-determinism.ts        PASS   identical across 3 runs
      corepox-mining-check.ts       PASS   20/20 runs, 127 pieces / 4305 scrap
      ```

      Mining is up again — 93/3060 before the collision-energy fix, 113/3930 after it, 127/4305 now.
      A miner that stops grinding against the rock it is holding gets more passes at the seam.

      **The one measurable cost.** A ram takes 8 more ticks to start, because the hulls have to
      overlap 0.1 tiles further before contact registers. `corepox-duel-check.ts` kill time moves
      `1s -> 1.16s`, same winner, same surviving part counts, on every mode.

      **NOT applied to `HIT_R`, and that is a measured decision, not an oversight.** `HIT_R = 0.5` is
      the same flush half-extent for *projectile* hits, so Tom's rule reads onto it. Built as
      `tools/scratch/engine-hitr.js` with `HIT_R = 0.45` it improves the census further (69 -> 67
      lose a part, 28 -> 24 a weapon, 8 -> 5 disarmed) and keeps `corepox-hitbox.ts` green — but it
      costs the Aim mission outright. Five runs per arm, interleaved so load drift hits both:

      ```
      arm                     Aim, reference solution
      shipped                 0/5 win   (loss 21.0-25.5s, varies)
      CELL_R 0.45             3/5 win   (win 27.0s / loss 20.9-24.8s)
      CELL_R + HIT_R 0.45     0/5 win   (loss 20.6s, all five IDENTICAL)
      ```

      The HIT_R arm does not merely lose, it loses the same way every time — the reference beam no
      longer reaches, which is the constraint the `BEAM_R` block already records (`HIT_R + BEAM_R`
      is the reach, and Aim is what brackets it from below). Applying the inset to hull contact and
      not to projectile reach is the split the evidence supports. Tom's call if he wants both.

      **Pre-existing failure found while gating this, NOT caused by it.**
      `bun tools/corepox/corepox-play-missions.ts` reports `FAIL: campaign is not playable end to end`
      on the *shipped* engine: Aim's reference solution wins 0 of 5 runs. The CELL_R change takes it
      to 3 of 5, so this change improves it, but 3/5 is still a failing gate and the mission is
      flaky in every arm. When it broke is not established — the engine `.js` is untracked, so there
      is no history to bisect, and the collision-energy fix of 2026-08-22 (which made ramming ~4x
      gentler, and Aim is a mission where a rocket closes head on) is the obvious suspect but is
      unverified. Its own entry.

- [x] **`collide()` created energy, and the surplus was all rotational — fixed** (reported by Tom 2026-08-22:
      "collisions cause energy gain, which should not happen, close ship collisions start
      accelerating everything to insane and unrealistic levels"). Reproduced and measured;
      `bun tools/corepox/corepox-collision-energy.ts` **exits 1 on purpose** — it is the failing gate for
      whoever fixes this, not a broken test.

      The instrument needs no control run. `Ship.integrate` applies drag `1/(1+DT)` unconditionally
      (`corepox-engine.js:995`) and nothing in a world of unwired Armour hulls can add momentum, so
      total kinetic energy is monotonically decreasing unless `collide` puts some in. **Any tick
      where the total rises is created energy.**

      Two identical 4x4 bricks, face to face, both on `y = 0`, one closing at 12. Symmetry allows
      exactly one outcome: a straight bounce, zero spin.

      ```
      tick     a.vx     b.vx        a.w        b.w   KE linear   KE spin    KE total
         8   10.041    0.000       0.00       0.00       80.66      0.00       80.66
         9    0.615    9.229     297.44    -297.44       68.44    114.98      183.42   <-- KE UP
        10   -4.265   13.917     151.45    -151.45      169.49     29.81      199.30   <-- KE UP
      ```

      **2.27x in a single tick**, and the split says exactly where it came from: linear KE went
      *down* 80.66 -> 68.44, which is what a bounce must do and confirms momentum is conserved
      (checked by hand: `jmag = 1.2 * 10.04 / (1/1.6 + 1/1.6) = 9.64`, delivered
      `9.64 / (1.6 * 0.64) = 9.41`, and a.vx 10.04 -> 0.63 matches the measured 0.615 after drag).
      Every joule of the surplus is the **114.98 of spin that appeared out of nothing** — on a
      collision that by symmetry must produce none.

      Three mechanisms, and they compound:

      1. **A whole contact patch is resolved at ONE point, chosen by iteration order.**
         `collide` keeps `deep`, the deepest cell pair, tie-broken by `if (!deep || d < deep.d)`
         (`corepox-engine.js:1319`). Four cell pairs of a flush 4x4 face are exactly equidistant, so
         a symmetric hit is resolved as a **corner strike**. That is where the ±297 deg/s comes from.
         The comment above it is right that Unity resolves one collision per body pair — but Unity
         resolves it over the contact *manifold*, not at one arbitrary corner.
      2. **`jmag`'s denominator omits the angular terms, so the rotation is free.**
         `jmag = -(1+e) * rel / (1/mA + 1/mB)` is the *linear* impulse; the correct 2D form divides
         by `1/mA + 1/mB + (rA x n)^2/IA + (rB x n)^2/IB`. The impulse is then applied at an offset
         via `force`, which spends it on linear *and* angular motion while only the linear part was
         paid for. For the 4x4 brick (mass 1.60, I 4.27) at a 2-tile lever the angular term is 0.937
         against `1/m = 0.625`, so the true denominator is **~2.5x larger** and `jmag` is that many
         times too big whenever the hit is off-centre — which, per (1), is always.
      3. **`force()` scales every impulse by `1/UNITS.W = 1.5625x`.** That factor is deliberate and
         documented for THRUST (`corepox-engine.js:913-917`), but `jmag` is an analytic impulse with
         a restitution baked in. On its own it turns `e = 0.2` into `(1+e) * 1.5625 - 1 = 0.875`.

      **The runaway Tom describes is the feedback between them.** At tick 10 a second impulse fires
      while the hulls still overlap, and linear KE jumps 68.44 -> 169.49: the spin created on tick 9
      makes the contact point move fast, `velAt` reports a large `rel`, and a larger `rel` buys a
      larger `jmag`, which creates more spin. Each tick of sustained contact feeds the next. That is
      why it is *close* collisions that blow up rather than glancing ones.

      **The fix**, licensed by Tom 2026-08-22 — "we are not on unity anymore so all those old things
      are not relevant" — which is what makes it a fix rather than a compatibility argument. Each
      defect gets its standard answer:

      1. **One impulse per body pair, at the CENTROID of the manifold.** `collide` now accumulates
         every contacting cell pair and applies a single impulse at the average contact point along
         the average normal, with `rel` read at that same point. A flush face-on hit is then
         symmetric, because the centroid of a symmetric contact sits on the line of centres and the
         lever arm is zero.
      2. **The standard 2D denominator.** `j = -(1+e) * rel / (1/mA + 1/mB + (rA x n)^2/IA +
         (rB x n)^2/IB)`. This is the term whose absence let the rotation be free, and it is provably
         energy non-increasing for `e <= 1`.
      3. **A new `Ship.impulse(wx, wy, jx, jy)`** that applies a velocity change directly. The
         collision no longer goes through `force()`, whose `1/UNITS.W = 1.5625x` is a deliberate
         *thrust* tuning. `0.2` moved out of the expression into `UNITS.RESTITUTION`.

      **Blast radius: `force()` is untouched**, so thrust, top speed and turn rates are unchanged and
      no mission balance moves with this. What does change is ramming, which is now roughly 4x
      gentler per contact (1.5625x from (3) and ~2.5x from (2) at a typical lever) — `RAM_DMG` is
      unchanged and still 250/s, so the damage a ram deals is the same; only the shove is.

      The same fixture after the fix, and it now matches theory instead of contradicting it:

      ```
      tick     a.vx     b.vx        a.w        b.w   KE linear   KE spin    KE total
         8   10.041    0.000       0.00       0.00       80.66      0.00       80.66
         9    3.938    5.907       0.00      -0.00       40.31      0.00       40.31
      ```

      Zero spin on the symmetric hit. Relative velocity reverses 10.041 -> 1.969, a ratio of
      **-0.196 against the 0.2 restitution asked for**, and KE 80.66 -> 40.31 is 0.50x against the
      `(1+e^2)/2 = 0.52` an equal-mass bounce predicts, the remainder being one tick of drag. The
      gate reports `0/240 rising ticks` on every row of both sweeps.

      **Two dead ends recorded so they are not repeated.** At the shipped 100hp the two hulls
      *annihilated* each other before bouncing (RAM_DMG is 250/s, Armour is 100hp) and every row read
      `KE out 0.00x` — a conservation test cannot read a total whose terms are being deleted, so the
      probe hulls carry `hp: 1e9`. And reading "KE before vs KE after" across a long window measures
      the **drag**, which takes everything to zero in a few hundred ticks whether or not the ships
      ever meet; the per-tick rise is the only reading that isolates `collide`.

      **The one gate that could plausibly have broken is mining, and it got better.** The MINER
      earns most of its scrap by *ramming* seams (`collide` deals 250/s against 15/s from a beam),
      so a 4x gentler shove was the regression to look for. `bun tools/corepox/corepox-mining-check.ts`,
      20 runs over 5 fields x 4 rng pins:

      ```
                       before (2026-08-21)      after (2026-08-22)
      runs that paid   20/20                    20/20
      pieces           93                       113
      scrap            3060                     3930
      ```

      Up 21% on pieces, not down — a hull that bounces off a chunk gets another pass at it instead
      of burying itself in the rock. `corepox-encounter-check.ts` PASSes with a byte-identical run
      trace. Synced to `lopebooks/notebooks/corepox.html` at `f592ab68ac22`; preflight against
      `tools/preflight-baseline.json` reports **0 NEW, 0 resolved**.

- [ ] **`collide` and `stepParticles` are the two things to tune.** 41% and 43% of the tick in an
      8-ship melee of the largest hulls (measured 2026-08-22, `bun tools/corepox/corepox-melee-bench.ts`);
      everything else including the whole reactive dataflow is under 10% combined. Noted at the site
      of the work as TUNING TARGET comments on both methods in `corepox-engine.js`. Nothing is tuned
      yet, and the full evidence — operation counts, the shattering that drives them, and what the
      scaling sweep could NOT establish — is in "Where the frame goes with big ships" below.

      **Re-measured after the collision fix, and the fix is not what costs the frame.** The manifold
      accumulation added no measurable per-pair cost — it got cheaper per pair, and the total rose
      only because more debris now survives:

      ```
                        before (2026-08-21)   after collision fix (2026-08-22)
      clean ms/tick            29.46                  26.11
      collide ms/tick          12.67  (41.1%)         14.10  (43.7%)
      collide ship pairs       12090                  15051
      us per ship pair          1.048                  0.937
      ships at t=6s              156                    174
      ```

      The tick got *cheaper overall* (29.46 -> 26.11) while carrying 12% more ships. Softer bounces
      leave more separate pieces alive, which is exactly the input `collide`'s O(ships^2) broad phase
      is quadratic in — so the ranking below is unchanged and the case for fixing the broad phase is
      slightly stronger than it was.

      **Re-measured again after CELL_R (2026-08-23), and the frame got MORE expensive.** Both
      readings taken with nothing else on the machine — the stopwatch overhead is 6.18 and
      6.43 ms/tick respectively, which is how you can tell the two runs are comparable. (A first
      CELL_R reading taken under load showed 18.08 ms of stopwatch and was discarded.)

      ```
                             after collision fix    after CELL_R 0.45
      clean ms/tick                 26.11                 32.62      +25%
      ships at t=6s                   174                   179
      live parts at t=6s              974                  1072      +10%
      particles                      ~522                  ~546
      collide ms/tick               14.10                 16.18      +15%
      collide ship pairs            15051                 15931       +6%
      us per ship pair              0.937                 1.016       +8%
      stepParticles ms/tick         13.46                 17.70      +31%
      particle x ship               90828                 97734       +8%
      us per particle-ship pair     0.148                 0.181      +22%
      ```

      **This is the fix working, not a defect in it.** Hulls that used to grind each other apart now
      survive, so the fleet carries 10% more live components. Both hot phases loop over
      `A.live x B.live`, so cost per *pair* rises with parts-per-ship even when the pair count
      barely moves — +8% and +22% per pair against +6% and +8% more pairs. Nothing got slower; there
      is more of the battle left to simulate.

      It does make the tuning below more urgent rather than less: 32.62 ms/tick is 2.0 frames of a
      60fps budget in the 8-ship melee, and the two phases named are still 87% of it.

- [ ] **Chunks should come apart more easily** (Tom, 2026-08-21, after playing the destructible-ore
      field: "yes it was fun, I think we need to tweak asteroid generation to make them fall apart
      easier but that can be another session"). The verdict on the encounter is that it works; this
      is the one thing that does not.

      Not a mystery — a chunk is built to be *hard* to break apart, by three decisions that each
      had their own reason and compound:

      - **Every mineral type has a full-perimeter `JOINTS` entry**, both slots on all four sides
        (`corepox-engine.js:313-323`). It was added because a type with no entry bonds to nothing
        and a 53-piece chunk read as **53 islands** — but the fix went to the maximum, so every
        touching pair of pieces is bonded and `splitDetached` needs a cut right across the body to
        separate anything.
      - **`hug` packs the chunk.** `grow` takes the best of 8 candidates scored by how many
        neighbours each already has, which took fill from 45% to 64% and turned a comb into a lump.
        Compact means high average bond count per piece.
      - **The Phase-1 SEAL** fills every free cell touching an ore, exhaustively over shape x
        rotation x alignment. That is what puts seams at depth 2-5, and it is also a shell of
        maximally-bonded rock around exactly the thing the player is trying to reach.

      Levers, cheapest first, none tried: thin the `JOINTS` tables so mineral pieces bond on fewer
      faces (a spar joined only end-to-end would shear along its length); weaken or randomise
      `hug` so chunks grow lumpier-but-looser; make the seal one layer instead of exhaustive; or
      add a `fracture` parameter that deletes a fraction of bonds at generation, which is the most
      direct expression of "falls apart easier" and the easiest to expose as a slider.

      **Measure it with a rate, and pin the rng first.** `paid`-per-run cannot tell a swarm build
      from a big one, and that distinction is what the design is about — the number wanted is
      pieces per second per gun. `corepox-mining-check.ts` already pins `World.rng` and pools over
      5 layouts x 4 pins; its bars (10 runs, 20 pieces) are now read at 20/20 and 93 and no longer
      discriminate, so they need resetting against whatever this change does.

- [x] **The station is a board with prices on it** (2026-08-22, from the `Shipyard Concepts.dc.html`
      design project, turn 10a/10b). A `shop` or `repair` node now docks instead of opening the free
      refit bench: `encounterView` routes `R.station` straight to `dock()` rather than `refit()`,
      because the bench and the station are the same gesture and opening both let the hold be spent
      before the shop was ever seen.

      New module `@tomlarkworthy/corepox-station` (canonical in lopebooks). It does not fork the
      board — it hands `shipBoard` an inventory whose rows carry a `price`, plus `onBuy` / `onSell` /
      `balance`, so **the gesture that moves a part on the hull is the gesture that sells it**
      (Tom's choice, "Full drag-to-rail"). `overRail` in `corepox-board.js` tests the pointer against
      the rail's own box, and only a `hull` drag can be sold: a rail row cannot be sell-dragged back
      into the rail it came from.

      The hold is **derived, not read off the board**, which is the one invariant worth stating:

          hold = hold0 + hull0 - hullNow + bought - sold

      Everything is conserved except a buy (a part appears on the hull) and a sell (one leaves the
      run), so two counters are the whole bookkeeping and the rail and the campaign cannot disagree
      mid-drag.

      Verified in Chromium 2026-08-22 on the `shop` node of `viewof encounterDemo`, reading the
      station root's `.value` between steps:

      ```
      dock          214 scrap  hull [Brain, Engine, Constant]  hold {Engine:3,Lazer:2,Armour:4,Constant:2,Radar:1}
      buy Radar     291        hull [..., Radar]               hold unchanged   -> a bought part is not a held one
      sell Brain    364        hull [Engine, Constant]         hold unchanged   -> a sold part leaves the RUN
      revert        214        hull [Brain, Engine, Constant]  hold unchanged
      UNDOCK        card reads "UNDOCKED / scrap 291 / hull 2 parts", campaign carries both forward
      ```

      Brain sells for 150 against `STATION_PRICES.Brain = 300`: selling is `floor(price / 2)` on all
      13 priced types, asserted in `corepox-encounter-check.ts` so the market can never become a
      place to launder scrap. Zero page errors over the session.

      Three defects found by looking at it rather than by reasoning about it, all in the same
      family — *drawn is not the same as visible*:

      - **`htl.html` escapes an interpolated string.** `stationArt` built its plates, windows,
        hatches and clamp as markup strings and interpolated them; the document got the literal text
        `<rect .../>` and the station rendered as an empty glow. `querySelectorAll("g[opacity] rect")`
        returned **0** with eleven plates built. Fixed by assembling the source and parsing it with
        `DOMParser` as `image/svg+xml` — which needs the `xmlns` the template does not carry.
      - **The board paints over anything behind it.** `battlefield` gives its svg an opaque
        `background:#05070a` across its full width (`corepox-render.js:552`), so art at a lower
        z-index is not dimmed, it is gone. The art already puts its mass at `0.78w` expecting the
        board to sit clear; the board is now inset by a 23% gutter and the right quarter is the
        station.
      - **The clamp arm had to be its own layer.** Drawn with the body it was clipped at the board's
        edge and read as a stub with a bolt on the end. Body behind (z 1), arm in front (z 5,
        `pointer-events:none`), which is also what the design asked for: the arm reaches to where the
        hull is, so the pause has a cause on screen and HARD needs no modal.

      Headless: `runEncounter` grows a station branch that pays nothing and reports
      `{berth, stock, quote}` — a bare verdict would have let a station with an empty rail pass.
      `corepox-encounter-check.ts` covers the visit (nothing paid, nothing taken from the hold, still
      logged), the six-item stock with **28/28 draws** carrying something unaffordable at 214 scrap,
      determinism in seed + node id, no mineral ever for sale, the half-price rule, both rails, and
      the repair quote at its rate. Preflight: 0 new findings.

      Still open, and flagged as such in the module: **the repair berth is extrapolation.** The
      design names it and does not draw it — its own "try next" line is "design the repair berth".
      What ships is the smallest thing consistent with the frame: the rail swaps to the hold alone
      and the patch is one priced action (`ceil(dmg * 0.6)`) on the board's action bar, rather than
      an invented rail gesture. SALVAGE is drawn locked with "act 2" on it, because a lock with no
      date reads as broken rather than as coming.

- [x] **A rail row is not identified by its type** (2026-08-22, reported by Tom on the first play of
      the station: "AFTER BUYING TWO ENGINES AND PLACING THEM, I WAS UNABLE TO PLACE ANOTHER ENGINE
      even though I had it in the hold"). Not an inventory bug — the hold was right the whole time.

      `picked` is a TYPE string, and `commitBuild` resolved it with
      `S.inventory.find(i => i.type === picked)` (`corepox-board.js`, pre-fix). That was safe for
      every rail before the station, because a hold has one row per type. A market rail has two:

      ```
      MARKET:Engine ◆95   YOUR HOLD:Engine x2
      ```

      and `stationRail` lists the priced shelf first, so `find` always returned the market row.
      Every Engine was bought at 95 even with three sitting in the hold, and once the balance fell
      under 95 `onBuy` returned false and the placement was refused with no feedback at all — the
      hold row still read 3 and still looked armed, because the highlight was `picked === i.type`
      and lit **both** rows.

      Fixed by resolving to a ROW. `armChip` records `pickedRow` alongside `picked`; `spendRow(type)`
      returns that row while it is still in the inventory and still spendable, and otherwise falls
      back to `liveRow`, which prefers the unpriced shelf. The three rail-highlight sites read the
      same function, so the shelf about to be charged is the one that is lit.

      Both directions replayed in Chromium 2026-08-22, from the demo dock (214 scrap, hold Engine 3,
      market Engine ◆95):

      ```
      tap MARKET, place x3   214 -> 119 -> 24 -> 24    hold 3,3,3 -> 2   hull engines 1 -> 4
                             the third is NOT refused: the market went unaffordable and it
                             came out of the hold, and the lit row moved MARKET -> YOUR HOLD
      tap YOUR HOLD, place   214 -> 214                hold 3 -> 2
                             free even though the market could afford one
      ```

      Guarded headlessly in `corepox-encounter-check.ts` at the precondition rather than the symptom
      — "the same type can sit on two shelves at once" and "the PRICED one is listed first, which is
      why order cannot decide it". If a later change makes the rail type-unique those fail, and the
      type-keyed lookup becomes safe again; while they pass, `spendRow` has to stay.

- [x] **The rail keeps its scroll across a placement** (2026-08-22, Tom: "the shelf scroll gets reset
      after placement which is quite annoying"). `render()` does `shelf?.remove(); shelf =
      shelfNode()`, so the scroller is a NEW element every frame and a new element starts at 0. The
      chip stays armed on purpose so several parts can be placed in a row (turn 7c, "3 taps / part ->
      1"), which is exactly the case the reset punished; and the station is what made the rail long
      enough to scroll at all — six market goods stacked over the hold is 11 rows in a 283px column.

      The offset is remembered on the board, not on the node, because the node it belongs to no
      longer exists by the time it is needed: `keepScroll` claims the scroller as the shelf is built,
      and `render()` restores it after `stage.append`, since `scrollTop` on a detached node is a
      no-op. The restored value is then re-read rather than trusted — a shorter list clamps the
      assignment, and a stale offset would snap back the next time the list grew.

      Verified in Chromium 2026-08-22 on the market rail (11 rows, 283px tall, 302px of scroll),
      scrolled to 240 and then placing:

      ```
      arm from the hold shelf   240 -> 240
      place                     240 -> 240   scroller node replaced: sameNode false, old one detached
      place again               240 -> 240
      ```

      The node-identity line is the part worth keeping: it shows the rail really is rebuilt, so the
      offset is being restored rather than merely never disturbed.

- [ ] **Where the frame goes with big ships** (measured 2026-08-22, `tools/corepox/corepox-melee-bench.ts`).
      Instrument first, and it drives the real melee — `newDuel({ships})` over the real
      `World.step` — so nothing here is a model of the engine, it is the engine.

      The scene: the **8 largest distinct corpus hulls** (203/202/202/200/183/183/179/170 parts,
      461 tiles at the top, 17 guns each), auto pilots, ring at separation 26. Node/bun, this
      machine, median of 5:

      ```
      28.69 ms/tick   172% of a 60fps frame   35 ticks/s
      live parts 1522 -> 1013, ships 8 -> 156
      ```

      **It does not fit in a frame, and it is not the dataflow.** The reactive layer that looks like
      the expensive part is 3%:

      ```
      stepParticles (every shot in flight)     13.26 ms/tick   43.0%
      collide       (hull vs hull)             12.67 ms/tick   41.1%
      splitDetached (did a ship break)          2.76 ms/tick    9.0%
      evaluate      (per component)             0.90 ms/tick    2.9%   212064 calls
      propagate     (wires -> outputs)          0.03 ms/tick    0.1%
      integrate     (forces -> motion)          0.01 ms/tick    0.0%
      orb contact + step loop (remainder)       1.22 ms/tick    3.9%
      ```

      Timings carry a stopwatch cost of 2.15 ms/tick (instrumented median 30.84 vs clean 28.69) and
      it is reported rather than assumed away. The operation COUNTS below are exact and free, and
      they are what actually names the problem:

      ```
      Ship.worldOf         417383 calls/tick    two Math.sin/cos + one array, every call
      Ship.worldTiles       25557 calls/tick    each allocates a fresh array of arrays
      Ship.islands            164 calls/tick    one per ship per tick
      Ship.damage              44 calls/tick
      collide ship pairs    12090 /tick         O(ships^2) before any component is looked at
      particle x ship       72228 /tick         every shot tested against every ship
      ```

      Four problem areas, in the order the evidence ranks them:

      1. **`worldOf` recomputes the ship's rotation 417k times a tick** (`corepox-engine.js:869-873`).
         `this.a` cannot change inside the collision or particle phase, so those are 835k sin/cos and
         417k two-element arrays per tick computing the same two numbers. This is the single biggest
         count in the run and it is spread across both of the top two phases.
      2. **The world shatters, and `collide` is O(ships²) before it looks at anything.** 8 ships
         become **164 within 0.8s** — 203-part sprawling hulls come apart into islands as soon as
         shots land, and `splitDetached` re-homes each island into a new `Ship`. `collide`'s outer
         loop is every pair (`corepox-engine.js:1274-1276`), so 12,090 pairs/tick before the 900-unit
         broad phase rejects any of them. The broad phase is on ship CENTRES at 30 tiles, which a
         461-tile hull exceeds on its own.
      3. **`splitDetached` floods every ship every tick** (`corepox-engine.js:1336-1343`) — 164
         `islands()` calls against 44 `damage()` calls, so roughly 120 full flood-fills per tick are
         provably answering a question nothing asked. `islands()` builds a string-keyed `Map` per
         joint and an O(group²) bond list (`:802-826`), so it is not a cheap 120.
      4. **`worldTiles` is allocated inside the inner loop.** `collide` hoists `A.worldTiles(ca)` out
         but calls `B.worldTiles(cb)` per (ca, cb) pair (`:1288-1297`); `stepParticles` calls
         `s.worldTiles(c)` per particle per surviving component (`:1230`). 25,557 array-of-array
         allocations a tick is GC pressure that no profiler line will attribute to either phase.

      **What could not be measured this way, and why.** The scaling sweep does not read as a law:

      ```
      n=2 405 parts 24.32 ms/tick   n=3 607 parts 5.52   n=4 807 parts 7.99   n=12 2163 parts 27.11
      6 ships x 203 parts (1173) 26.06 ms/tick   6 ships x 80 parts (472) 28.70 ms/tick
      ```

      Three ships cost a fifth of two, and six small ships cost more than six large ones. The fixture
      is not controlled: whether a given roster shatters, closes to contact, and puts hundreds of
      particles in the air dominates everything roster size does. **Cost tracks fight state, not part
      count** — which is consistent with the ranking above, since every one of the four areas is
      driven by ship count after shattering, particles in flight, or contact pairs. A real size law
      needs a fixture that holds those fixed (no fire, no contact, forced island count), and that
      does not exist yet.

      Not attempted: any fix. Tom, 2026-08-22: "dont try and fix anything, jsut find the problem
      areas."

- [x] **The duel generalises to N sides** (2026-08-22, Tom: "Maybe our stand alone dual can be
      generalized to have n opponents instead of strictly 2"). `newDuel({ships: [...]})` is the
      N-side form and `{a, b}` is the same thing with two entries, so there is one code path and the
      two-ship duel is a melee of two. `a` and `b` remain on the returned object as aliases for the
      first two sides, because `runEncounter`, `duelView` and every mode read them by name and a duel
      must not change shape to gain a third opponent.

      - `meleePlacement(n, {separation})` puts N on a ring with the neighbour chord equal to the
        separation a duel would have used, `R = sep / (2 sin(pi/n))`. At n = 2 that is `sep / 2`,
        which is exactly where `duelPlacement` puts the two ships — the half-turn offset is what
        keeps index 0 on the "a" side of the line rather than mirrored across it.
      - A free-for-all is N teams, not one: the default team is the side's own id.
      - `nearestFoe` picks the target, because with two sides the enemy is "the other one" and with N
        it has to be chosen. It searches the ROSTER, not the world — `splitDetached` puts debris in
        `world.ships` and a pilot chasing a shard of its own wreck is not a target.
      - New `melee` mode decides on TEAM, so a 6-way free-for-all and a 3v3 are the same mode.
      - `duelView`'s HUD is one readout per side instead of two hard-coded ones; the first two keep
        A's and B's colours so a duel looks unchanged.

      Regression: `corepox-encounter-check.ts` PASS, printing the same foe ids, verdicts and scrap as
      before the refactor — the 2-side path is untouched.

- [x] Recover original source (partial clone; `vendor/corepox`)
- [x] Recover vector art (`design.sketch` history + `corepox_art` repo)
- [x] `tools/corepox/sketch2svg.py` — Sketch JSON → SVG, incl. `--groups` for the components page
- [x] Recover 12 missions + 79 ship specs from binary scenes
- [x] `corepox-engine` module — physics/dataflow/damage, headless, 446k ticks/s
- [x] `corepox-assets` module — 20 Symbols-page components
- [x] Confirm neon look = render-time bloom, not baked art
- [x] Components-page art folded into `corepox-assets` — 58 symbols, `SYMBOL_FOR` covers all 12
      component types, `cp-bloom` filter shipped from the same module
- [x] `corepox-render` — hulls from the real sprites on black, bloomed, over a starfield
- [x] Value labels on connectors — `valueNode`, live per frame. Verified in a screenshot of Aim:
      the incoming rocket's Engine reads 40.0 while it flies
- [x] Live battle view — `battlefield`, animated, framing camera, reconciled per frame
- [x] UI rebuilt on the shipped flow (2026-08-20): selection-driven menus instead of a modal
      toolbar, wrench → build panel → ghosts, chequered ports with a confirm tick, objective pills,
      perspective jump-zone funnels. Driven end to end by `tools/corepox/corepox-qa-campaign.ts`, 9/9.
      What it was measured against, and what is still missing, is the ledger at the end of
      `knowledge/corepox-shipped-ui-observed.md`.
- [x] Connectors carry their value (2026-08-20): port discs with typed cog rings and live numerals,
      the Binary operator glyph, and a wire that arcs OUTSIDE the hull coloured by what flows
      through it. The old sprite wire was invisible on `run`, the mission that teaches wires.
- [x] Camera and connect UX off four complaints (2026-08-20): the wheel is anchored on the pointer
      and a drag pans (`api.pan`, `api.panLock`, `⌖` recentre), `connect` self-arms on a single-port
      component, and the zoom rule looks at where the SHIP is rather than at which menu is open.
      New gate `tools/corepox/corepox-camera-probe.ts`, 8/8; `corepox-qa-campaign.ts` still 9/9. The
      Engine's silhouette was missing its 4.16 bright stroke on two of three shapes, not
      misaligned — `corepox-art-ink.py` 7/8 → 8/8. Evidence in
      `knowledge/corepox-shipped-ui-observed.md`, "Four more complaints".
- [x] Engine exhaust redrawn as one path per colour (2026-08-20). The old `fx` layer built a node
      per particle each frame inside the bloomed group -- the worst of 22 techniques measured
      (13fps at n=2000, 6x throttle; the lane draw is 120fps at 2.3ms). Bloom turns out to be
      free (priced per filter-region area, not per particle) and per-particle opacity and
      gradients are the expensive embellishments. Sheet, ceiling and the corpus arithmetic for
      1000s of components are in `knowledge/svg-particle-performance.md`; bench is
      `tools/bench/svg-particles.*`. Gates: qa-campaign 9/9, camera-probe pass, boot 0 errors.
- [x] The 2191-design corpus is in the notebook (2026-08-20). `corpus.json.gz` (394 KB) rides as a
      file attachment on `@tomlarkworthy/corepox-shipyard`, which unpacks it in userspace with
      DecompressionStream; `unpackCorpus` is a hand port of the inverse in
      `tools/cloud/corpus-pack.py` and `tools/corepox/corepox-corpus-parity.ts` holds the two to
      bit-identical output over all 2191 designs and 2196 ratings. The lab arena picks a side from
      either the authored ships or the corpus, over a datalist labelled with parts/wires/rating/
      matches played, and matches them with the real `World.step`. Gate:
      `tools/corepox/corepox-corpus-arena.mjs`.
- [ ] **436 of the 2191 designs cannot be built.** They name components this engine does not
      implement: `LazerHardpoint` (278), `BrautenbourgsFirst` (154), `DevouringLove` (4). The
      picker marks them and the arena says which component is missing instead of throwing, but
      "match any two ships in the corpus" is 1755 of 2191 until those three are ported. Measured
      by `tools/corepox/corepox-corpus-load.ts`, which also reports 655 of 18028 wires dropped (3.6%) and
      274 of the 1755 loading as more than one island.
- [x] Exhaust was invisible after the lane change, and fixed (2026-08-20). Brightness was bucketed
      on raw remaining `ttl`; exhaust is born with `ttl = World.rng()`, so the steady-state density
      is 2(1-x) and 23% of the plume sat in the dimmest lane against 1.6% in white. Every particle
      was drawn, in near-black. The engine now records `ttl0` at emit (no rng consumed, determinism
      unaffected) and the lane is `ttl/ttl0`. Gate is `tools/corepox/corepox-exhaust-probe.mjs`, which
      asserts lane OCCUPANCY -- "did the renderer write anything" passed throughout the bug.
- [x] **Connectivity now runs on JOINTS.** Done 2026-08-20 on Tom's instruction ("switch to joint
      based connectivity ... all those statements were made early on in the porting process and
      are stale"). The mating rule is not a judgement call: `Metrics.cs:361 CoordDir8.opposing()`
      returns the SAME POINT reached from the neighbouring cell (`UP_LEFT` at (x,y) mates
      `DOWN_LEFT` at (x,y+1)), and `Connectivity.cs:99 disjointSets -> connected -> adjacent`
      does nothing but look that up. So two components are bound when their joint POINTS coincide
      and only then -- **there is no gap rule**, and the drawn stalks are cosmetic. `Metrics.cs:258
      offset_x/offset_y` also gives the eight slot offsets literally, and they are exactly what
      `JOINTS` and `corepox-components` were already written to: slot 0 is the half nearer the
      smaller coordinate. `Ship.jointsOf` rotates the slot as a point through the same `rotTile`
      the tiles go through.
      **The control, not the corpus, is what says this is right.** All 48 developer ships (the port
      roster plus every mission fleet, from the game's own prefabs) are ONE body under joints:
      48/48, `tools/corepox/corepox-joint-rule.ts`. Player saves are 62%, against reach-2's 89%, and the
      shortfall is not a defect -- `ShipComponent.cs:117 canPlace` only tests occupancy, so the
      editor never required a design to be joined up. Joints is a strict refinement of reach-2
      (0 of 890 ships bind under joints and not under distance), which the gate asserts.
      What it buys: ONE destroyed component now cuts a ship, and touching is no longer binding --
      an Armour against an Orb's flank is not part of the ship, against its aft edge it is.
      `tools/corepox/corepox-split-probe.ts` holds both. `islandsByDistance()` is kept for the comparison.
      Rejected on the way: negating every `dir` to match `Coord.rotateClockwise`'s (x,y)->(-y,x)
      (ours is (y,-x)) makes it WORSE, 46% against 62% -- the ported rotation sense is right.
      `Composite` is the one type with no joint entry and it is unreachable: `loadShipSpec`
      splices every one of the corpus's 228 instances into sub-components, 0 survive.
      Fallout, fixed: FollowBoss's reference solution loaded as 3 islands and the campaign gate
      timed out. Rebuilt (see the comment in `corepox-missions.js`) -- 7 parts, first kill 18.6s
      against the old 41s. Two searches could NOT repair the old shape, which is the finding:
      `corepox-boss-search.ts` gets 490 joint-bound layouts out of 4,898,880 and its best kills
      nothing, and `corepox-boss-rebuild.ts` (adds rotation) does no better. Under joints a hull
      is a chain -- every part has to reach a face that will have it.
      Still on distance: `Ship.powerUp` spreads power over `NEIGHBOURS`, so power can cross a
      non-existent joint. Power is a port invention (there is no power system in the C#), and a
      ship that is several joint-islands is split by `splitDetached` on the next step anyway, so
      this only matters for the tick before the split. Left alone deliberately -- changing it
      changes balance.
- [x] **Power budget removed.** Tom, 2026-08-20: "what is this powerUp, I think it is hallucinations
      and should be removed." It is an invention, and the record is unambiguous: `ShipComponentStats`
      has three fields (`hyperspeed`, `maxHp`, `panel`), and grepping the whole of `Assets/scripts`
      for power/energy/supply returns NOTHING. It had spread into flavour text -- the port described
      Orb as "stores power for the components that draw more than the core makes" where
      `Descriptions.cs:19` says "causes massive damage to touching components, and blocks incoming
      lazer fire". That description is now the original's.
      The evidence that justified it does not stand either. It was fitted (design §8.5) to the gun
      ladder in §8.3, and that chassis is not a ship: the T-tetromino Binaries sit inside the Brain
      and the Radar, 10 overlapping cells at one gun and 16 at eight, at every rung.
      `tools/corepox/corepox-guns.ts` now checks that and refuses to print win rates.
      A/B on today's build, three reps, stable to 1pp: budget ON 60/59/60/61, budget OFF
      58/66/61/65. No monotonic runaway in either arm.
      Out with it: `powerUp()`, `Ship.SUPPLY`, `TYPES[t].pwr`, `c.powered`, `ship.power`, the
      renderer's 0.35 dimming, the shipyard `pwr` readout, the components table `pwr` column, and
      `tools/corepox/corepox-power.ts` / `corepox-pwr2.ts`. `alive` is now just "has a live Brain".
      **The opportunity cost of a gun is structural now**: `JOINTS.Lazer` is the aft cell only, so
      the peripheral slots that made a wall of lasers cheap are the ones nothing will hold. Whether
      that is enough is UNMEASURED and needs a chassis that is a ship (open, below).
- [ ] **Rebuild the gun-ladder chassis on the real footprints.** `tools/corepox/corepox-guns.ts` is the only
      instrument for "does adding a gun keep paying", and it refuses to run: its hull was authored
      when every component was 1x1 and has 10-16 overlapping cells. Until it is rebuilt, §8.3-§8.5
      of the design doc cannot be cited and the structural cost of a gun under joints is untested.
- [x] **Canonical testers are corpus ships now, chosen on measured behaviour.** Tom, 2026-08-20:
      "we have much better ships in the corpus now anyway. We should find a better set to be our
      canonical testers." The seven hand-built archetypes had to go: 5 of 7 are several bodies under
      the real footprints and the joint rule (`corepox-archetype-check.ts` -- sniper 6 islands,
      rammer 6, seeker 5, proportional 5, braitenberg 4), so every balance number measured over
      ROSTER was measuring debris. Same cause as the gun ladder.
      `tools/corepox/corepox-canon.ts` picks the replacement under two rules, both of them lessons from that
      failure: a candidate must be a LEGAL ship by the engine's own checks, and it must be filed on
      what it DOES against a fixed target, never on its name. 2191 designs -> 1343 legal and
      distinct (byte-identical resaves deduped) -> fingerprinted over 30s against a stationary
      5x5 armour bag -> 14 ships in 7 buckets, written to `data/corepox/canon.json`:

        brawler   closes AND damages     18p (11502 matches), 10p (10602)
        carrier   several bodies at t=0  29p (16149), 25p (13535)
        shedder   one body, then several 19p (16425), 6p (11008)
        gunship   damages from range     6p (20849), 13p (10509)
        rammer    closes, no damage      7p (4898), 11p (4875)
        drifter   moves, achieves none   19p (13974), 5p (12120)
        turtle    does not move          3p (14036), 7p (6374)

      Every one is a design real players flew thousands of recorded matches with. `--check`
      re-fingerprints the saved set and fails if any ship stops being legal or changes bucket --
      run it after any engine change. `corepox-tourney.ts` uses CANON by default;
      `ROSTER=archetypes` gets the old set back for comparison and says it is broken.
      Note the bucket rule that had to be added: `bodies > 1` at the END of a fight caught 912 of
      1343 ships, because under joints almost anything sheds a part. Only the island count at t=0
      separates a ship BUILT to release a drone from one that merely comes apart.
- [ ] **Rebuild or retire the seven hand-built archetypes.** They are still in
      `corepox-tourney-specs.ts` and still broken. Either re-author them on the real footprints so
      the named strategies survive, or drop them and let CANON be the only roster.
- [x] **A split moved everything, and that was the "glitch on losing components".** Tom, 2026-08-20:
      "when ships lose components their positions seem to glitch. There was quite a lot of math went
      into preserving inertia to make splitting work correctly, that work seems to be absent."
      It was absent. `Ship.detach` set `f.x = this.x`, copying the parent's ORIGIN onto the fragment.
      That is right in Unity, where `Ship.cs:504 newGameObject.transform.position =
      this.transform.position` works because a transform origin is not a centre of mass. Here
      `ship.x,y` IS the centre of mass -- it is why `reindex` has to move the origin when a part dies
      -- so the fragment landed at the PARENT's centre of mass instead of its own:

        a cut 6-tile bar          every part jumps 2.10 tiles
        a carrier releasing a
        drone 8 tiles forward     every part jumps 4.25 tiles
        under spin                145% of the ship's linear momentum invented from nothing

      A corpus carrier ("97. Brain - 25p 14g") was the report: its 12-part drone spawned INSIDE the
      hull, the Explosives went off on contact, and 6 parts died in the first half second. Fixed, it
      separates cleanly and all 29 parts are alive 3s later.
      The fix is `Ship.cs:498 split()` verbatim: place each body at its OWN centre of mass, and give
      each the pre-split velocity sampled at that centre (`GetRelativePointVelocity` against `cm0`).
      The parent needs it too -- it keeps its old velocity at its OLD centre otherwise. Both bodies
      keep `w0`; that does not conserve angular momentum and it is what the original does.
      Gate: `tools/corepox/corepox-split-inertia.ts` -- nothing moves, linear momentum exact.
      `reindex` was already correct: losing a part with no split moves nothing, spinning or not.
      **A stale expectation fell out of this.** `corepox-split-probe.ts` asserted that a cut ship's
      halves "drift apart at rest" and passed on +1.000 tiles. That was the bug: the fragment spawned
      inside the hull and the collision push shoved it out. `split()` applies NO separation impulse,
      so two halves that left with the same velocity hold formation, and the probe now says so. That
      also answers the old open question here -- "whether the original applied a separation impulse
      is not recorded". It is recorded, in `Ship.cs:498`, and it does not.
- [ ] **Measure the hull/port layer.** With the particle draw fixed, a frame still costs 67-76ms at
      6x throttle while carrying 4-66 particles, so the cost is elsewhere -- most likely the
      per-frame port numerals (`valueNode`). That is the layer that decides whether ships of
      1000s of components are possible, not the exhaust.
- [x] **Port the second campaign, "Advanced Steering".** `FollowCourse` ("Yin opposses Yang"),
      `FollowCourseAdvanced` ("Zero negates something"), `FollowBoss` ("Boss: the Gun Boat"), done
      2026-08-20. `corepox-play-missions.ts` 12/12, `corepox-qa-campaign.ts` 12/12 by clicking,
      `corepox-mission-fidelity.ts` all 12 match. The blocker written here -- "they need the
      Composite component, which missions do not currently support" -- was wrong twice over:
      `loadShipSpec` has spliced Composites since the corpus work, and the scenes place the
      relevant hulls expanded anyway. What they actually needed was the scene override data, which
      turned out to be readable: player flags and transforms, the 5x7 envelope, the inventories
      (via `tools/corepox/corepox-prefab-ids.py`) and `liveMode`. See
      `knowledge/corepox-extracted-design.md`, "Advanced Steering, ported".
- [x] `@tomlarkworthy/debugger-2` dropped from `bootconf.mains`, 2026-08-21, on Tom's report that it
      slows the game down. It does, by **15x**: measured from the game's own per-frame `input` event
      with the arms interleaved (`tools/corepox/corepox-frame-budget.ts`, Aim playing, 10s windows), 8.1/s
      at a 124ms rAF p50 with it, 120.1/s at 8.3ms without. Worse than the 24-30fps the idle
      measurement on tarot showed, because its cost scales with dataflow events and a reactive game
      ticks 120 times a second. The module BLOCK stays in the file (36 KB, 0.69%) -- nothing
      imports it, but blank-notebook's fork gallery lists it in `catalogue`, and a spawn would then
      ask for a block that is not there. corepox.html was the only notebook in either content repo
      that booted it.
- [x] The `<rect> attribute height: A negative value is not valid. ("-3")` console error is fixed,
      2026-08-20, and it was never corepox. `tools/corepox/corepox-plot-caller-probe.ts` hooks `Plot.plot`
      in every booted module and attributes each bad rect to the call it happened inside:
      **@tomlarkworthy/debugger-2**, 1966 plots in 70s, 121 bad rects. Its two `Plot.rect` marks use
      a fixed `insetTop: 7, insetBottom: 7` on a band scale, and a few rows makes the band narrower
      than 14px (4 rows -> 11px -> "-3"). Now the margins are pinned and the inset is computed from
      the band. Probe reads 0 bad rects over 2103 plots. Pushed to the lopecode canonical and to
      corepox.html. (An earlier session blamed `local-change-history`; that was wrong -- it also
      calls Plot, but it made no call in this run.)
      Separately: debugger-2 replots ~30x/second while booted, which is the known 30fps pin. Not
      touched.
- [x] `buildOnce` modelled, 2026-08-20. FollowBoss is the only scene of twelve that sets it, and it
      does exactly two things: `hasBuildBuildOptions` hides the BUILD button once `hasPlayed`
      (nothing else — move/rotate/delete/wire are `Selected` options and the scene allows them all),
      and `MissionController.call` saves the pre-play ship so `retry` gives it back. Both in the
      port; `tools/corepox/corepox-buildonce-probe.ts` asserts the difference against Cocoon
      (`stock 1->1 restart forgets` vs `stock 9->0 restart remembers`).
- [x] The relic item is **never offered**, 2026-08-20 — so there is nothing to place. The two
      `m_FileID` 0 inventory items are not relics: each is a second copy of the mission's own hull,
      and `UIState.buildOptions` cancels an item whose `model.id` is already on the player ship.
      `tools/corepox/corepox-inventory-offered.py` applies the rule to all twelve scenes. Both live Follow
      missions come out with an **empty** BUILD menu, which is what `liveMode: 1` and a wires-only
      brief already said. Cut the spare Brain from all three Follow missions and the two spare
      Constants from FollowCourseAdvanced.
- [x] **Two campaigns, not one flat list**, 2026-08-20. `CAMPAIGNS` in corepox-missions drives an
      `<optgroup>` picker and a per-campaign header counter (`tutorial 1/7`, `Advanced Steering 3/3`).
      Option values stay the global mission index so nothing driving the select by number changed.
      `minPlayerRating` is still unread — it is an int and the extractor only recovers strings.
- [x] `SideShooter` and `TwinTurrets` are labelled, 2026-08-20. They appear in a trailing
      "not in a campaign" group rather than being hidden or numbered into the arc. A mission the
      table does not name still shows up, so nothing can silently vanish from the picker.
- [x] Two mission titles corrected against the campaign read, 2026-08-20: "Zero negates something"
      -> "Zero Negates Something", and "Boss: the Gun Boat" -> **"Boss: The Assassin"**. The former
      was the enemy composite's name (`SHIPS.gunBoat`), not the mission's.
- [x] Cutscenes recovered and ported, 2026-08-20. The frames were a `Resources` TextAsset named
      `cutscenes`, 1103 bytes, in the APK -> `data/corepox/cutscenes.yaml`: 9 scenes, 11 frames,
      every profile `BrainProfile`. `followBoss` is a key with no scene, so FollowBoss plays no
      cutscene -- shipped behaviour, not a gap. In the port as `MISSIONS[i].intro`, typed a word
      per 200ms behind a tap-to-advance overlay; the portrait is drawn from the Brain symbol plus
      40 generated traces rather than shipping the 361 KB PNG. qa-campaign still 12/12.
- [ ] `outro` is declared on `Mission.cs` beside `intro` and nothing has been found for it: no
      outro key in the campaign read, no non-intro scene in cutscenes.yaml. Either never written
      or an empty string in the campaign rows.
- [ ] Re-run the corpus analysis against **2,191** designs, **2,140 of them rated**. The live
      database holds 2191 under `assets/ships` and 2140 ratings under `ratings/ships`; the
      "Binary once per 15 components" finding was computed on 492 designs and no ratings. The
      ratings are what would turn "players built bricks" into "bricks won or lost".
- [ ] Binary is still 2.4% narrow (`corepox-art-ink.py`) and `dx -0.023` (`corepox-art-align.py`);
      LaserTurret2 and Hyperdrive are the other two `art-align` flags. Uninvestigated.
- [x] Orb redrawn from the shipped sprites, 2026-08-20. Was four purple rings, which was the
      components page's occupancy sketch. `Orb.prefab` root is the only component at localScale
      0.33: the glow is `orb_weapon` at 4.192 tiles across centred on the 2x2, the body is `orb`,
      a 1.748 x 0.248 tile rail along the bottom edge where the four joints are. `art-align` 0.005
      tiles; `art-ink` gates the size at 234.75 art units. Gradient sampled off the PNG; material
      is Mobile/Particles/Additive so the path carries `mix-blend-mode:plus-lighter`.
- [ ] The Orb glow blends additively with the ship's own art but still occludes the board, because
      `shipNode` puts component art inside the `cp-bloom` group and a filter isolates. Faithful
      additive needs the glow painted outside that group, like `LaserTurret2` is special-cased.
- [x] Orb damage rewritten from `MeleeFn`, 2026-08-20, on Tom's report "the orb doesn't seem to do
      damage when it is overlapping an enemy". Was `nearestEnemy < 1.2` from the ORIGIN tile for 1
      damage; the trigger is a `CircleCollider2D` r=1.1 at (0.96, 0.96) under a root at scale 0.33,
      so 0.567 tiles centred on the 2x2, and `damageAmount` is 5, applied to EVERY contact every
      FixedUpdate. Zone verified symmetric about the Orb's centre and 1.067 tiles across by
      `tools/corepox/corepox-orb-damage-probe.ts`. **Balance change** -- any corpus arena number predating
      this was measured against a fifth-strength Orb, and 228 corpus ships carry one.
- [x] **Footprints are solid**, 2026-08-21. Tom: "Collisions are not working properly. Very
      apparent on radar where nodes can totally overlap that circular component. Also it seems
      like lazer can shoot things in the interior which is incorrect." Three separate tests --
      ship-vs-ship contact, the particle path, and the Orb's melee -- modelled a component as ONE
      disc at its `worldOf` **anchor**. A Radar is six cells and an Orb four, so most of both was
      empty space; and a cell sitting *dead centre* on another was skipped outright, because
      `d === 0` gave no contact normal to read off and the code `continue`d. `tools/corepox/corepox-hitbox.ts`
      parks an Armour on each cell of a hull component in turn and reads the contact off the hull's
      hp (movement is no good -- two cells at zero depth get no separating push):

      ```
      before                                     after
      Radar   6 cells, 2 solid, 4 passable  [.##...]    6 solid  [######]
      Orb     4 cells, 2 solid, 2 passable  [.##.]      4 solid  [####]
      Lazer   3 cells, 1 solid, 2 passable  [.#.]       3 solid  [###]
      Engine  2 cells, 1 solid, 1 passable  [.#]        2 solid  [##]
      Binary  4 cells, 3 solid, 1 passable  [#.##]      4 solid  [####]
      ```

      The beam picked its victim by **closest approach to an anchor**, not by what it reached
      first. A shot crossing a Radar's far row passes 2.00 tiles from that Radar's anchor -- outside
      the 1.25 reach entirely -- so it went straight through and killed the Brain sheltering behind
      it. It is now a swept point-vs-disc **entry** test against every cell, smallest entry
      parameter along the segment wins, which is what `behaviour/DamageBeam.cs:59` does (a beam is
      a trigger; it damages the first collider it enters). The original never had any of this: each
      component carries a Box or Polygon collider covering the whole part (`fx/Placement.cs:30`)
      and `Ship.cs:581` resolves each contact point back to a **cell** via `worldToCoord` →
      `isOccupied`.

      Two things had to move with it, or the fix would have been a net regression:

      - **Impulse once per ship pair, damage per component pair.** Unity resolves one collision
        between two rigid bodies however many colliders touch. Applying a full impulse and a full
        depenetration per *component* pair multiplies both by the contact area the moment a flush
        hull starts registering six pairs instead of one; the campaign went 9/12 → 8/12 on that
        alone. Damage stays per pair, matching `OnCollisionStay2D`'s `component.damage(5)` per
        contact point.
      - **The Orb's melee is measured from its cells, not its centre** — see
        `knowledge/corepox-extracted-design.md`, "Amended 2026-08-21". A 1.067-tile radius about a
        square whose cells are 0.707 out cannot reach a touching cell at 1.0, so the moment hulls
        stopped interpenetrating the Orb became inert: an Orb rammed into a Brain at 20 tiles/s
        left it untouched. And the melee's same-team exemption was a port invention -- `MeleeFn`
        has no team check, only the implicit one that a ship's components share a `Rigidbody2D` and
        generate no contacts with each other. It is now scoped to the ship (Tom, same day:
        "perhaps a component from the same team does not collide? That seems wrong as well").

      Cost: no measurable one. 8 ships in contact, 2000 ticks: 91.0µs → 83.5µs a tick, because the
      per-component broad phase pays for the inner loops. Beams are not weaker either --
      `corepox-parallax.ts` is identical off-axis, hit for hit, at both ranges.

      **Blast radius, stated because it is large.** Every ship is now the size of its whole
      footprint to every beam and every hull, in both directions, so any balance number measured
      before today is stale. Measured consequences: self-harm over the 878-ship corpus flown alone
      is 349 → 362 ships and 1892 → 2003 components; `TwinTurrets` fell from 19 of 140 legal builds
      winning to **1**, and was re-solved (engine behind the core at `[0,-1]`; the old flank mount
      loses at 57.1s); `FollowCourse` and `FollowCourseAdvanced` recovered only once the Orb melee
      was fixed. Gate is `tools/corepox/corepox-hitbox.ts`, 11/11, which fails 7 of 11 against the engine
      as it was.

      Two reference solutions had to be re-found, and one of the two searches learned something
      the other gates could not see. `FollowBoss`'s chain is not slow now, it is **stuck**: the
      Gun Boat sits at 125 of 320 hp from t=45s to t=210s at a range of 22 tiles, where the
      radar→turret parallax miss stops the shots landing, and both Spikes fly away
      (`tools/corepox/corepox-boss-trace.ts`). Both Spikes also lead with an Orb, and `Descriptions.cs`
      says an Orb "blocks incoming lazer fire" — so the shielding a beam now respects is the
      design working. `corepox-boss-rebuild.ts` re-ran with a **buildability** filter it never
      had: the shipped UI places a part facing up and rotates it afterwards, so a rotated part
      needs somewhere to sit in its up-facing footprint at the moment it goes down. That rules out
      **35,301 of 36,685** joint-bound layouts, 96%, and the first answer found without it put a
      LaserTurret2 whose up-facing footprint covers the mission's own Brain — headless gate green,
      `corepox-qa-campaign.ts` red at 5/7 parts with "no menu at -2,-2". The search now stops at
      the first layout that satisfies the objective (`destroy n: 1`), which it reached after
      simulating 1,384 of them. Win in 39.8s.

      Two gate repairs came with it, both recorded where they live: `corepox-qa-campaign.ts` polls
      for a verdict for 80s rather than 40s (every reference solution used to win inside ~10s of
      simulated time; TwinTurrets' re-solve takes 28.5s and the browser runs at roughly wall
      speed, so a real win was being read as no verdict), and it now prints the verdict it saw.
      `corepox-orb-damage-probe.ts` asserted the centre-measured reach that had to go, and now
      asserts a touching cell at exactly 1.0 is damaged.

      `data/corepox/canon.json` was re-selected on the new physics, and solid footprints moved it
      more than the earlier draft of this entry claimed: **9 of the 14** ships survive the
      re-selection. Every bucket keeps its slot count; five members change --
      `brawler-18p → brawler-6p`, `gunship-13p → gunship-19p`, `rammer-7p → rammer-6p`,
      `shedder-19p → shedder-18p`, `shedder-6p → shedder-10p` -- and `rammer-11p` keeps its place
      in the bucket while moving within it. `corepox-canon.ts --check` is 14/14 on the new file.
- [ ] **A pinned `face` is dropped when a waypoint is commanded too**, found 2026-08-21 by the
      session building the mining node, confirmed here on the duel's stock AI. Not fixed.

      The `cmd.drive` branch was normalised on 2026-08-21 (entry below) and the `cmd.target`
      branch was deliberately left on flat `[1, 1, G.torque]` with `G.torque = 8`. The reasoning
      written into the drive branch applies to the waypoint branch as well: a torque row two
      orders of magnitude smaller than the linear rows means the allocator serves position and
      treats rotation as rounding. When the two demands **agree** that is a trade; when the
      waypoint is perpendicular to the heading it is a rout. Their miner — commanded
      `{target: ring point, face: bearing-to-seam}` — flew the orbit nose-first at ~80° of
      heading error on five held-out seeds and fired the whole run into empty space.

      `chaseCmd` is the duel's stock opponent and it pins `face: brg` on every tick, so it has
      the same shape. It should be mild, because its target lies **along** the bearing
      (`self + unit(brg)*k`) — translation and heading agree. `tools/corepox/corepox-aim-hold.ts` says it
      is mild for one hull and a rout for two:

      ```
      attacker            engines   travelled     |err| mean  median   inside the 25 deg arc
      gunBoat                 2 eng   17.0 tiles         80      90            8%
      orbDroneChassis_hull    2 eng   17.5 tiles          5       6          100%
      drifter                 1 eng    1.9 tiles         85      90            3%
      ```

      They agree only if the hull's best thrust axis is its nose. `pilot` takes the
      `cmd.face != null` branch, which rotates the world demand into the body frame and does
      **not** gate the burn on heading agreement the way the `face == null` branch does, so a
      hull whose `R.phi` is off-nose flies at an angle and the heading demand competes at weight
      8 and loses.

      **What it costs**: `chaseCmd` gates `fire` on that same 25° arc, so the stock opponent is
      declining 92% and 97% of the shots it wants to take. Every headless campaign number
      measured with `control: "auto"` — including the economy audit — is therefore pessimistic
      about the player's side by an unknown amount.

      **Not fixed on purpose.** Raising the waypoint torque weight is a balance change that moves
      every mission and every corpus flight result, so it wants the mission gates and a corpus
      A/B, not a one-line edit. The other session took the app-level route instead: within 4
      tiles of the ring point their `minerCmd` returns `{target: null, face: bearing}`, so the
      linear rows are zero and the turn is all there is to allocate (0% → 49% inside 20° on their
      worst seed). That is available to any caller and needs no shared change.

      **Fixture warning, because this probe walked into it.** Three of the six hulls first
      measured scored 0° error and 100% inside the arc while measuring nothing: `aimPlayer` and
      `laserpost` have no engine at all, and `spike`'s engines are wired, which `pilotActuators`
      skips — so the pilot wrote nothing and the ship either sat at its starting heading or flew
      its own program. A zero heading error is what perfect aim and a ship that never turned look
      like from the outside. The tool now prints free-engine count and distance travelled and
      labels those rows as not a measurement.

- [x] **The flight model turned the wrong amount, in both directions**, 2026-08-21. Tom: "I am not
      convinced the auto thrust works properly. I seem to turn very slowly sometimes and pressing
      forwards turns the ship even though it has the capability not to turn, are the thrusts moments
      calculated properly? Is A and D turn of strafe, I would expect turn but please confirm this."

      **A and D are turn.** `humanControl`'s table is `{w:[1,0], s:[-1,0], a:[0,-1], d:[0,1]}` read
      as `[thrust, yaw]`, so A/D write yaw and nothing writes a lateral demand — there is no strafe
      key. Space fires, a click on the field sets a waypoint, and any WASD press clears `target` and
      `face`. Unchanged; confirmed by reading, not altered.

      Two separate defects behind the other two complaints.

      **1. The torque row was divided by mass.** `pilotActuators` built each engine's column as
      `ux = dx/mass, uy = dy/mass, t = (lx*uy - ly*ux)/I`, but `Ship.force` divides only the linear
      term — `vx += fx/mass*k` against `w += (r x f)/I * k/D`. So the pilot's model understated every
      hull's turn authority by exactly its own mass, which is why the complaint is "sometimes": the
      error is the ship's size.

      ```
      tools/corepox/corepox-thrust-moment.ts -- fires the engines and reads the integrator back
      before   measured yaw / model yaw = mass exactly, 400/400 corpus ships within 2%
      after    measured yaw / model yaw = 1.000, range 1.000..1.000, 400/400
      ```

      The linear row was already right (median measured/model speed 1.000), which is what makes the
      one-character fix safe: `t: (lx*dy - ly*dx)/ship.I`, off the raw unit vector. `yawP` feeds
      `wWant = sqrt(2*amax*sweep)`, so the turn profile was commanding a slower turn than the build
      could hold. Fixing the row alone: a 90° `cmd.face` turn settles **1.12x faster** (median over
      12 ships), and corpus waypoint flight improves — `tools/corepox/corepox-autopilot.ts 400 --all` goes
      **69.8% -> 71.8% arrived**, and **83.5% -> 86.1%** among ships that can torque both ways.

      **2. Under WASD, yaw asked for zero TORQUE and the weights made rotation an afterthought.**
      The drive branch demanded `b = [axis*thrust*along, yaw*availableTorque]` at `wt = [1,1,2]`.
      Zero torque is not zero rate: it declines to *add* spin but never takes away the spin the
      hull's own asymmetry is producing. And the flat weights compare a linear row in tiles/s^2
      against a torque row two orders of magnitude smaller, so the allocator served position and
      treated rotation as rounding — which is the "turn very slowly", not the mass error.

      yaw is now a **rate** demand (`alpha = G.rate*(yaw*yawP*TAU - ship.w)/KA`, so yaw = 0 means
      hold this heading) and both demands are asked for as a fraction of *this hull's* own
      authority, which also makes the feel independent of ship size. `tools/corepox/corepox-drive-yaw.ts`
      A/Bs four demand shapes over the 40 corpus ships that can torque both ways and move:

      ```
      holding W, unwanted spin      4.77 -> 0.15 deg/s median,  19/40 -> 1/40 above 5 deg/s
      holding W already spinning
        at 60 deg/s, after 3s       6.39 -> 0.18 deg/s
      holding D, turn rate          4.25 -> 21.68 deg/s          5.1x
      W and D together              6.61 -> 21.40 deg/s turn, speed 2.87 -> 1.89 tiles/s
      forward speed holding W       100% -> 96% of the old median
      ```

      That last line is the price and it is deliberate: an asymmetric hull cannot make full thrust
      and no torque at once, so flying straight costs 4% of the median build's speed. A symmetric
      one pays nothing — `corepox-duel-check.ts` reports 5.17 tiles/s under held thrust before and
      after, to the digit.

      **What still spins is the build's failure, not the pilot's.** 3 of the 12 sampled hulls hold W
      and still turn faster than 5 deg/s; one of them has no reverse torque at all, so no throttle
      vector cancels its own thrust asymmetry.

      Not affected: determinism (`corepox-determinism.ts` identical across 3 runs),
      `corepox-engine-test.ts` all checks, missions 12/12 winnable with the reference solutions and
      0/12 winnable with no input at all.

      **Verified in the browser** after the module block reached `corepox.html`:
      `corepox-qa-campaign.ts` 11/12, the same 11 as before the change, with FollowBoss still the
      only failure and failing the same way (builds 7/7 parts and 6/6 wires, then loses the fight).

      **There is no arrival deadband**, checked because a second session reported the pilot parking
      about three tiles short of a waypoint. `tools/corepox/corepox-arrival.ts`: the same command on a hull
      that can push **both ways along its thrust line** and is free to turn settles at **0.00
      tiles**. What that needs is reverse, not a second axis — both fixtures report `rocket=true`
      on axis (0,-1). The one that stalled has two engines pointing the same way, with `face`
      pinned, so it reaches the projection of the target onto that line and stops, which is all it
      can do. Swept round a 10-tile circle at `face: 45` it does not leave the spot at all for
      targets at 90° and 135°, throttles [0,0]. Pinning `face` on a hull that cannot reverse is the
      constraint; the pilot is not declining to arrive.

      The tool prints each fixture's island sizes and engine count next to the result, because a
      component placed where nothing bonds to it is discarded by `splitDetached` at t=0 and the hull
      that flies is not the hull that was written. That is not hypothetical: it is what the reported
      stall turned out to be — two lateral engines at px ±2 with nothing at ±1, thrown away before
      the first tick, so every run taken after "I added lateral thrust" was still the single-axis
      hull. A benchmark should certify its fixture is legal by the system's own rules before it
      reports, and this one now does.

      The allocator's *waypoint* weights (`G.torque = 8`) were left alone. They now sit on a torque
      row `mass` times bigger, which is where the +2pp of corpus arrivals comes from; retuning them
      is a balance decision and wants the mission gates, not a corpus statistic.

- [x] **The refit bench shows what you are about to fight, and its LAUNCH is above the board**,
      2026-08-21. Tom: "I've made the ship but how do I start the mission in a duel encounter. Also
      I would expect to see the enemy during the build stage of the encounter." — then, having
      found it: "ok I found the button I just needed to scroll, but combining the enemy with the
      dual is still relevant".

      LAUNCH was the last child of the bench, under the ship editor, and the editor's board is as
      tall as the layer it opens in — so on the map the only control that ends the phase was off
      the bottom of the screen with nothing to say it was there. It now sits on the HOLD row, top
      right, with `revert` beside it. Reproduced and then verified with
      `tools/corepox/corepox-encounter-shot.ts`, which drives the map the way a player does (select a
      reachable node, JUMP, wait for the bench).

      The opponent is drawn on the bench from the same spec the battle will load, via the board's
      own `shipNode`, so it wears the team tint it will wear in the fight. This is safe to show a
      phase early because `encounterFoe` is a pure function of `(node, camp.seed)` and **not** of
      your hull — refitting between the preview and the battle cannot change the answer.

      One bug on the way, worth the note because it is silent: `loadShipSpec` returns `{spec, …}`
      and handing that wrapper to `new Ship` builds a hull with **no components** — no error, an
      empty `<svg>` with a viewBox of `"Infinity Infinity 1 1"`. The probe that printed the viewBox
      is what found it; the panel looked merely empty.
- [x] **A hit shows**, 2026-08-21. Tom: "One missing feature from the port is a component should
      flash when damaged, so it's clear it is happening." `ShipComponent.damage()` ends with
      `StartCoroutine("displayDamage")`, and `displayDamage` is six lines that do **two** things the
      port had neither of:

      ```csharp
      material.shader = Shaders.highlight;
      yield return new WaitForSeconds(.1f);
      material.shader = Shaders.normal;
      spriteRenderer.color = new Color(1, 1, 1, (float) this.hp / stats.maxHp);
      ```

      So: a tenth of a second of flat highlight, and then a permanent alpha of `hp/maxHp`. The
      second one is the bigger gap — damage was completely invisible between "full" and "gone".

      `Sprites/Highlight` is a Unity built-in and is **not** in the decompile, so flat white is
      inferred from the name, not read. `brightness(0) invert(1)` is the SVG equivalent: every
      opaque pixel goes white, alpha untouched. The 0.1s is read.

      The fade is floored at **0.35** rather than the original's bare `hp/maxHp`, and that is a
      deviation on purpose: these drawings are neon line art on black where the sprites were
      filled, and below about a third a part stops reading as damaged and starts reading as gone.

      Gated by `tools/corepox/corepox-damage-flash.ts`, which samples the live DOM on every animation frame
      from inside the page, because a screenshot cannot gate a 100ms event. On Aim, over 8s:
      **7–8 flashes, mean 137–161ms** each (overlapping hits extend one), lit on 14–15% of frames,
      never more than 2 components at once, and damaged parts settle across the whole range
      0.35–0.98. One frame was caught on camera in `tools/screenshots/corepox-damage-flash.png`.

      The fixture choice is itself a finding. Twin turrets looks like the obvious mission — both
      posts open fire on the handed ship immediately — but that ship loses in 1.4s and most of its
      parts go from full hp to zero in one event, and a fatal hit is not drawn (the component is
      hidden the same frame). It reports **0 flashes while damage is plainly happening**. The first
      version of the probe also counted hidden nodes and read 97% of frames lit on that mission,
      because the loop stops on DEFEAT and freezes the filter on dead parts. Aim's armour takes
      graze damage and survives it, which is the case the flash exists for.

      Costs nothing: `corepox-frame-budget.ts` reads 119.9/s, p50 raf gap 8.3ms, against 119.7/s
      before. The filter is written only when the lit state CHANGES, not every frame.
- [x] **Five components redrawn from the design doc**, 2026-08-21. Tom: "I have refreshed the
      graphics for many of the components", pointing at a claude.ai design project, *Shipyard
      Concepts*, imported through the design MCP and kept at
      `data/corepox/shipyard-concepts.dc.html` so the import is reproducible.

      Brain, Engine, Lazer, Radar and LaserTurret2 stopped being traces of the shipped sprites and
      became drawings authored ON the lattice. What that buys is stated in the doc's own title for
      option 5a — "leads land on the joints, so the art explains the wiring". Each part's drawn
      leads now arrive where `JOINTS` says its joints are, and the doc's joint tables agree with the
      engine's on all five without an edit: Engine's four live joints are `N[0,1] E[1] W[1]`, the
      upper half of the mount cell, which is `JOINTS.Engine` exactly; Lazer's are the base cell's
      bottom edge and one low on each side; the turret's eight sit on the plate's sides and bottom
      with the top edge clear because the arm swings through it; Radar's six are on the skirt only.

      The import is a coordinate rewrite, `art = doc*0.5 - 2` (the doc draws 112 units to the cell
      with a 4-unit margin, `ART_TILE` is 56), and it is checked rather than eyeballed:
      `tools/corepox/corepox-art-check.mjs` rasterises the design doc's own SVG and the rewritten one at the
      same pixel size and diffs them. Brain, Engine, Lazer and Radar are pixel-identical, 0 of
      12544/25088/37632/75264. LaserTurret2 differs in 200 of 200704, all of them the pivot cap,
      which is moved into `#turret2-barrel` on purpose so it draws over the arm.

      Two things are dropped on the way in: the sockets and the port labels. `portNode` draws those
      live with the value in them, and a static disc under a live one is two discs. The short leads
      that run from the socket position toward the joints are kept.

      Consequences elsewhere, all of them recorded where the number lives:
      - anchors — the art frame starts at the footprint's corner, so `SYMBOL_FOR` for these five is
        the centre of cell [0,0] by construction, 28 art units in. `corepox-anchor-truth.ts` reads
        them 3.3–3.7 units off the sprite pivots, because the new art fills a whole cell where the
        sprite filled 0.9 of one. That is the redraw, not an error, and the tool says so.
      - `ART_TURRET_DEG` 68.82 → 90. The barrel is authored pointing +x instead of at whatever angle
        a trace happened to be drawn at, so the constant is now a fact about the drawing.
      - `TURRET_PIVOT` (33.95, −30.44) → (28, −22), read off the doc's pivot ring rather than
        measured off a trace.
      - joints are drawn at the THIRDS, which is what the doc draws and what the leads point at.
        `Ship.jointList` produces both points from one walk of the table — the mating key stays at
        `Metrics.cs`'s ±0.25, which has to be exact in binary because two joints bind when the
        points coincide, and the drawn point is ±1/6. Nothing physical reads the drawn one.
- [x] **The board shows joints**, 2026-08-21, from the same doc (option 5c). A joint belongs to the
      PAIR, so it is drawn once, straddling the cell edge with half in each cell, and only where two
      parts agree; a part on its own shows none. Every ship, and in battle as well as in build --
      Tom: "I can't see the new joints being drawn during battle", because the first version sat
      behind the `editable()` gate. It is drawn off `s.live`, so a joint vanishes the moment either
      part it binds is destroyed, which is the ship coming apart shown a frame before the split
      does it. It costs nothing measurable: `corepox-frame-budget.ts` on Aim reads **119.7/s before
      and 119.8/s after**, p50 raf gap 8.3 ms both ways.

      This makes visible the rule that decides whether a ship is one body — until now nothing on the
      board said anything about it, and a player could bolt a Radar to the side of a core, see them
      touching, and watch the ship come apart on the first hit, because `JOINTS.Radar` is the skirt
      only. Verified in `tools/screenshots/corepox-art-m5.png`: capsules appear on every armour seam
      and on both sides of the turret plate, and none appear beside the Radar's dome.
- [x] **`BEAM_R` 0.75 → 0.25**, 2026-08-21, same day, on Tom's second report: "maybe the radar
      geometry is off, FD96E630 self intersects with its own radar and dies, but that seems like a
      collision bounds bug". It is not the Radar's bounds. That ship's Lazer at `[3,1]` fires up
      the `x = 3` column; the Radar's cells at `x = 2` are 1.0 tile away, and `HIT_R + BEAM_R` was
      1.25 — so a 2.5-tile-wide beam ate whatever sat beside the barrel. Three of its components
      were losing 5hp/s to its own guns; at 0.25 one is, and that one is a Lazer firing straight up
      its own turret's column, which is that player's design.

      0.75 was a *chosen* number defended by one argument — that Aim, the mission which exists to
      teach the radar→turret wire, needs the width. **Falsified by playing it**: Aim wins at 0.75,
      0.5, 0.25, 0.1 and 0, in 26.8s to 27.6s. `corepox-parallax.ts`, which produced the ±10°
      window the choice rested on, holds the target still; the rocket does not. The replacement is
      bracketed rather than chosen — `< 0.5` so a beam misses the cell beside the barrel, and
      `> ~0.1` because `corepox-solve.ts` finds 0 of TwinTurrets' 140 legal builds winning at 0
      against 1 of 140 at 0.25, 0.4 and 0.75. Details and the prefab argument for "small" are in
      `plan/corepox-design.md` §13.5.

      Blast radius again: `FollowBoss` needed its third solution of the day (16 upright layouts,
      one winner, 34.1s) and the corpus self-harm sweep came back to where it started —
      **347 ships / 1901 components**, against 349/1892 before any of today's work and 362/2003
      with solid footprints and the wide beam. The whole of that increase was guns eating their
      own hulls.
- [ ] **`FollowBoss` loses in the browser and wins headless, and it is not the harness.**
      `corepox-qa-campaign.ts` has been 11/12 all day: DEFEAT at t=5.0s, `lost Brain@0,0`, enemies
      untouched, while `corepox-play-missions.ts` wins the same build at 16.8s. The first suspect
      was a stale engine in the notebook, and that WAS true for most of the session — the engine
      module carried the whole solid-footprint change uncommitted and unsynced, so every browser run
      before 2026-08-21 08:15 was judging the old physics. Syncing it did not change the verdict.

      What the two harnesses actually disagree about is 5 hp. A headless trace of the installed
      solution reads the core down 20 → 15 → 10 → 5 by t=5.0s and holding, with `World.EXHAUST`
      off making no difference, and the Gun Boat sitting at 38 tiles against a 40.6-tile beam
      range. So it is not self-fire and not the exhaust: the boss is hitting an exposed core
      through the gaps in a 7-part hull, and the reference solution survives headless with one beam
      of margin. The browser run takes that beam.

      The fix is a solution that ends the match unhurt, which `corepox-boss-rebuild.ts` already
      scores for (`core ok`); the candidate it found on 2026-08-21 uses two rotated parts and lost
      in the browser a different way (built 7/7, wired 6/6, then shredded to 1 part by t=388s).
      Not fixed. The mission is winnable and the level is not at fault.
- [ ] `tools/corepox/corepox-econ.ts` reports 0 shots landed in every pairing and always has: it counts
      `w.beams.filter(hitOk)` *after* `stepParticles` has already dropped the beam that hit. The
      hit-rate column has never carried information. Not fixed, not load-bearing for any gate.
- [x] Persist: sync modules to `corepox.html`, verify boot. corepox-missions + corepox-game
      inserted, canonical, in bootconf mains, spec minted, sitemap updated. Boots with 0 console
      errors; mission 1 completes through the DOM (corepox-qa-play.mjs); Aim runs 17.9s of sim in
      20s wall (corepox-qa-aim.mjs). lopebooks@2949e16f
- [x] **The two bench gates were testing furniture the player can no longer see** (2026-08-21).
      Turn 9 of "Shipyard Concepts" retired the mode rail and the tray — "Refit is not a mode with
      its own furniture — it is this board with the clock in HARD and the hold full" — and the
      encounters moved onto the shared `shipBoard`. `corepox-bench-drive.ts` then failed honestly:

      ```
      TimeoutError: click: Timeout 30000ms exceeded.
        - waiting for getByRole('button', { name: /^rotate$/ })
      ```

      `corepox-bench-menu.ts` did not fail, which was worse — it asserted on `q.mode() === "select"`
      and on tray text, and `shipEditor`'s compat `qa.mode` answers `"select"` unconditionally.
      A gate that passes by reading a constant is not a gate.

      Both deleted, replaced by `tools/corepox/corepox-bench-board.ts`, which goes in through the MAP
      (`[data-node="n1-1"]` → `[data-act="jump"]`) and drives the board's own gestures — a chip
      dragged off the rail, a port dragged to a port, a disc scrubbed:

      ```
      the bench opens on a rail of parts                     5 rows
      the rail is the campaign's hold, not a palette         Armour:4 Constant:2 Engine:2 Lazer:2 Radar:1
      one drag off the rail places a part                    3 -> 4 parts
      and the hold pays for it                               Armour 4 -> 3
      the rail runs the Armour down to nothing               Constant:2 Engine:2 Lazer:2 Radar:1
      and an exhausted row places nothing                    7 parts, unchanged
      one drag from a port to a port makes a wire            1 -> 2
      dragging a Constant's disc scrubs it                   100 -> 113
      LAUNCH is inside the viewport                          y=485..525 of 1000
      ```

      Two things the rewrite had to learn. The destination of a drag must be resolved AFTER the
      press, because arming a chip paints ghosts and the ghosts feed the camera, so the viewBox
      moves between computing a point and arriving at it. And "any out port → any in port" is not
      a wire test on this hull: the bench opens on Brain/Constant/Engine whose single legal wire is
      already in the spec, so the drag re-made the wire that was there and the count never moved —
      read as a failure for one run until the gate started wiring into a part it had placed itself.

      The overdraft assertion is new, and it is the one the old bench could not make: the editor
      used to let a design overdraw and reloaded the last affordable one afterwards. The rail never
      offers a part the hold does not hold, so an exhausted row is inert.
- [x] The lab and the shipyard roster still render on the rewritten `shipEditor` (2026-08-21,
      `tools/scratch/lab-boot.ts`). Neither passes `parts`, so the hold is every non-mineral type
      at `Infinity` and the rail reads `∞` — 11 rows, 0 console errors, camera cluster and foot
      present (`tools/screenshots/boot-corepox-lab.png`, `boot-corepox-shipyard.png`). The
      shipyard's own intro cell still described the retired flow ("Click a part then a cell to
      place it, drag nothing") and was rewritten to describe the rail.
- [x] **The tempo chip is turn 9's, and the refit bench draws it too** (2026-08-21). Two things
      were wrong, and only one of them was a colour.

      The hues were a traffic light and turn 9 is not: read back out of
      `Shipyard Concepts.dc.html`, the live chip is

      ```
      border:1px solid rgba(255,92,114,.5); background:rgba(255,92,114,.08)
      color:#ff5c72  LIVE      clock runs · damage lands
      ```

      and HARD is `#e8ecf5`. So LIVE was green — "everything is fine" about the only state where
      damage lands — and HARD was amber — "warning" about the state that cannot hurt you. The chip
      also tints its own border and ground from the hue and is an 8px rectangle, not a pill.

      The second was the "one screen" claim itself. `CLOCK` and the chip markup lived in
      corepox-game, so a refit bench drew no chip at all, and turn 9b's first stated difference —
      "The tempo chip reads HARD, and the resume control reads `LAUNCH ▶` instead of ▶. Same
      control, same corner." — was true in the code and invisible on screen. Both moved to
      corepox-board as `CLOCK` + `tempoChip(mode, {t, mob})`; `shipEditor` takes `tempo` and the
      duel encounter passes `"build"`. `t: null` draws no clock column, because a chip reading
      `0.0s` beside HARD says the match has started when it has not.

      The encounter's own header lost its `scrap` chip in the refit phase only — the rail's head
      carries `◆ 214` and the header carried `scrap 214` 30px away, which reads as two numbers.

      `tools/screenshots/clock-build.png`, `clock-live.png`, `bench-corepox-duel-encounter.png`.
      Caught in passing: `chrome({mob, pad, chip})` already binds `chip`, so the first version
      threw `Identifier 'chip' has already been declared` — the bench gate reported it as a console
      error while every assertion still passed, which is the whole reason it collects them.
- [x] **Armour and the joint mark, off turn 5h** (Tom, 2026-08-22 — "There are improved armour and
      joint graphics that need copying into the build in the design"). Re-fetched
      `Shipyard Concepts.dc.html`: 215.6KB against 167KB on 2026-08-21, one new turn (10, the
      station — the other session is already on it, `stationView`/`stationStock`/`repairQuote`) and
      one new option, **5h Armour — 1 cell, all 8 joints live, and it tiles**. Turns 8 and 9 changed
      only where they draw an Armour chip: the hexagon `M8 22 44 8l36 14v44L44 80 8 66Z` became the
      chamfered plate.

      Two changes, and neither was the one I expected going in.

      **The plate.** 5h names the defect precisely — "a single cell read as a button and a field of
      them read as a bubble sheet" — and `tools/screenshots/armour-before.png` is that sentence: 24
      rounded squares with gutters. What replaced it is a chamfered plate whose corners are cut at
      45°, so four plates leave a dark diamond between them. The diamond is negative space; nothing
      draws it.

      The part that was not a path edit: **the art box had to grow.** Every recovered symbol is
      authored in a 46.59-unit box on a 56-unit cell, so no part has ever reached its own cell edge
      and plates *cannot* abut — `armour-zoom.png` at the intermediate step shows a clear gutter
      with the new chamfer already in. A `use` maps art unit `u` to `u - viewBoxMinX - anchor`, so a
      plate spanning −28..28 needs `viewBox -2.08 -2.08 60.16 60.16` and `SYMBOL_FOR` anchor 30.08:
      art 0 → −28, art 56 → +28, exactly. Geometry is 5h's at ×0.5 — chamfer 9, inner outline inset
      6 chamfer 7, rivets at 6.5/49.5 r 1.5, ribs at y 21/28/35 across x 13..43.

      One departure, stated: 5h strokes the outline at 3 (→1.5 here) and this uses 3.4. The design
      is a flat mock; our sheet is stamped through `cp-bloom` beside eleven parts still on the
      recovered art at 4.16, where 1.5 reads as a different game. The alternative — take 5h's weight
      and restroke everything — is right, and it is turn 5's whole component sheet, not this change.

      **The joint mark, which was drawn the wrong way round.** It ran long ACROSS the seam
      (`0.16 × 0.24` tile, 2.4 stroke, filled centre disc), which draws a rung *between* two cells.
      5c: "one symmetric capsule straddling the grid edge, half in each cell"; 9a: "joint = one 3px
      seam mark". 5c's own rect is `3 × 13 rx 1.5` at an 84 pitch — 0.036 and 0.155 of a tile — so
      it is long ALONG the seam and thin across, flat `#56e39f` at .45, no stroke and no hub,
      because anything with a rim reads as a part rather than as something belonging to the pair.
      Roughly a quarter of the previous ink: on the 5×5 wall the marks used to be the subject.

      The joint *model* needed nothing — `Ship.jointList` has returned `{mx, my, edge}` (drawn
      position at the thirds, plus which way the shared edge runs) since 2026-08-21, and `JOINTS`
      already agrees with turn 5 part for part: Engine 4, Lazer 4, Radar 6, Binary 12,
      LaserTurret2 8, Armour 8.

      ```
      before  tools/screenshots/armour-before.png   rounded rings, gutters, lozenge joints
      after   tools/screenshots/armour-seam.png     flush plates, dark diamonds, seam capsules
      chip    tools/screenshots/chip-armour.png     26px rail chip, shot at dsf 4
      sheet   tools/screenshots/comp-armour.png     "1 cell · hp 100 · art armour-3", 8 joints
      ```

      Gates after: `corepox-bench-board.ts` PASS, `corepox-board-shots.ts` clean,
      `lope-preflight.ts` 2 NEW and both robocoop-5-srctools, none from corepox.

      **Armour is now the only part that fills its cell**, so it abuts its neighbours and every
      other part still sits inside a 46.59 box with a visible margin — see the Brain in
      `armour-seam.png`. That is a half-migrated look, not a bug, and it resolves when the rest of
      turn 5's sheet lands. `tools/corepox/corepox-art-extract.ts` still maps `Armour: "armour-2"`; that is
      correct and was left alone — it extracts the *Unity* art, and armour-2 is what that art is.
- [x] **A panned camera kept following the scene** (Tom, 2026-08-22 — "Its quite hard using the
      camera controls. After panning I think the camera should dettach from the scene instead of
      trying to follow all the components"). He is describing the data model exactly: `api.pan` was
      an OFFSET from the auto-frame, and `frame()` recomputes the bounding box of every framed ship
      origin plus every focus point on every draw. So a panned camera still slid whenever a part
      was placed, a ship moved, or the ghosts under a picked chip changed the box — and the width
      moved too, because `w` comes from that same box.

      `api.free = {cx, cy, w}` detaches it. Set on the first real drag — not on the pointerdown, so
      a 4px wobble on a click cannot take the camera off a fight — from the auto-frame's own answer
      with pan and zoom taken back out (`cx - pan`, `cam.w * zoom`), so the camera does not jump at
      the moment it detaches and the in-progress drag's origin stays valid. Cleared by `resetView`
      (the ⌖ pad) and by a board loading a new session. `api.moved()` now also reports true while
      detached, so the ⌖ pad is offered for as long as it is the only way back.

      `tools/corepox/corepox-camera-detach.ts`, and the point of it is the CONTROL — "the viewBox did not
      change" passes for a scene that never changed. The same action (arming a rail chip, whose
      ghosts are fed to the camera as focus points) is performed attached and detached:

      ```
      CONTROL — attached, arming a chip moves the camera   -616 -383 1232 767 -> -280 -174 560 348, 396px
      detached, arming the same chip leaves it alone       -450 -277 1232 767 -> -450 -277 1232 767, 0px
      re-attached after ⌖, the camera follows again        396px
      ```

      The control also shows how violent the old behaviour was: arming a chip did not merely nudge
      the camera, it took the view from 1232 units wide to 560. The first draft of this gate
      asserted on the ship flying instead and passed vacuously — an unbuilt hull never moves,
      `0,0 -> 0,0 = 0.00 tiles`.

      **The other half of "hard to use" is not fixed, because it is a gesture question, not a
      camera one.** A bare drag is almost never the camera on this board: `startGesture` gives a
      press on a part to a MOVE, and in `playing` it gives a press on empty sky to the FLY command
      (corepox-board.js:779, `kind: "fly"`, which takes the pan lock). Measured on the refit bench,
      2026-08-22 — the same 180px drag pans **0** units starting on a part and **95** starting on
      sky in BUILD, with the hull centre 34px from the centre of the board; and **0** from anywhere
      while playing. So the pan pad latch is the only route in a live match, and near-enough the
      only route over a built hull. Whether a bare drag should pan more often is Tom's call.

      `tools/corepox/corepox-camera-probe.ts` went 6/8 → 7/8 on the back of that. Two of its steps were
      stale rather than broken, and both were verified pre-existing by reverting the detach hunk
      and re-running — identical failures. Step 2 dragged bare from the centre of the board and now
      space-latches; it also recentres afterwards, because since this change a pan detaches and
      every later step would otherwise be measuring a camera that has been told to stop listening.
      Step 8 ("view opens when the SHIP moves") is still red and is NOT a camera fact: its own
      build sequence reports `conns: 0` and `ship moved only 0.00 tiles in 15s`, so it never
      reaches the thing it asserts. Left open — the campaign gate already proves wiring works by
      clicking, 11/12.

      Gates after: `corepox-camera-detach.ts` PASS, `corepox-board-shots.ts` clean,
      `corepox-bench-board.ts` PASS, `corepox-qa-campaign.ts` 11/12.

- [x] **`World.rng` is `Math.random` and nothing seeds it — duels replay, mining does not**
      (2026-08-21). Found while checking whether an engine push had moved a peer's mining gate
      from 5/5 to 3/5. It had not. Five consecutive runs of `tools/corepox/corepox-mining-check.ts` on
      one unmodified engine:

      ```
      run 1   5/5   18 pieces   630 scrap
      run 2   5/5   18          585
      run 3   2/5    6          180     FAIL
      run 4   4/5   13          390
      run 5   5/5   10          300
      ```

      Same tool, same build, same input. The reverted arm's 3/5 sits inside that spread, so the
      A/B could not have decided anything either way.

      `corepox-engine.js:1025` sets `World.rng = Math.random`. `seedRng` is exported and has
      exactly one caller in the repo — `tools/corepox/corepox-engine-test.ts`, which seeds for its own
      check and restores `Math.random` afterwards. Nothing in corepox-duel, corepox-mining or
      corepox-duel-encounter touches it.

      `tools/corepox/corepox-replay.ts` separates the claim from the assumption, because "the engine is
      nondeterministic" and "this gate is nondeterministic" are different statements and only the
      second was observed. Same seed, three runs, on `World.rng` as it ships:

      ```
      gunBoat vs aimPlayer               same
      laserpost vs orbDroneChassis_hull  same
      shooter vs proximityMine           same
      spike vs drifter                   same
      gunBoat vs laserpost               same

      mining, seed 3    DIFFERENT   scrap   0 /  30 /  30
      mining, seed 23   DIFFERENT   scrap 120 / 135 /  90
      ```

      So duels **are** reproducible unseeded — the duel path draws from `World.rng` only where the
      draw does not reach the outcome — and seeding makes mining reproducible too. The defect is
      scoped to the exhaust-on-rock path: a miner thrusts continuously, each exhaust particle is a
      Poisson draw from `World.rng`, and it carries `EXHAUST_DMG` onto the rock being cut. How
      much rock a run breaks is therefore a coin-flip sum, not a consequence of the ship.

      Consequence for tuning, not yet acted on: `rockHp 5` / `oreSpread 5` were chosen against an
      instrument that swings 2/5–5/5 on identical input. One-line fix for any such gate —
      `World.rng = seedRng(<fixed>)` before the runs. Applied here to `tools/corepox/corepox-attrition.ts`
      and `tools/corepox/corepox-aim-hold.ts` so the numbers quoted in "The map arc" below can be
      reproduced; both are unchanged in character after seeding (winner loses 0.0% of its parts in
      100% of wins; gunBoat still holds 80° of aim error and 8% inside the fire arc). The mining
      gate itself was left alone — it is a peer's tool and they have the finding.

      **The pin makes it repeat; it does not make it pass.** The peer pinned
      `World.rng = seedRng(20260821)` and got three byte-identical 4/5 runs. Sweeping the pin
      alone — their tool copied to `tools/scratch`, one `sed` on the seed literal, nothing else
      changed — the verdict moves with the integer:

      ```
      rng 20260821  4/5 seeds  PASS      <- the pinned one
      rng 1  5/5 PASS   rng 2  4/5 PASS   rng 3  4/5 PASS   rng 4  3/5 PASS
      rng 5  5/5 PASS   rng 6  4/5 PASS   rng 7  3/5 FAIL
      ```

      rng 7 clears `paid >= 3` and fails the line after it:

      ```
        ok  most fields pay                                    3/5 seeds
      FAIL  and the haul is several pieces, not a lucky one    4 pieces, 120 scrap
      ```

      Both bars sit inside the distribution rather than below it, so a different pin would have
      given a permanently red gate on unchanged code — and the natural reading of that is "the
      last change broke mining". A seeded single-draw gate is repeatable and still arbitrary; the
      verdict has to come from an aggregate over several pins (median, or k of n) if it is to mean
      anything. Suggested to the peer, not imposed — it is their tool; they took it and made the
      pooled run (5 layouts x 4 rng pins, rng 7 among them) the default, with `--fast` for the
      single pin and an assertion label that says out loud when it is running cheap.

      One caveat on the pooled gate, from the same sweep: its two bars are not two checks. Pieces
      and fields-paid move together across all eight pins —

      ```
      paid  5/5  5/5  4/5  4/5  4/5  4/5  3/5  3/5
      pcs    18   18   12    9    9    9    9    4
      ```

      — rank-identical, because both read the same draw. Pooling protects against picking an
      unlucky pin; it does not turn one measurement into two. The honest reading is one metric
      with a 4-to-18-piece spread on unchanged code.

- [x] **A mission that is cleared now PAYS, and the payment is a choice** (2026-08-22).
      "Shipyard Concepts" turn 11, imported from the design project and implemented.

      The defect first: `m.spoils` was drawn as a line of text on the victory overlay
      (`corepox-game`, "no spoils" otherwise) and reached no inventory anywhere. Every mission
      starts from its own authored `inventory`, so a part "won" at mission 5 did not exist at
      mission 6. That is Tom's "there are few chances to get more components", and it is most of
      why the boss reads as overtuned — you fight The Assassin with exactly the parts its own
      mission hands you.

      Two changes. A win offers **three cards and takes one** — the mission's authored spoils
      plus two drawn alternates, the rest burn — and what is taken is **carried into the missions
      after it**. Paid once per mission id, so replaying a cleared mission is not a farm.

      ```
      offered: Armour×2 (common)   Engine (common)   Radar (uncommon)
      took Engine ×1  ->  carried [{"type":"Engine","n":1}]
      next mission's rail: ["Armour×2","Engine×1"]
      ```

      PERFECT — every objective, no cells lost — is turn 11's fourth outcome and buys a fourth
      card with a guaranteed uncommon-or-better. It is the only place in the campaign where
      flying well pays more than flying adequately.

      One frame does all four outcomes, as the design asks: a coloured hairline, a verb, a
      fixed-width ledger column, and a right column that is either the choice or a summary.
      `spoilsPopup` and `damagePlate` live in corepox-board so the map's encounters can call the
      same frame later; `partIcon` was extracted from `shipBoard`'s closure rather than copied,
      so the card and the build rail cannot disagree about what an Orb looks like.

      Damage is drawn on the hull, not listed (turn 11). `shipNode` could not be reused for it —
      it hides a destroyed component (`display:none`) and the destroyed ones are the subject —
      so `damagePlate` draws live parts through `componentNode` and dead cells as hatched red cells
      on the same grid the repair will happen on.

      The hint bar states the deficit and does not recommend: "your hull is short 18 cells —
      LaserTurret2, Radar went with them". A card that replaces a lost type is *marked*, which is
      as far as turn 11 goes ("it informs the choice without making it").

      Gates. `tools/corepox/corepox-spoils-check.ts` (new, browser) PASS — the popup appears, three cards,
      one type never offered twice, the taken card is banked and appears in the next mission's
      rail, the two not taken are gone, a cleared mission offers nothing the second time, a loss
      offers no cards and retries the same mission, and a **reloaded** run offers the same three
      cards (determinism has to be checked across a reload, because a win — taken or passed —
      consumes that mission's one payment). `corepox-qa-campaign.ts` 11/12, unchanged; FollowBoss
      was already the sole failure. Preflight 24 findings before and after, none in a corepox
      block. `corepox-camera-probe.ts` fails 2 — **checked against HEAD's notebook in the same
      session and it fails there identically**, so it is not this change.

      Screenshots: `tools/screenshots/spoils-cleared.png`, `spoils-broken.png`.

      Not done, deliberately: the map's `encounterView` still ends a node with its old chip card.
      `spoilsPopup` was built where both can reach it, but wiring the run layer is a second
      change with its own gate and Tom asked for the mission popup.

- [x] **The run layer ends on the same frame, and the node commits on the BUTTON**
      (2026-08-22). `encounterView`'s result card is now `spoilsPopup` — the same element the
      mission campaign ends on, which is the design's own argument for it: one layout, and the
      outcome read off the colour and the noun rather than off a second screen.

      The load-bearing change is not the pixels. `done()` used to call `applySpoils` on arrival
      and then draw a card describing what had already happened; the taken card is part of the
      spoils, so the commit now waits for the button. Gated directly, because it is the kind of
      thing that looks fine and is not:

      ```
      race:  hold before {"Engine":3,"Lazer":2,"Armour":4,"Constant":2,"Radar":1}  scrap 214
        offered: Constant×3 (common)   LaserTurret2 (rare)   Armour×3 (common)
        ok  nothing is banked before the button    scrap 214, hold unchanged
        ok  and the node is not marked visited yet
        ok  the taken card is in the hold (LaserTurret2 ×1)
        ok  the cards not taken are gone           Constant, Armour
        ok  scrap is paid with it                  214 -> 264
      ```

      `spoilsOffer` replaces the single weighted roll, and `encounterSpoils` is now defined
      **through** it — the headless payment is the top card of the same offer, so a script and a
      player cannot be paid by two different rules. Rarity and stack size come out of `PART_COST`
      rather than a table beside it (`<=12` common, `<=30` uncommon, else rare; `<=10` arrives ×3,
      `<=18` ×2), so a common card is a real alternative rather than a consolation. Consequence
      worth stating: a winning node now pays a stack where it used to pay one part, which is a
      deliberate loosening of the run economy, not a side effect.

      PERFECT out here is the hull untouched — not a cell destroyed and not a cell scratched,
      which is rarer than surviving, because the run layer has no objectives to be perfect about.
      A draw is turn 11's SURVIVED: salvage only, no cards, "there is nothing to loot from a fight
      you left". A station keeps UNDOCKED.

      New gate `tools/corepox/corepox-encounter-spoils.ts`, PASS over two kinds — RACE for the card path
      (it resolves instantly) and DUEL for the draw path. It clicks LAUNCH through the DOM: the
      notebook's own cell chrome sits over the bench and a pointer click lands on the chrome
      instead, silently, which is what the first version of the gate timed out on.

      `corepox-encounter-check` PASS, `corepox-spoils-check` PASS, `corepox-qa-campaign` 11/12
      unchanged, preflight 24 before and after. Screenshot `tools/screenshots/spoils-encounter.png`.

      Layout note: with neither objectives nor a hull to draw — a race, a stop, a station — the
      ledger is the whole left column, so it sits at the top rather than being pushed to the
      bottom of a column sized for a damage plate.

- [x] **Six presses that did not do what they said** (Tom, 2026-08-22, one list). All six are in
      `bun tools/corepox/corepox-move-place.ts` (bugs 1-4, PASS, 0 console errors) and
      `bun tools/corepox/corepox-station-repair.ts` (bug 5, PASS); bug 6 is a number, not a press.

      1. **"a rotated component does not compute its footprint rotated."** `legalCells` tested
         `TYPES[type].tiles`, which is the UNROTATED footprint, while the engine rotates the live
         one. Measured on the refit bench: an Engine turned once goes `0,-1 0,-2` -> `0,-1 -1,-1`,
         and the board went on offering it the anchor `(1,0)` whose second cell is the Brain. Fixed
         by reading the footprint off the part itself (`ignore.tiles` minus its anchor), which is
         already rotated by the constructor; a part off the rail has no rotation yet, so TYPES is
         still right for that case and only that case.

      2. **"on missions the auto player does not shoot weapons when space is pressed."** Space was
         consumed as the pan modifier and returned early from `gameKey`, so it did nothing else --
         while the briefing the same repo prints says "WASD to fly · space to shoot"
         (`corepox-duel-encounter.js:568`). Space now fires whenever the clock runs and a `cmd`
         exists, and stays the pan modifier the rest of the time. F is unchanged. Panning during a
         match is still on the nub, the wheel and the middle button.

      3. **"if a component is selected for placement, you cannot access the rotation menu for
         anything, this feels off."** Two halves of one rule. `startGesture`'s own comment claimed
         "a tap on a ghost places it and a tap anywhere else puts it back", and only the ghost half
         was implemented -- a press off a ghost left the chip armed. `verbBar()` then opened with
         `if (!c || drag || picked) return null`, so the selection that press made had no menu.
         A press off a ghost now disarms the chip and then means what it would have meant with
         nothing held; the bar no longer gates on `picked`.

      4. **"after moving a component to leave a space, I cannot place a component back into that
         space."** Not a press bug: a mission ENVELOPE is a fixed recorded list of anchors and it
         does not contain the cells the mission's own ship arrived on. `bun tools/scratch/env-gap.ts`
         over all twelve:

         ```
         Cocoon         env  2 parts  1   outside: 0,0
         FollowCourse   env 35 parts 10   outside: 3,-2
         FollowCourseAdv env 35 parts 16  outside: -1,4 1,5 -1,5 2,4 3,0 3,2
         SideShooter    env  6 parts  3   outside: 0,0 0,1 1,0
         TwinTurrets    env  9 parts  3   outside: 0,0 0,1 1,0
         ```

         Move a part off one of those and the hole is unbuildable for the rest of the mission. The
         session now captures the ship's start cells and unions them into the envelope -- only when
         the mission offers an envelope at all, because `envelope: []` is a mission that forbids
         building (Connection, Aim, Avoid teach wiring) and unioning there would quietly turn it
         into one that allows it. Verified on SideShooter: the Lazer moves off `0,1` and `0,1` comes
         back into the ghost set.

      5. **"patch in the space station doesn't seem to repair the ship"** (and before it, "after
         repairing a node on a space station, I did not see the nodes look fixed"). PATCH wrote the
         repaired spec to `camp.ship` and called `build()`, whose first line is
         `keep = ed ? structuredClone(ed.value) : camp.ship` -- so with the old editor still
         mounted the rebuild read the damaged hull straight back off it. Differential, both
         directions, same gate: before, `PATCH is paid for 214 -> 202` passes while the hull stays
         `Brain@0,0 1/20`; after, the hull comes back `20/20` and the berth reads NO DAMAGE.
         One line: `ed = null` before the rebuild.

      6. **"armour seems a bit too strong."** Armour 100 -> 75. Not a defect fix -- a deliberate
         departure, and reversible in one number. What 100 buys, at `BEAM_DMG 5` per `BEAM_CYCLE 1.0s`
         (`bun tools/corepox/corepox-armour-balance.ts`):

         ```
         part            hp   seconds of one Lazer to destroy one
         Brain           20      4
         Constant/Radar  25      5
         Engine          50     10
         Lazer           75     15
         Armour         100     20
         ```

         One 1-cell part outlasting a mission that resolves in 3-74s
         (`tools/corepox/corepox-play-missions.ts`) is the whole complaint. 75 is not invented: it is what
         the game shipped before 2018-01-14, on 65 dated corpus ships from 2017-11-23
         (`tools/corepox/corepox-hp-eras.ts`). That patch took Brain 50->20, Binary 100->25, Constant
         50->25, Lazer 100->75, Radar 50->25, LaserTurret2 100->50 -- **Armour was the only part it
         moved up.** 75 is 15s a plate; 50 is the next step down if it still soaks too much.

         Weak evidence, stated as such: 30 seeded gun-boat duels per row show hp barely moving the
         result (100 and 75 give an identical 12/0/18 win/loss/draw at 5 plates), because duels at
         a 90s limit are draw-dominated and plates mostly do not die. What decides those rows is
         the NUMBER of plates, not their hp. The arithmetic above is the load-bearing argument.

         Method note worth keeping: mutating the shared `TYPES.Armour.hp` did not reach the ships
         at all under `notebook-import` -- a fresh 1-plate hull still came out 100/100 with the
         table at 10 (`tools/scratch/armour-duel.ts`), so the first sweep printed five identical
         rows and read as "hp does not matter" when it had never been applied. hp is stamped on the
         component instead (`Ship` reads `c.hp ?? T.hp`).

- [x] **Aim regressed to a DEFEAT for part of 2026-08-22 — gone, and not by anything I did**
      (found 2026-08-22 while gating the six above). `corepox-play-missions` reads
      `Aim loss 24.9s` with the reference solution and `corepox-qa-campaign` agrees from the
      browser (`built 14/14 parts 2/2 wires`, `VERDICT DEFEAT t=25.7s ... lost Brain@-1,0,
      LaserTurret2@0,0`). Both were WIN earlier the same day.

      Not the armour change: with `Armour.hp` put back to 100 and nothing else altered, Aim still
      loses at 24.9s. One constant flips it:

      ```
      sed 's/RESTITUTION: 0.2/RESTITUTION: 0.0/' modules/@tomlarkworthy/corepox-engine.js > /tmp/e.js
      ENGINE=/tmp/e.js bun tools/corepox/corepox-play-missions.ts      # Aim  win 26.9s
      ```

      so it is the new impulse in `collide()` that Aim's hull cannot survive.
      aimPlayer is 11 Armour plates around a Brain and a turret; it is the most collision-exposed
      hull in the campaign, which is presumably why it is the one that broke.

      **Closed 2026-08-23, and NOT by the change above.** `corepox-play-missions` reads
      `Aim win 27.0s` and `corepox-qa-campaign` `WIN built 14/14 parts 2/2 wires` on the current
      engine, with `RESTITUTION` still at 0.2. The engine moved underneath it in between — the
      Explosive-on-contact-destruction work landed, which touches `damage()` and `detach()` — and
      the `RESTITUTION 0.0` probe no longer separates anything (`win 27.0s` either way). So the
      measurement above was real for the window it was taken in and is no longer reproducible;
      what actually fixed it was not established, and if Aim fails again this is where to start.

- [x] **Taking the spoils IS the transition — one click back to the map** (2026-08-23, Tom:
      "After choosing spoils we go back to the battle map instead of up to the map, so there is a
      pointless transition there").

      The map's layer carried its own exit. `exitAs("back to the map ▶")` put a control on the
      layer bar the moment a node resolved, and that was right when the node ended on a chip card
      with no control of its own — the comment beside it records the measurement that put it
      there (`tools/scratch/encounter-spoils.mjs`: the layer stayed up with no button). Since the
      node started ending on `spoilsPopup`, TAKE & JUMP already commits the campaign, so the
      second button left the player looking at a finished battlefield to press "back to the map"
      on a screen they had already left.

      `exitAs` is gone and `onDone` calls `closeLayer()`. One click.

      New gate `tools/corepox/corepox-map-return.ts` — the transition, not the spoils: JUMP from the map,
      launch, take a card, and land back on the map.

      ```
      ok  JUMP opens the encounter layer
      PERFECT
      ok  taking the spoils lands back on the map, with no second click
      ok  no 'back to the map' button is left behind
      ok  the marker moved to the node        n0-0 -> n1-0
      ok  and the node it came from is visited
      ```

      It prefers a race/debris/rescue node so the check does not spend a 60s duel limit proving a
      transition, and falls back to the first reachable one. `corepox-encounter-spoils` PASS,
      preflight 24 before and after.

- [x] **The autopilot is opt-in now, and off by default** (Tom, 2026-08-23: "I don't like
      auto-pilot being on by default, it gets triggered easily by panning, so can we make that
      mode opt-in and off by default").

      Turn 7b's press table gives sky-drag one meaning in both states — "go there, facing the
      drag" — which is exactly the drag a player makes when they only want to look around. While
      the clock ran there was no way to pan from empty sky at all, because the fly gesture took
      the pointer and locked it.

      A pad (➤) joins the camera cluster under the pan handle, drawn only while a mission is live
      and a `cmd` exists: dim when off, amber when armed
      (`tools/screenshots/autopilot-off.png`, `-armed.png`). Off, a press on sky arms nothing and
      the camera's own drag-to-pan gets it, which is what a bare drag already does in BUILD.
      Disarming also clears the standing waypoint — leaving the ship flying to a target the
      player can no longer see or cancel is worse than the gesture it replaces. `clearGesture`
      and `load` both reset it, so a match never starts armed.

      **WASD, F and space are untouched.** They are direct commands, not a waypoint; the
      autopilot is only the pointer half of the control scheme.

      New gate `bun tools/corepox/corepox-autopilot-optin.ts`, PASS, on FollowCourse (no enemies, so the
      hull survives long enough to drag on). It measures the complaint rather than the flag:

      ```
      off    sky drag -> waypoint null,  camera moved 103.8 view units
      armed  sky drag -> waypoint [6.39, 3.22],  facing -63.5 deg
      disarm -> target null, face null
      ```

      Gate note worth keeping: the first version resolved the sky point from a far TILE, which
      landed outside the svg while the camera was framed on the hull. A press there reaches
      nothing, and every assertion then reads "no waypoint" for the wrong reason — including the
      armed one, which is what exposed it. The point is now taken in screen space inside the
      board's own rect, on the far side from the hull.

      `corepox-bench-board` PASS, `corepox-move-place` PASS, `corepox-camera-detach` PASS,
      `corepox-camera-probe` 7/8 (step 8 unchanged and unrelated — its build sequence reports
      `conns: 0`).

- [x] **A run starts on a bare Brain** (Tom, 2026-08-23: "the starting ship is dumb. Just start a
      map with a simple brain and no more").

      `newRunCampaign` handed out `SHIPS.wiredCore` — Brain + Engine + Constant, **already
      wired** — on the argument recorded in its own comment: a hull that flies and cannot shoot
      makes the first refit a real decision. It does the opposite. It makes the first refit an
      edit of somebody else's ship, and the wire is already drawn, so the one thing the game is
      about has been done for you before you arrive.

      Nothing is taken away — the two parts that were bolted on move into the hold:

      ```
      before  hull 3 parts, 1 wire  [Brain Engine Constant]   hold Engine 2, Lazer 2, Armour 4, Constant 2, Radar 1 = 11
      after   hull 1 part,  0 wires [Brain]                   hold Engine 3, Lazer 2, Armour 4, Constant 3, Radar 1 = 13
      ```

      14 parts either way, and scrap is unchanged at 214, so the boss band (29 parts) is as far
      away as it was.

      Gated in `tools/corepox/corepox-encounter-check.ts`: the hull is one Brain, no wire, and
      hull + hold still totals 14 — the last of those is what says the displaced parts went to
      the hold rather than vanishing.

      Two tools were restating the loadout instead of reading it, and both printed the old hull
      after the change. `corepox-econ-audit.ts` had the hull and the hold transcribed as literals
      under a header claiming it "reads the shipped tables rather than restating them"; it now
      reads `newRunCampaign`, which resolves headlessly with only `SHIPS` supplied and so does not
      drag in the battle stack. `corepox-bench-board.ts` assumed the starting hull carried a
      Constant to scrub and an `out` port to wire from — a Brain and an Armour have no ports at
      all, so the pair lookup returned null while the gate still reported "placed an Engine to
      wire into". It now places both ends. Its `freeCell` also re-derived "any free neighbour",
      which is only a legal anchor for a ONE-cell part; with four plates around the Brain it
      handed an Engine a cell the board would not take. It asks `qa.legal(type)` now, so the gate
      tests the same set the press does.

- [x] **Parts go down already turned** (Tom, 2026-08-23: "we should be able to place components
      rotated, I think there should be a rotate button above the shelf, which will rotate all the
      parts in the shelf and also when placed. Also I think the ghosts are not rotated
      currently").

      Rotation used to be a verb you applied to a part that was already down: `commitBuild` wrote
      `dir: "up"` unconditionally, so building anything sideways was place-then-rotate, and the
      rotate is a second selection on a part sitting in the wrong shape.

      One angle belongs to the whole RAIL, not to a chip — `placeDir`, and a `↻ UP / RIGHT /
      DOWN / LEFT` control at the top of the shelf that steps it. It reads the angle out rather
      than only being a button, so the rail says which way it is pointing with nothing armed. It
      is on all three rail forms: the open desktop rail, the collapsed one, and the phone shelf.
      Four things follow it — every icon in the rail, the legal-anchor set, the ghost, and what
      lands.

      The ghosts were the confirmed half of the report, and they were wrong in two ways at once:
      the art drew upright, and the cell outline came from the UNROTATED `TYPES[type].tiles`. The
      art now turns on its holder, the same way a live component's holder does in
      corepox-render's frame loop. The cells deliberately do NOT: they are drawn in the ship's
      frame at the offsets `rotTile` reports, which is the same function the legality test used —
      so the outline is the footprint that was tested rather than a second construction of it
      that could disagree. A part being MOVED ghosts at the rotation it already has, not the
      rail's.

      New gate `bun tools/corepox/corepox-place-rotated.ts`, PASS. The Engine is the part that shows it,
      because two cells make up and right different shapes rather than the same square twice:

      ```
      rail UP     Engine anchors [1,0] [-1,0] [1,-1] [-1,-1] [1,-2] [-1,-2] [0,-3] [1,1] [-1,1]
      rail RIGHT  Engine anchors [-1,0] [-1,-1] [-1,-2] [0,-3] [-1,1] [0,2]
      press at [-1,0] with the rail RIGHT  ->  Engine@-1,0:90  cells "-1,0 -2,0"
      ```

      The last line is the whole claim: `:90`, and the pair runs sideways.
      `tools/screenshots/rot-up.png` and `rot-right.png` are the two states of the shelf and the
      ghost field.

      `corepox-bench-board` PASS, `corepox-move-place` PASS, `corepox-autopilot-optin` PASS,
      `corepox-board-shots` clean including the phone shelf, `corepox-qa-campaign` 11/12
      (FollowBoss only).

## Campaign (done 2026-08-19)
- [x] All 9 missions playable: 9/9 win with a reference solution, 0/9 win with no input.
      Gate is `tools/corepox/corepox-play-missions.ts` (exits non-zero otherwise). Was 5/9 and 1/9
- [x] Mission logic recovered from C# (`Assets/scripts/scenes/missions/*.cs`) — win/loss per
      controller, the 2s re-check that stops Cocoon's own detonation being an instant win,
      Aim counting Explosives not Brains, and the missions that have no loss branch at all
- [x] Ship prefabs carry their ShipLoader JSON verbatim, wiring included (8 ships,
      `tools/corepox/corepox-extract-prefabs.py`). They are the sharpest test of the port tables
- [x] **Binary `a`/`b` were swapped** — every MINUS and DIVIDE in the corpus computed backwards.
      DelayBomb's self-feeding fuse proves it; FollowCourse's TIMES Binary confirms independently
- [x] **LaserTurret2 inputs are both on its base**: angle (0,0), fire (1,0). Fixes the 4 wires
      Strafer and StraferThin dropped; corpus now 4621 resolved / 63 dropped (1.3%), 84% one piece
- [x] Connector overrides restored — 881/892 corpus ships carry saved connector state, and it is
      live state: 609 ships start with an unwired lazer already firing
- [x] Three inventions rolled back where they broke recovered levels: power for brainless hulls,
      recoil (`World.RECOIL`, off — it let ManualAim solve itself), impulse impact damage
      (the original is a flat 5 per contact per TICK, 250/s)
- [x] `Ship.overlaps()` — nothing had ever stopped two components sharing a cell. Build mode now
      tests the whole footprint, not the anchor
- [x] Reference solutions for SideShooter and TwinTurrets found by exhaustive search over the
      mission's own inventory (`tools/corepox/corepox-solve.ts`), not written by hand
- [ ] **Turret parallax**: `BEAM_R = 0.75` is CHOSEN, not measured — the collider is a scaled
      sprite in a binary prefab and reads either way. With a zero-width beam the radar->turret
      wire only lands inside +-5 degrees, which makes Aim unplayable. Check this first if the
      collider size is ever recovered
- [x] `tools/corepox/corepox-engine-test.ts` rebuilt on `corepox-missions.SHIPS` — nothing hand-drawn.
      The old SEEKER's Radar overlapped four of its own Binaries. All checks pass
- [ ] TwinTurrets' player ship is authored: the scene's loose components overlap three ways under
      the recovered footprints, and FollowCourse shows the extractor groups by prefab, not by ship
- [x] Composite definitions are NOT in Firebase (Tom's question). Four recovered from the C#, two
      scenes and the corpus (`tools/corepox/corepox-extract-composites.py`); all four load 0-dropped,
      1-island, no overlaps. LazerHardpoint reads bearing->angle, dist->fire — a fourth
      independent confirmation of the turret ports
- [x] Shipped campaign order recovered from `InitialCampaign.prefab`: 7 missions, and the model had
      ManualAim and ConnectionLite the wrong way round. SideShooter/TwinTurrets have objective text
      but no campaign slot; FollowBoss/FollowCourse/FollowCourseAdvanced have neither
- [x] The editor was unusable and the headless gate could not see it — it hands the engine a
      finished ship. Found by driving the DOM (`tools/corepox/corepox-qa-connect.mjs` solves ConnectionLite
      by clicking): connectors resolve per CELL now (so `b`, `dist` and `fire` are reachable at
      all), connect mode paints where they are, and the camera snaps rather than eases when the
      game is paused — easing moved the viewBox between the paint and the click, putting every
      editor click a tile out
- [x] Camera frames the action: every live body plus named fixed points, eased in play, snapped in
      the editor, 16-tile minimum while building and the mission span while running. Avoid's player
      used to leave the frame at y=-38 and Aim's rockets spawned 22 tiles outside it
- [x] **The campaign is playable by clicking**, not just by handing the engine a ship:
      `tools/corepox/corepox-qa-campaign.ts` executes each mission's own reference solution as real input
      (pick part, click cell, click connector to connector, type the value) and reads 9/9. It read
      4/9 the first time, against a headless gate that said 9/9
- [x] Build envelope constrains the ANCHOR, not the footprint — an Engine's nozzle hangs off the
      hull, and testing the whole footprint made both engine missions unbuildable
- [x] `specOf` dropped `overrides` — every edit rebuilds the ship, so typing the angle into
      ManualAim's Constant unlatched its turret's `fire_input` and disarmed the gun. Same for Avoid
- [x] The board fits on screen: `viewof game` is defined first, so it renders above the module's
      import rows and helper cells. Objectives, board, mode bar and mission select are all above
      the fold at 1280x900
- [x] `defend` objectives read as constraints, not goals — they were struck through from t=0,
      because the core is still there on frame one
- [x] **The simulation is stochastic and the determinism check could not see it.** Exhaust emission
      is a Poisson sample and exhaust does damage, so any match with thrust is random; the check
      fought two engineless ships and passed for free. `World.rng` is now swappable and
      `seedRng` (mulberry32) is exported from the engine so every tool draws the same stream from
      the same seed. The check now also asserts that the unseeded path is live

## Next
- [x] Starfield background (`starfield`, parallax-free, seeded per view)
- [x] Dashed target lines — each live Radar draws a sightline to what it is looking at. The
      endpoints are `c.lock`, set where the engine computes bearing and dist, so the line cannot
      disagree with the numbers printed on the component
- [x] The Gun Boat's turret did not aim (2026-08-21). `SHIPS.gunBoat`'s bearing wire addressed the
      Radar's bearing CELL `[1,1]` instead of its ANCHOR `[0,1]`, and `Ship.at` only matches the
      anchor, so it was dropped in silence — the dist wire landed, so the gun fired without ever
      turning. `tools/corepox/corepox-wire-anchors.ts` now gates all 74 MISSIONS wires. Costs real
      difficulty: FollowBoss's reference solution now wins at 48.1s of 60.
- [x] The sightline redrawn to the shipped asset (2026-08-21). Was invented — green #4dd47a,
      width 2, dash "10 12", opacity 0.3, starting at the sensor. `RadarFn.trace` resolves to a
      `radar_trace` SpriteRenderer, Tiled, m_Size (0.19, 10), on the `arrow` at local (0, 0.64),
      with `size.y = distance - 0.64`. Sprite is 57x60 at 300ppu, opaque rows 15..44 (50% duty),
      RGB (230,230,104). Now: two strokes at 0.198 and 0.297 tiles, dash period 0.3125 tiles,
      starting a tile out. `tools/screenshots/radar-9.png`.
- [ ] `corepox-designer` — place / rotate / wire
- [x] The shipyard browses the whole corpus (2026-08-21). "start from" listed only the 21 authored
      `SHIPS` — Tom: *"currently its just named ones and not the hex ones"*. It now uses the same
      roster the duel picks from, moved down into `corepox-shipyard` because `CORPUS` lives there:
      21 missions + 2187 buildable corpus designs, labelled `CD0A0D5B · 6p 1g 2e · 20849m`.
      `shipEditor` now runs every spec through `loadShipSpec`, which is what makes a corpus design
      loadable at all — without it only 3228 of 12044 wires resolve and 453 of 2187 designs throw
      (`tools/corepox/corepox-roster-probe.ts`). The roster's own part count was re-derived from the loader
      at the same time; the hand-rolled relic expansion it replaced was wrong on 464 of 2187.
- [x] Fix the stalemate — diagnosed as TTK (138s kill in a 60s match), not piloting.
      Raycast bug + HP collapse + impact damage + body splitting. Draws 76-98% -> 32-81%.
- [x] Design study: self-play, corpus mining, comparable-game research -> `plan/corepox-design.md`
- [x] Renderer shows bodies created mid-match by `splitDetached()` — the node set is reconciled
      against `world.ships` every frame, so a severed piece appears instead of vanishing
- [x] Diagnosed rammer (CoM asymmetry 2.8:1) and wall (strawman; real walls were best-piloted)
- [x] Power budget — guns now have an opportunity cost; gun-ladder spread 67pp -> 20pp
- [ ] Brownout priority: hop distance is not the player's choice. Expose it, or power criticals first
- [ ] Designer must show centre of mass + engine torque arms (42% of corpus heavy ships steer badly)
- [x] Port: all 892 real ships load and run (ports recovered, footprints, mass model)
- [x] Archetypes rebuilt on real footprints (tools/corepox/corepox-tourney-specs.ts). Wires now name
      COMPONENTS -- Ship.at() resolves by anchor cell, which moves with any layout change. All 7
      pass corepox-archetype-check.ts. Round-robin runs again
- [x] `sniper` fires again: 0 shots -> 92. Not a steering problem. It drew 25 against one core's
      20 and power spreads by HOP DISTANCE, so the part that went dark was `k2` at [1,-4] --
      the constant holding the range threshold. The guns stayed lit with nothing telling them to
      fire, through a 1500-tick match that closed from 18.8 to 0.6 tiles. One Lazer now, 17/20
- [ ] **Retune archetype steering** — 4 of 7 barely close; gains were set when engines sat at
      (+-1,-1) and they now sit at (+-2,-3), so the torque arms doubled. Now measured against the
      dump, not just self-play (`tools/corepox/corepox-archetype-vs-corpus.ts`, 40 ships x 4 bearings):
      roster 10.1% win / 21.6% loss / **68.3% draw**; braitenberg draws 96%, turtle 91%. One real
      9-part player ship (2259C56C…) takes 24 of 28 duels against the whole roster with the same
      Braitenberg wiring braitenberg already has — the difference is where its engines sit
- [ ] **Brownout order is geometric, and it can strand a trigger.** `powerUp` spreads breadth-first
      from the Brain, nearest-first within a hop, so a Constant placed far out goes dark while the
      guns it drives stay powered. Whether the original did this is unrecovered. Options: power by
      dataflow depth instead, or surface the budget in the editor. Tom's call
- [x] Composite expansion — dropped connections 5.1% -> 1.2%. Did NOT fix multi-island (prediction
      falsified). All 228 corpus instances are BrautenbourgsFirst
- [~] **WRONG, superseded 2026-08-20: "reach-2 IS the physical model (connector stalks meet in the
      gap cell)".** `Metrics.cs:361 opposing()` mates a joint with the neighbouring CELL, so there
      is no gap rule in the original at all. Reach-2 was a stand-in fitted to a corpus statistic,
      and stating it as the physical model is how a stand-in becomes the remembered design.
- [x] Engine 2x1 (nozzle behind), Lazer 3x1 (barrel forward) — earlier 1x1 call was a world-space
      vs local-space measurement bug. multi-island 22% -> 17%
- [x] Joints recovered off the SVG art (tools/corepox/corepox-joints-from-art.py). Engine came out as
      N[0,1] E[0] W[0] = exactly the "4 on top and top/left/right" Tom described from memory
- [x] **UN-RETIRED and DONE 2026-08-20: JOINTS is the connectivity rule.** The 2026-08-19 numbers
      here (1% for stalks-in-the-gap, 28% for adjacency, against reach-2's 84%) were measured
      through `corepox-joint-connectivity.ts`, which fits an art-frame-to-engine-frame alignment
      per type and reported `LaserTurret2: FAILED`. JOINTS has since been restated in engine frame
      and drawn in `corepox-components`, so no alignment is needed and the rule reads the table
      directly: 62% of player saves and 48/48 developer ships. See the live entry above. The
      retirement was correct on its evidence and wrong about the cause -- the frame was the
      problem, not the rule.
- [x] Brain joints = full 8 (Tom). Unblocked 485 ships for testing, up from 10
- [x] Radar joints CONFIRMED blind: Tom's "4 on the 2-length side + closest round the corner = 6"
      matches the art-derived table exactly. Engine confirmed the same way
- [x] LaserTurret2: base 2x1, 8 joints, pivot [0.5,-0.5] (Tom). Old 12-tile footprint was the
      turret's SWEPT AREA, not its footprint
- [x] Fixed production bug: Ship.detach() read c.dirName (never existed; dir is DEGREES), so every
      rotated component was reset to "up" on a ship split
- [x] Hyperdrive footprint: 2x4 head + 3x2 stem (Tom). Corpus is flat here (57 instances), so it
      rests on Tom alone. Joints still unrecovered
- [ ] **Multi-island is NOT an error metric** — some corpus ships are genuinely multiple ships
      (Tom). Reach-2 was partly selected by minimising it, which over-connects real multi-body
      designs. Pick the reach from the physical model instead; target figure unknown
- [x] Joint connectivity 1% -> 56%. The engine's tile frame is +y FORWARD (rotTile, Engine's aft
      nozzle, the renderer's flip all agree); the art SVG is +y down; the solver tried the
      no-flip fit first and every symmetric footprint matched it. Rotation sense was inverted too.
      Gap rule still 1%, so it is still not the missing physics
- [x] tools/corepox/corepox-draw.ts — footprints, joints, anchors and wired ports drawn from the engine's
      own tables. Built to let Tom check the choices; found the frame bug on the way
- [x] @tomlarkworthy/corepox-components — component browser IN the notebook, editable. Draws
      from the engine's own TYPES/JOINTS/PORTS, converts joints to ENGINE frame once on load,
      click to toggle a joint / add-remove a cell / move a connector, and emits the JS to paste
      back. In bootconf mains. Boots clean, 0 console errors
- [x] JOINTS landed in ENGINE frame; ARTCELLS/ALIGN/toEngineFrame gone from the runtime path
      (corepox-components and tools/corepox/corepox-draw.ts read the table straight through). Verified by
      round-trip: `bun tools/corepox/corepox-art-frame.ts` -> "all 10 types round-trip to the recovered art
      table". Fixed a third symptom nobody had attributed: LaserTurret2's entry was already engine
      frame, so the art fit returned null and the component page showed the turret with 0 joints
- [ ] Hyperdrive joints — the only type with no table, 52/892 ships (6%) contain one
- [x] Tom's corrections off the drawing: Lazer 6->4 joints, Hyperdrive negated in y (hammerhead
      leads), Binary side-slot mirror. The mirror was a TOOL bug -- Binary is the one type whose
      alignment does not negate y, so it is drawn mirrored and the slot order on vertical sides
      had to swap with the N/S names. Costs 9pp of one-piece ships; recorded, not undone
- [ ] Binary art grid vs footprint disagree on which end the T stem points. Both alternatives
      measured and both are worse (52%, 31% vs 56%), so it is unresolved, not settled
- [ ] TILE is 56 in corepox-assets but the art is exported at 56/59/64/135.5 per symbol — the
      renderer needs the per-symbol unit or sprites are misscaled
- [ ] Reach-2 connectivity is empirical (78% vs 57% for reach-1) and physically unjustified —
      the real `joints: CoordDir8[]` arrays died with the prefabs
- [ ] Hyperdrive footprint unresolved (no same-type pairs in corpus). Orb = 2x2 (Tom)
- [ ] Hinge joints (original already has `joints: CoordDir8[]`)
- [ ] Trig tables for cross-engine determinism, before anything hashes a match outcome
- [ ] Trim the quick_start payload out of the notebook (3.7 MB)

## Later
- [ ] Composite mechanic — corpus says 24.6% adoption with only 7 examples; make it the atproto object
- [ ] Campaign from the 12 recovered missions
- [ ] atproto: `com.corepox.ship`, ladder as re-simulating index
- [ ] Seed ladder with the 492 recovered player ships

## Direction: piloted roguelike — ideas, not decisions (raised 2026-08-19)

Raised in conversation after the comparable-game study (`plan/corepox-design.md` §comparables,
Cosmoteer deep dive). **Nothing here is measured and nothing is decided.** Each item names what
would settle it. The one already-settled thing is what these replace: async ladder-as-content is
out, because the study found no successful game on that loop.

**Caveat added 2026-08-20 (Tom): power/brownout is not a real mechanic.** `Ship.SUPPLY` and
`powerUp()` exist in the rebuilt engine but were INVENTED during the rebuild, not recovered from
the original — the same category as the three inventions already rolled back (power for brainless
hulls, recoil, impulse impact damage). Nothing below should rest on them until that is decided.
Where an idea was justified by brownout, the justification is struck.

One of these leans on structure that already exists:

- an encounter spawner already exists — `AimMission`'s `CircleSpawn` on a ring around the player,
  ported at `corepox-game.js:115-124` with arc, count and period.

### Control
- [ ] **Piloting as intent, not keys.** Player presses turn / go-to-waypoint; a solver actuates
      whatever surfaces the ship has (engines, turrets) to attempt it. Keeps the build load-bearing
      — a badly placed engine pilots badly — without asking the player to author a control loop.
      Unknown: whether the solver can be written so its failures read as *the ship's* fault rather
      than the solver's. The CoM/torque-arm finding (42% of corpus heavy ships steer badly) is the
      test case.
- [x] **The solver works, and its failures are the ship's.** Measured 2026-08-20, `tools/corepox/corepox-autopilot.ts`.
      `Ship.force` is linear in throttle, so throttles -> (ax, ay, alpha) is a constant 3xn matrix and
      allocation is a box-constrained least squares over f in [0,1]^n (median n = 3 engines, max 13;
      `tools/corepox/corepox-actuation.ts`). Flying 200 corpus ships to a waypoint 25 tiles off, 40s cap,
      arrival < 3 tiles, engine wires cut so the pilot owns the nozzles:

      ```
                              arrived   median   ships that can only yaw one way
        power budget ON        45.0%     12.6s    17.8% arrived  (n=73)
        power budget OFF       70.5%     12.6s     3.1% arrived  (n=32)
      ```

      The split is the point: **83.3% of ships that can torque both ways arrive, against 3.1% of those
      that cannot.** The solver does not distinguish them — it is handed the same matrix and returns
      the best throttle set either way — so the failure is the build's, which is what
      `:251` said had to be true and could not be assumed.
      Two findings fell out of getting there, both recorded as comments at the site:
      the sign of `geom.unit` (+Y down, clockwise from up) put every ship's thrust 180 degrees out
      while heading error read near zero; and an unpowered engine still accepts an input it will
      never act on, so leaving brownout-out engines in the matrix made the allocator commit thrust
      to dead nozzles and sit still.
- [ ] **Brownout costs 25pp of pilotability** (45.0% -> 70.5%, same run as above) and turns 41 of 200
      ships into one-way-yaw hulls that cannot be flown at all. Not an argument to remove it — it is
      an argument that the invented-mechanic decision at the top of this section is now load-bearing
      for the piloted mode, not just for combat balance.
- [x] **Manual control is in the game view.** 2026-08-20. `pilot`/`pilotActuators`/`pilotAllocate`/
      `flightModel` are cells of `@tomlarkworthy/corepox-engine`; `stepSession` calls `pilot` when a
      caller has set `S.cmd`, and `viewof game` sets it from the pointer while `S.state === "playing"`
      — tap names a waypoint, drag names a waypoint plus the heading to arrive on, F holds fire. A tap
      that lands on your own hull is left to the editor. Verified in the browser on mission 8
      (`tools/scratch/play-manual.mjs`): waypoint ring drawn, player transform
      `translate(0.0 0.0) rotate(0.00)` -> `translate(-16.3 -93.9) rotate(-39.73)` in 5s, no console errors.
      `tools/corepox/corepox-mission-pilot.ts` drives all twelve missions through the same `stepSession` path:
      the three hulls with free engines fly (ConnectionLite/Connection 12.0 tiles, FollowCourse 17.3,
      FollowCourseAdvanced 16.1); the seven with none do not move, which is correct — there is nothing
      to command. No mission outcome changed.
      The pilot only ever commands engines that are **on the Brain's own island, powered, and unwired**
      (Tom's rule, 2026-08-20: "it should not be able to control disconnected components, only its own
      island"). Islands are read from `Ship.islands()`, so wiring an engine is what hands it to a program.
- [x] **A selection menu, because the shipped board has no modes** (Tom, 2026-08-21 — "on DUEL
      REFIT I am unable to access the component menu to make connections", the second report of the
      same thing). The zoom fix below made the ports visible; it did not make them findable. The
      interaction was still `shipEditor`'s: pick a MODE from a toolbar, then click. What Tom is
      reaching for is the one corepox-game already documents at corepox-game.js:217 — "The shipped
      board has no modes. It has a SELECTION, and the selection's menu says what can be done to it."

      `shipEditor` gained a `select` mode carrying that: tap a part, its menu appears in the tray
      as `Constant at 0,1 · rotate · wire → · <param> · remove`. `wire →` primes `wireFrom` from
      that component's output and switches to connect, so wiring is one click to start and one to
      land instead of finding an unlabelled dot first; when the wire lands it drops back to the
      menu, because the component is still what the player is working on. The rotate and erase
      spec edits are now written once and shared by the menu and the mode, so they cannot drift.

      Added as a mode, not as a replacement — default stays `build`, so the shipyard and the lab do
      not move. The refit bench opens in `select`.

      `tools/corepox/corepox-bench-menu.ts` (deleted 2026-08-21) drives it without ever clicking a mode
      button, which is the point of the test:

      ```
      the bench opens on the selection, not a mode        mode=select
      tapping a part selects it                           {"px":0,"py":1}
      its menu names it                                   Constant at 0,1
      menu offers                                         rotate | wire → | remove
      the wire is already primed                          wiring from 0,1 (out) — click an input
      drops back to the menu when the wire lands          mode=select
      rotate from the menu                                Engine@0,-1:up -> Engine@0,-1:right
      remove from the menu                                3 -> 2 parts
      ```

      `tools/corepox/corepox-bench-drive.ts` still passes, so the mode bar is intact.

      Superseded 2026-08-21: the mode bar and both gates are gone — see the bench-gate entry in
      §Now. This entry is kept because the reasoning behind selection-over-modes is what turn 9
      then generalised to the whole board.

- [x] **The refit bench framed the origin, not the hull** (Tom, 2026-08-21 — "I can't see to add
      connection or access the component menu at all"). Nothing was broken: modes switched, the
      wire logic ran, the parameter panel opened. The board was zoomed so far out that a 3-part
      hull rendered ~130px tall on a 414px board and the connect affordances — circles at
      `TILE * 0.22` — were dots (`tools/screenshots/bench-connect.png`, before and after).

      Cause: `battlefield`'s `frame()` collects ONE point per ship, its origin cell, so with
      nothing else to see the whole board span came from `api.pad`, which defaults to 6 tiles a
      side. The comment at corepox-render.js:520 already said this — "the knob that actually sets
      the zoom on a small ship … minSpan below that does nothing" — and named the campaign editor
      as the thing that drops it. `shipEditor` never did.

      Two changes, the second only because of the first. `shipEditor` now feeds every occupied
      tile through `view.focus`, which `frame()` already honours, so the margin is a margin again;
      and it takes a `pad` option, left at 6 so no existing view moves, which the refit bench sets
      to 2.

      Driven in a browser through the map, `tools/corepox/corepox-bench-drive.ts` (deleted 2026-08-21,
      replaced by `corepox-bench-board.ts`) — every click goes through the editor's own `qa` tile
      map, never a re-derived one:

      ```
      hull Brain@0,0:up Constant@0,1:up Engine@0,-1:up   wires 0,1out->0,-1in
        rotate    Engine@0,-1:up -> Engine@0,-1:right
        connect   output -> input, wire committed
        build     Lazer from the hold lands, 3 -> 4 parts, hold Lazer 2 -> 1
        modify    clicking the Constant opens "Constant at 0,1" with 1 input
      ```

- [x] **`@tomlarkworthy/corepox-duel-encounter`: the map now fights** (Tom, 2026-08-21 — "wire in
      corepox-dual to the map … see and change the build of their ship before battle … a consistent
      inventory (and resources) throughout the journey"). A new module rather than a bigger duel
      module, at Tom's suggestion, because everything in it is campaign policy and none of it is
      match rules.

      One node runs **refit → battle → spoils** in a single element, because the run's state lives in
      that element and a caller that had to re-mount between phases would lose it. `runEncounter` is
      the same three phases headless.

      The bench does not grow a second build UI: it wraps `shipEditor` from corepox-shipyard and
      reconciles what came out of it against the hold. The editor knows about a palette and not
      about counts, and a `stock` hook inside it would put campaign rules into a module three
      notebooks use for something else, so an overdraft is caught outside and the last affordable
      design is reloaded. `parts` is the hold (spares) and `ship` is the hull; they never
      double-count, which is what makes "you cannot afford that Engine" decidable:

      ```
      hull {"Brain":1,"Engine":1,"Constant":1}  hold {"Engine":3,"Lazer":2,"Armour":4}
        3 spare Engines fit                              ok
        a 4th is refused                                 short {"Engine":1}
        fitting them empties the hold of Engines         {"Lazer":2,"Armour":4}
        removing them returns them                       {"Lazer":2,"Armour":4,"Engine":3}
      ```

      Losses persist: after a win the hull becomes `specOfShip(survivors)`, so a part shot off is
      not in the hold either. That is what a REFIT node is for.

      **Manual piloting.** corepox-duel declared `control: "human"` and gave a view no way to drive
      it. `humanControl(host, D, side)` is that half — WASD, space, and a click for a waypoint,
      exclusive (a key clears the waypoint; a ship obeying both reads as a ship ignoring you). Keys
      are taken on the window with a focused-input guard, so the player does not have to click the
      battle first. Two additive seams made it possible: `battlefield` now returns `tileAt(ev)` (the
      screen→tile map it already owned; corepox-game re-derives the same five lines and should
      delegate), and `duelView` hands its battlefield view up as `root.view`.

      Measured in the browser through the map, `tools/scratch/encounter-shot.mjs`:

      ```
      at n0-0 scrap 214 hull 100 -> n1-0:unknown, n1-1:duel, n1-2:shop
      refit  HOLD scrap 214 · Armour 4 · Constant 2 · Engine 2 · Lazer 2 · Radar 1   LAUNCH
      battle elimination vs 05EE7CCD (7 parts), control human
      w held 1.2s -> 5.14 tiles/s, no console errors
      ```

      **UNKNOWN resolves on arrival**, not at generation — the map's own text promises "could be any
      of the above", and resolving it in `genRun` would leak the answer through the icon. Verified
      stable across two calls per node.

      **The map's posted reward is the reward paid.** `ENCOUNTER_RULES.scrap` and `NODE_KINDS.r1`
      are two files apart, so `tools/corepox/corepox-encounter-check.ts` parses the panel string and asserts
      the number: duel 40, escort 65, infiltrate 90, race 50, debris 35, rescue 45. Mining posts no
      number (updated 2026-08-21, below) and the check asserts that it does not.

      Limits, stated rather than stubbed: SHOP and REFIT resolve as a stop with no transaction, and
      RACE / DEBRIS / RESCUE have no course, field or beacon — `ENCOUNTER_RULES`
      marks them `battle: false` instead of running a duel and calling it a race. (MINING was on
      that list until 2026-08-21; it now runs.) A node that posts
      no reward now pays none (a SHOP was handing out a free part per visit).

      Foes come from the corpus by SIZE, not rating: difficulty is how much ship is pointed at you,
      and the corpus ratings are another game's matchmaking. Armed designs only — an unarmed hull
      cannot end an elimination match. Deterministic in the run seed and the node id.

      ```
      parts by column, seed 41: [[0,8],[1,7],[2,12],[2,15],[4,13],[4,13],[6,29]]
      ```

      Not done: the shop, the non-duel node types, and a way to spend scrap. Scrap accumulates and
      buys nothing yet.
- [x] **`@tomlarkworthy/corepox-mining`: the seam** (Tom, 2026-08-21 — "let's do the mining
      encounter next. Should be timed, with asteroids that split, and ore as parts inside it. free
      parameters should be density and and volume of [rocks] and ore"). A MINING node on the map now
      opens a field instead of resolving as a stop.

      **The generator described here was replaced the same day** — see the mineral-types entry
      below. What survived is the encounter shell (the node, the clock, the spoils path, the view)
      and the two findings marked below as such. What did not is the rock itself.

      **A rock was a ship made of ship parts.** `rockSpec` random-walked a connected blob of
      `Armour` on team `rock` and replaced some of its cells with real components. Nothing new was
      added to the engine: a rock splits because `World.splitDetached()` already turns a hull cut in
      two into two hulls, and ore came loose the same way. That was also what made ore *have to be
      dug out* rather than picked up — a piece was collectable only when its body was down to at
      most 3 live cells with no `Armour` left (`loosePiece`), so the plates around it were the cost.
      Tom's verdict on it: "I could not find any ore in the astroids. Its weird having lazers in
      there."

      Ore therefore cannot go anywhere. Two bugs, both from getting "buried" wrong:

      ```
      four-neighbour interior  ore grew the rock to find room; rockVolume 4 and 8 BOTH gave 107 parts
      >=2 neighbours          rockVolume 4 -> 35 parts, 8 -> 72, 16 -> 141   (deepest cell first)
      Armour in the ore list   "loose" is defined as no Armour left, so an Armour ore was uncollectable
      ```

      **Four free parameters**, and `rockHp` is the one that was not asked for. A `LaserTurret2`
      fires once a second for 5 (`UNITS.BEAM_CYCLE`, `BEAM_DMG`), so a 100 hp plate is 20 seconds of
      one gun: every armed mission ship collected nothing in 90 s (`tools/scratch/mine-ships.ts`).
      Rock is softer than armour plate or a seam is not workable in the time on the clock.

      **The bug that every other check passed through.** `minerCmd` handed `pilot` a POINT where
      `pilot` wants an ANGLE (`cmd.face ?? ship.a`), so `geom.norm([x,y] - ship.a)` was NaN, the
      allocator asked for no torque, and the miner drifted broadside firing forward:

      ```
      before   180 shots, 4 hits, 20 damage in 60s        rock hp 1265 -> 1265   scrap 0
      after    same seed, same hull, face = bearing       rock hp 1265 ->  690   scrap 70
               ore {"Constant":4,"Lazer":1,"Engine":1}
      ```

      Everything above it passed while the field paid nothing, so `tools/corepox/corepox-mining-check.ts`
      now ends with the gate that would have failed: a hull that can cut brings scrap back, and —
      the control — the same hull with nothing steering it brings none.

      **`MINER`**, a starter rig, exists because the failure was legible and worth keeping. A
      `LaserTurret2` clamps to ±90 of its mounting, so a hull with no free engine can only mine what
      is already in front of it. `laserpost` sat for 60 s with its turret commanded to −138° and
      pinned at the stop (`tools/scratch/mine-trace.ts`); of the mission ships only `spike`, which
      rams, mined at all. Two unwired engines are what let the pilot turn. (It has four now, and the
      two that were added did not work for two days — see below.)

      Rocks are rejection-sampled apart. Two dropped on the same spot are in contact and `collide`
      charges them 5 a tick for it, so a field that looked untouched had already shed a body before
      the clock started — 9 rocks, 10 bodies at t=0.

      **Mining pays the haul, not a posted number.** `applySpoils` takes an optional haul that
      replaces the rolled spoils; without it the node paid the same 120 whether the seam was worked
      or drifted past. `NODE_KINDS.mining.r1` is now "scrap = what you cut", and
      `corepox-encounter-check.ts` asserts *both* directions: a `mine: true` node must post no
      number, every other kind must post one that matches. `runEncounter` grew the same branch, so
      the node played headless pays what the node played on screen pays — a check written against
      the old stop-resolving path would have been vacuous.

      Verified in the browser through the map (seed 1, galaxy 2): JUMP into MINING → refit bench →
      60 s field in the layer → spoils → "back to the map ▶" with the marker on 1/7 jumps and the
      node struck through.

      **A preflight hole this opened, now closed.** Adding a `miningView` parameter to
      `encounterView` without adding its input shifted every later argument by one slot: `htl`
      received `encCss`, a string, and the cell died with "htl.html is not a function" — with **0
      preflight findings**. `unused-dep` and `undeclared-ref` both stay silent on a pure shift,
      because each displaced dep still lands on a parameter the body uses and the inserted name is
      still in the parameter list. New `dep-mismatch` check: a parameter that holds *another of this
      cell's own input names* is always a shift. A free rename is not (`(G, _) => G.input(_)` names
      `Generators` G in 204 cells here), so only the permutation case fires. 9 findings on the
      reintroduced bug, **0 across all 233 notebooks** in both content repos.

      Still true after the redesign: the POINT-for-ANGLE bug and the gate written against it, the
      rejection sampling, the haul-replaces-spoils path, and the `dep-mismatch` preflight check.
      Superseded: everything about how a rock is generated, and `MINING_ORE`, which used to
      name ship-part types and now names the two mineral ones.
- [x] **The belt is made of minerals, not of ship parts** (Tom, 2026-08-21 — "I could not find any
      ore in the astroids. Its weird having lazers in there... I think rocks can be 3x1 and 2x2
      components. Ore might be 1x1 or 1x2. They need their own component type though, we should not
      be litering normal components in the astroid belt. I think we should be aiming for much larger
      chunks (50 components) so it taks quite a while to get to the ore."). This replaces the model
      in the entry above: no `Armour` walk, no real components buried in the rock.

      Four new `TYPES`, all `mineral: true`, which is also what keeps them out of the shipyard and
      lab palettes (`Object.keys(TYPES).filter(t => t !== "Composite" && !TYPES[t].mineral)`):

      ```
      RockSpar  3x1  hp from cfg   RockSlab  2x2  hp from cfg
      Ore       1x1  hp 1e9  ore 30      OreVein   1x2  hp 1e9  ore 75
      ```

      **Ore was unshootable for six hours, and that was wrong.** `hp: 1e9` — a number no weapon
      reaches — made mining a distinct verb: cut the rock *around* a seam until the piece floats
      free, then fly into it. It was introduced to kill a real problem (the miner kept destroying
      its own prize, `seam=Ore hp25 -> 5`, and the four fire-discipline rules written to stop that
      deadlocked against each other in three different ways). It worked, and it deleted the game.
      Tom, the same day: "We want people to shoot multiple ores to get money. Thats the fun,
      designing a ship that optimizes swarming and mining a lot in parrallel... the game is
      exploration and mass farming." An encounter you excavate is one seam at a time, and one seam
      at a time is not a farm.

      **Ore now breaks at twice rock's toughness per tile**, `Ore` 40 and `OreVein` 80 against
      rock's 20, overridden per component from the field's own `rockHp` so the ratio is what the
      engine fixes rather than the number. Shooting a seam is the harvest. New cell `cashDead`
      snapshots the ore alive *before* `world.step()` and pays for anything at `hp <= 0` after it —
      the test is `hp <= 0` and not "left the ship", because `splitDetached` hands a component to
      another hull without killing it and being handed to a new hull is not being mined. Ramming
      pays through the same path: `collide` breaks a seam exactly as a beam does. Scooping still
      works, so a piece cut free can be flown into for the same value.

      The four fire-discipline rules stayed deleted, for the opposite reason to the one that
      deleted them. They only ever existed to serve a third model — ore breakable AND breaking it
      a loss — which is not this one and was not the last one either.

      Pooled gate, 5 field layouts x 4 rng pins, before and after:

      ```
      indestructible ore   15/20 runs paid   40 pieces   1290 scrap
      destructible ore     20/20 runs paid   93 pieces   3060 scrap
      ```

      **A type with no `JOINTS` entry bonds to nothing.** `Ship.islands()` bonds two components only
      where their joint points coincide, and `jointsOf` returns `[]` for a type the table does not
      name. A 53-piece chunk therefore read as **53 islands** and would have shattered at t=0. The
      four mineral types get a full-perimeter entry, both slots on all four sides.

      **Chunks are packed, not scattered.** Placing each piece against a random free cell grew a
      comb: 170 tiles in a 20x19 box, 45% filled. `grow` now tries eight candidates against the
      chosen cell and takes the one with the most already-occupied neighbours (`hug`), and aligns
      *one of the piece's own cells* on the free cell rather than its anchor — anchoring only ever
      grows in the anchor's direction. 64% fill.

      **Two phases, because a seam on the rim is not worth digging for.** Phase 1 SEAL fills every
      free cell touching an ore; phase 2 grows the bulk. The seal has to be exhaustive over
      (shape x 4 rotations x each of the piece's cells) rather than eight random tries — eight tries
      often cannot cover one particular cell with a 3- or 4-tile piece, and 2 of 3 seams were still
      showing. "Buried" is checked by flood fill from outside the bounding box, not by counting
      neighbours: the four-neighbour test failed 2 of 3 seams on chunks that were in fact sealed,
      because a 1-tile pocket has no rock in it and no way into it either.

      At the shipped defaults, one chunk:

      ```
      53 pieces, 161 tiles: {"Ore":3,"RockSpar":42,"RockSlab":8}   1 island
      0 of 3 seams reachable from outside without cutting rock, depths 4, 5, 2
      ```

      **The bug every measurement in this entry was nearly taken through.** `MINER` grew two lateral
      engines because a hull whose every engine thrusts along its nose cannot orbit a chunk while
      its guns stay on the seam. They were written at px ±2 with nothing at ±1, bonded to nothing,
      and `splitDetached` threw them away on the first tick:

      ```
      islands 3, sizes [7,1,1]     as written, px +-2
      islands 1, sizes [9]         at px +-1
      ```

      So every run for two days flew the single-axis rocket the comment said it must not be, and two
      of five seeds never left the spawn point — 1.0 and 0.3 tiles in ninety seconds, throttles at 0
      from t=15 with a target 13 tiles away. Found only because a second session could not reproduce
      the "`pilot` parks ~3 tiles short of a waypoint" claim I had sent them and swept `pilot`
      against a fixture that arrives and one that does not (see the flight-model entry above, and
      `tools/corepox/corepox-arrival.ts`). That claim is **retracted**: it was one hull, and the hull was
      broken. `corepox-mining-check.ts` now asserts `islands [9]`, 4 engines and 2 thrust axes
      *before* it flies anything — a stalled miner and a miner that cannot strafe write the same log
      line, so no outcome-shaped probe could have seen it.

      **Every tuned number was re-taken afterwards**, because the first sweep tuned the crippled
      hull. 18 cells x 8 seeds x 90 s, `tools/scratch/mine-sweep2.ts`:

      ```
      hp spread dens | rocks paid  pieces scrap wrecked
       3      3 0.25 |   2.0 5/8       7   255       0
       3      3 0.55 |   5.0 3/8       7   255       0
       3      5 0.25 |   2.0 3/8       8   330       0
       3      5 0.55 |   5.0 7/8      17   645       0
       3      7 0.25 |   2.0 5/8      11   465       0
       3      7 0.55 |   5.0 5/8      10   435       0
       5      3 0.25 |   2.0 2/8       2    60       0
       5      3 0.55 |   5.0 3/8       5   195       0
       5      5 0.25 |   2.0 3/8       4   120       0
       5      5 0.55 |   5.0 3/8       4   165       0
       5      7 0.25 |   2.0 4/8       7   255       0
       5      7 0.55 |   5.0 6/8       9   450       0
       8      3 0.25 |   2.0 1/8       2    60       0
       8      3 0.55 |   5.0 0/8       0     0       0
       8      5 0.25 |   2.0 0/8       0     0       0
       8      5 0.55 |   5.0 0/8       0     0       0
       8      7 0.25 |   2.0 1/8       2    60       0
       8      7 0.55 |   5.0 2/8       3   135       0
      ```

      A second sweep held rockHp and oreSpread and moved the clock and the density
      (`tools/scratch/mine-sweep3.ts`, 6 seeds):

      ```
      --- duration 90
       3      5  0.4 |   4.0 4/6      12   450       0
       3      5 0.55 |   5.0 4/6       6   180       0
       3      5  0.8 |   7.0 4/6      10   345       0
      --- duration 120
       3      5  0.4 |   4.0 2/6       9   270       0
       3      5 0.55 |   5.0 6/6      16   570       1
       3      5  0.8 |   7.0 4/6      13   480       0
      --- duration 150
       3      5  0.4 |   4.0 4/6       9   315       0
       3      5 0.55 |   5.0 6/6      16   570       0
       3      5  0.8 |   7.0 5/6      18   675       0
      ```

      120 and 150 return the same 16 pieces and 570 scrap from the same seeds, which says nothing
      is collected after t=120 and a longer clock buys nothing.

      `rockHp` dominates and the shipped value was on the wrong side of it: at 8 the field is
      unmineable (1/8 across all six cells), and 5 — what the crippled-hull sweep chose — pays about
      half what 3 does. Because the best cell of an 18-cell grid on 8 seeds is a lucky draw as often
      as it is a finding, the candidates were re-run on 20 seeds none of the sweeps had seen
      (`tools/scratch/mine-confirm.ts`):

@@CONFIRM@@

      **The instrument was not an instrument, and this is the part worth carrying forward.**
      Every tuned number above was taken on a gate that did not repeat. `World.rng` is
      `Math.random` (`corepox-engine.js:1025`) and nothing in the game sets it; `runMining` spends
      its `seed` on the field layout and not on the simulation, and a thrusting hull emits exhaust
      as a Poisson draw from `World.rng` carrying `EXHAUST_DMG` onto the rock it is cutting. Five
      consecutive runs on identical input, found by lopecode-dev-66 after I reported a regression
      against their engine push:

      ```
      5/5 seeds   18 pieces   630 scrap
      5/5         18          585
      2/5          6          180      <- below the gate's own 3/5 bar
      4/5         13          390
      5/5         10          300
      ```

      Pinning it made the gate repeat and not pass: swept over the pin alone on unchanged code, 8
      pins give 3–5 of 5 fields paying and one lands below the haul bar, so which integer was typed
      decided whether the gate was green. It now sweeps 5 layouts x 4 rng pins — including the pin
      that used to fail — and asserts on the pooled result, with `--fast` for the single pin and an
      assertion label that says out loud when it is running cheap.

      A further correction: the two bars are **one metric**, not two. Across the eight-pin sweep
      they rank identically (`paid 5/5 5/5 4/5 4/5 4/5 4/5 3/5 3/5`, `pcs 18 18 12 9 9 9 9 4`) —
      the same draw read from opposite ends. They were briefly cited as two independent 1.5x
      margins, which was wrong.

      Three findings in one day, all the same shape: **the measurement was not measuring what it
      looked like it measured.** A fixture that could not fly, an instrument that did not repeat,
      and two metrics that were one. A held-out sample defends against overfitting a sample; it
      does nothing about either of the other two. Checking that identical input gives identical
      output belongs before the first sweep, not after the third wrong answer.

      **What is still not done.** The field has no quota and no hazard, `MINING_ORE` prices are
      invented, and `MINER` is not offered anywhere — the starting `wiredCore` cannot be steered
      (its engine is driven by its own wire) and so mines nothing until the player refits, which is
      the intended loop but is taught by nothing. The latched-orbit miner AI is kept as it stands:
      it works, and it was written to route around a stall that turns out to have been the hull's,
      so whether a free-to-turn miner still needs it is untested.

      Nor are the parameters re-derived for the destructible model. `rockHp 3` makes a seam 6 hp,
      two beam hits, and the field may be far too soft — the pooled gate now reads 20/20 and 93
      pieces against bars of 10 and 20, so it no longer discriminates and would pass through a
      large regression. The right number is a rate, pieces per second **per gun**, because
      `paid`-per-run cannot tell a swarm build from a big one and that distinction is what the
      design is about. Deliberately waiting on Tom playing it before measuring: twice today a
      number was shipped off an instrument that had not been checked, and his read is evidence the
      grid is not.
- [x] **Relic registry: a design may NAME a prefab instead of carrying it** (Tom, 2026-08-20 —
      "so we need a relic registry as well for resolving those"). `loadShipSpec` already spliced a
      `Composite`, which carries its whole sub-ship inline in `param`. 436 of the 2191 corpus designs
      instead name the prefab as a component type, and `new Ship` threw on them:

      ```
      LazerHardpoint      417 designs      BrautenbourgsFirst  225 designs
      DevouringLove         4 designs      (tools/scratch/unimpl.ts, 2026-08-20; the sets overlap)
      ```

      New engine cell `RELICS`, and the splice resolves a sub-ship from either source. It runs to a
      fixpoint with a depth cap of 4 rather than once, because a relic may hold a Composite — none of
      the four shipped ones does, and the cap is also what stops a relic that names itself.

      ```
      tools/corepox/corepox-corpus-load.ts     before          after
        constructed                    1755 / 2191     2187 / 2191  (99.8%)
        failures                       LazerHardpoint, BrautenbourgsFirst, DevouringLove
                                                       4x DevouringLove only
      ```

      The four definitions are lifted verbatim from the corpus pack's own `relics` field —
      BrautenbourgsFirst, LazerHardpoint, Minidrone, WeaponStation — not re-recovered. It is a copy
      because the pack is a shipyard FileAttachment and the shipyard imports the engine, so
      `tools/corepox/corepox-relic-parity.ts` compares the two component by component and wire by wire and
      exits non-zero on drift. It also asserts the converse: DevouringLove is still the only type any
      design names that has neither an implementation nor a definition. Minidrone and WeaponStation
      are shipped but named by no corpus design.

      Spliced designs fight, they do not merely construct (`tools/scratch/relic-fight.ts`):

      ```
      7AF4D35F  8c raw -> 17c  4w loaded   beats gunBoat at the 30s limit
      3947FF75 26c raw -> 39c 13w loaded   beats gunBoat at 19.6s
      ```

      Consumers that filtered on `TYPES` alone had to learn about relics too, or they would keep
      hiding 432 buildable designs: `corpusIndex.blocked` in the shipyard, `duelRoster` in the duel
      module, and the lab's "cannot be built" message, which said 436 and now says 4.
- [x] **`loadShipSpec` discarded a wire's declared port name** — reported by Tom 2026-08-20 as
      "gunBoat does not shoot". It re-derived every port from the cell the wire ends on, which is
      wrong whenever two ports of one component are addressed through the same cell. gunBoat's two
      wires both end on `[1, 4]`, the turret's `angle` cell (`fire` is `[2, 4]`), so `dist -> fire`
      was rewritten to `angle` and the trigger was never written:

      ```
      gunBoat, 6s against a stationary target 14 tiles away (tools/scratch/gunboat.ts)
        before   raw 52 beam-ticks   loaded 0    gun.in = {"angle":10.84}
        after    raw 52 beam-ticks   loaded 52   gun.in = {"angle":null,"fire":null}
      ```

      Fix: a declared `fromPort`/`toPort` is kept when the component at that cell actually has that
      port, and cell re-derivation is the fallback. The fallback is what the recovered corpus needs —
      its 3781 wires carry no port names at all. Blast radius measured over all 913 specs (2191
      corpus designs plus the mission ships) by `tools/corepox/corepox-port-fidelity.ts`: 9 wires declare a
      port, 0 are still rewritten, and `manualAim` / `laserpost` / `shooter` beam-ticks are unchanged
      (112 / 108 / 106, identical raw and loaded). Drops are untouched — `find()` decides those and
      it was not changed — so the `newSession` entry below still stands.
- [ ] **`newSession` bypasses `loadShipSpec`** — found 2026-08-20 while checking the missions, and it
      predates the pilot. Every other path loads a spec through `loadShipSpec`; `corepox-game.js:46`
      passes the raw mission spec to `new Ship()`. The two disagree:

      ```
        Avoid          raw conns 3  loaded 1  (2 dropped)   free engines raw 0, loaded 1
        FollowCourse   raw conns 4  loaded 0  (4 dropped)   free engines raw 2, loaded 2
      ```

      So mission player ships run with connections the loader rejects, and — because the pilot reads
      "is this engine wired?" off `ship.conns` — Avoid's engine looks like a program's and the pilot
      will not touch it. Unresolved on purpose: it is not obvious whether the loader is right to drop
      them or the missions are right to keep them, and mission fidelity is recovered work. Whoever
      decides should also check `Composite`, which `loadShipSpec` expands and `newSession` would not.
- [x] **Turrets are not auto-controlled** (Tom, 2026-08-20). The line: a fixed `Lazer` points where
      the hull points, so its trigger carries no aiming decision and the pilot may pull it; a
      `LaserTurret2` has an aim, and the aim is what a wire is for. So `pilot` writes `in` on unwired
      `Lazer`/`Explosive` and nothing at all on a turret — verified by snapshotting `c.in` on the
      turret missions and calling `pilot` with the world stopped, which is the only way to tell its
      writes from `propagate`'s: **pilot-only delta NONE** on both ManualAim and Aim.
      (ManualAim's turret does gain `angle: 0` during a run; that is its own Constant, not the pilot.)
      This is also the answer to the item below — radar-aimed point defence while you fly the hull is
      something hands cannot do at the same time, so it is a wire worth building.
- [x] **WASD drives directly** (Tom asked, 2026-08-20). Same allocator, different demand: instead of
      deriving a wrench from a waypoint the keys name one outright, as a fraction of the authority the
      build has in that direction. So the keys a hull cannot honour do nothing, measured
      (`tools/scratch/drive-check.ts`, 3s per key from rest):

      ```
        FollowCourse    W  ->  2.95 tiles/s      S  ->  0.00      A/D  ->  -+8 deg/s   [yaw 35/36]
        ConnectionLite  W  ->  4.94 tiles/s      S  ->  0.00      A/D  ->   0 deg/s    [yaw  0/0]
      ```

      S does nothing on either because neither can thrust aft; A/D do nothing on ConnectionLite because
      its single centred engine has no torque arm. Same "the failure is the build's" property as the
      waypoint mode, now legible one key at a time. Verified in the browser on mission 8:
      `rotate 0.00 -> 1.99` under D, `translate (0,-5.1) -> (2.1,-51.4)` under W, `rotate 3.66 -> 1.97`
      under A (`tools/scratch/wasd-final.mjs`). A key press clears the waypoint and a waypoint clears
      the keys — they command the same nozzles, so only one may hold them.
      Torque weight drops from 8 to 2 under direct drive: starving thrust to serve a held turn key
      reads as an unresponsive ship, where under a waypoint attitude-first is what makes the burn useful.
- [ ] **Wiring becomes automation, not a prerequisite.** If the player has hands, a wire must buy
      something hands cannot do at the same time (point defence while dodging, a range gate while
      turning). Undesigned. Falsifiable early: if a wire only replicates a key press, it is a chore.
- [ ] Architecture sketch, untried: the player is another source node — a `Pilot` component whose
      output ports are driven by input instead of by upstream wires. Enemy ships stay wired ships,
      one simulation, and headless tools substitute a scripted pilot.

### Duel: one match, callable from anywhere (built 2026-08-20)

`@tomlarkworthy/corepox-duel`. Tom asked for a standalone module with programmatic invocation so the
map's encounters and a multiplayer session can be callers rather than reimplementations.

```js
runDuel({                                        // headless -> {winner, seconds, ticks, a, b, duel}
  a: {spec, control: "auto" | "wired" | "human"},
  b: {spec},                                     // default "wired": it flies its own program
  placement: {separation: 18, bearing: 30},      // tiles, degrees; explicit x/y/a per ship wins
  mode: "elimination" | "attrition" | "survival",
  backdrop: {...} | false,                       // corepox-backdrops params, seeded off `seed`
  limit: 60, seed: 1
})
newDuel(cfg) / stepDuel(D)                       // the same match one tick at a time
duelView(cfg, {height, span, speed, onEnd})      // backdrop + battlefield + scoreboard
```

Verified (`tools/corepox/corepox-duel-check.ts`), and the three controls are what make it reusable:

```
  liteCore control=wired   separation 30.0 -> 30.0 tiles after 10s   (nothing drives its engine)
  liteCore control=auto    separation 30.0 ->  5.0 tiles after 10s   (closes to the 6-tile standoff)
  human, thrust held 5s    speed 5.17 tiles/s                        (caller writes D.cmd.a)
  same seed twice          b@10s vs b@10s -> IDENTICAL
```

`auto` is `chaseCmd` — close to a standoff, hold the nose on the target, fire inside 26 tiles and 25
degrees. Deliberately dumb: it exists so an unwired corpus hull can be a credible enemy without
hand-authoring a control program for each of the 892.

**Three copies of "run a match" existed and they disagree about who is alive.** `simulate`
(`corepox-engine.js`) and `tools/corepox/corepox-match.ts` both use `Ship.alive`, which requires a powered
Brain — so a brainless device is dead on the first tick, and a ProximityMine loses every match it is
in before it has done anything. `runMatch` (`corepox-lab.js:414`) uses the better rule: a ship that
*arrived* with a Brain needs one, a ship that never had one is alive while it has parts. The duel
module takes the lab's rule.

- [ ] Migrate the other three onto `runDuel`. **Not done deliberately**: the aliveness rule differs, so
      moving `tools/corepox/corepox-match.ts` over will move the recorded intransitivity result (1.4% cyclic,
      measured 2026-08-20) — the pairs it changes are exactly the ones involving brainless ships. That
      is a re-measurement, not a refactor, and it should be done as one.
- [ ] Most `SHIPS` pairs still draw. A full pairwise sweep with `control: "auto"` and a 45s limit
      (`tools/scratch/duel-matrix.ts`) found ~14 pairs that resolve after 3s; the demo default
      (manualAim vs gunBoat, ~10.6s, both sides ending on 3 parts) was picked off it. The lab's arena
      recorded the same thing independently. Whether that is a TTK problem or a roster problem is open.

### Controls — one surface, six gestures, no rule (raised 2026-08-20, Tom)

> "We have a lot of different controls fighting like pan and zoom, vs auto-pilot. I think we need
> more thought into the control systems including placement menus, connector drag placement,
> placing components."

Deferred on purpose: the right scheme depends on what the game turns out to be, so this is a record
of what is currently bound and where it collides, not a proposal. Everything below is read off the
code, line numbers as of 2026-08-20.

What the board listens to today:

```
  wheel                       zoom                  corepox-render.js:659
  left-drag on empty space    pan camera            corepox-render.js:676-696  (suppressed by panLock)
  left-drag from a port       draw a wire           corepox-game.js:1041-1055  (connect mode only)
  left-drag while playing     waypoint + heading    corepox-game.js:1022-1040
  click                       place / move / select corepox-game.js:1013, clickTile at :588
  F held (window)             fire                  corepox-game.js:229-230
```

Six behaviours on one pointer, disambiguated by mode and by what happens to be underneath. The
specific collisions, worst first:

- **Panning is gone while playing.** The pilot's drag takes empty space (`:1022`), which is exactly
  where a pan starts. Introduced by the manual-control work; a camera you cannot move during a match
  is a regression, not a trade.
- **`panLock` is a shared latch with two independent writers** — the pilot handler (`:1028`, cleared
  `:1039`) and the connect handler (`:1047`, cleared `:1050`). Release order decides who wins. Nothing
  today makes both fire on one drag, but nothing prevents it either.
- **Your own hull is a hole in the map.** A tap that lands on the ship is routed to the editor
  (`:1024`), so a waypoint cannot be placed there. Right for building, wrong for a waypoint just past
  your own nose.
- **F is bound to `window`.** In a lopepage layout that means typing "f" in another pane's editor
  fires the guns. It needs to be scoped to the board, or to focus.
- **No cancel.** There is no gesture that clears a waypoint or aborts a half-drawn wire.
- **Touch is unconsidered.** No pinch, and a one-finger drag is already claimed three ways.

Found while adding WASD, both now fixed, both worth remembering as the shape of this problem:
- **A focused `<select>` ate the drive keys.** The mission dropdown keeps focus after a change, and a
  focused select both swallows the keys and jumps its options on a letter -- pressing "d" changed the
  mission. It now blurs on change, and a pointerdown on the board takes focus back from anything holding it.
- **The intro cutscene swallows everything.** `start()` (`:739`) only runs after the cutscene finishes,
  so a live mission sits in `build` with the board visible and every control inert until the intro is
  dismissed. Nothing is wrong and it looks exactly like the controls being broken; it cost three
  debugging rounds here and it will cost a player the same confusion.

One thing decided, one still open:
- **Build-during-play stays** (Tom, 2026-08-20): "it adds immersion", and it will be on for some game
  modes. So the editor and the pilot competing for the same gestures at the same time is a permanent
  condition to design for, not a conflict to remove by making building modal.
- **Does the pilot keep the drag?** Waypoint-and-heading is one gesture doing two jobs; a tap for the
  waypoint and a separate control for facing would give the drag back to the camera. Now that WASD
  exists, the drag is no longer the only way to fly, which makes giving it up cheaper than it was.

### Heat
- [ ] Heat as a per-component scalar diffusing over the component-adjacency graph — the same graph
      power and structural breakup already need. Rate per material: copper fast, armour slow.
      High heat does damage.
- [ ] Intended effect, unverified: a duty cycle on lasers without nerfing laser damage, and a second
      job for armour (heat sink) that is independent of the TTK fix. Whether it actually moves the
      wall archetype is a tourney question, not an argument.
- [ ] Order matters: heat on top of a flat power model will not read. Power first.

### Damage economy
- [ ] Post-battle repair costs, so damage persists across a run and a pyrrhic win is a real outcome.
- [ ] Nanobot repair: bots consume nano particles and move through the ship to repair. This is the
      Cosmoteer corridor mechanic — resources as visible moving objects with routes and latency —
      applied to repair rather than to ammo. Unknown: whether Corepox's tile density leaves room for
      anything to walk.

### Weapons
- [ ] **EMP that triggers connections** — an attack at the signal layer rather than the HP layer:
      inject spurious values into wires. No other game in the study attacks the player's *program*.
      Undesigned, and probably the most Corepox-specific idea on this page.
- [ ] **Ion beam shaped by fields** (Tom, 2026-08-20) — a projectile whose path bends through
      emitted fields rather than flying straight. Aiming stops being a bearing calculation and
      becomes a field-placement problem, which is wiring-shaped: a field emitter takes an input the
      same way `Lazer` takes `fire` and `LaserTurret2` takes `angle`. Unknown whether a curved
      shot can be made legible enough for a player to aim deliberately rather than by trial.

### Fields — raised 2026-08-20 (Tom), no physics for this exists

- [ ] **Components held off-hull by electromagnetic force**, orbiting rather than bolted on.
      Today a detached component is a failure state — `splitDetached()` makes it its own body — and
      this would make detachment a *design choice*. It is the mechanic the decoy/splitter and swarm
      playstyles above are currently missing a reason for
- [ ] The concrete first case is already in the component table: `Orb` is 2x2, hp 75, pwr 2, joins
      on ONE side only, and does contact damage to anything touching it (`corepox-engine.js:971-975`).
      A component that already wants to be on the end of something. Tethered by a field it is a
      flail; the recovered game never gave it that
- [ ] **A field that fails drops what it was holding** — visible, dramatic, and it makes the
      tether a real risk. What makes it fail is open; the brownout answer is struck with the rest
      of the power model
- [ ] Physics not yet designed: connectivity today is rigid (reach-2 joints, islands). A held
      component needs a soft constraint — spring, orbit, or a constraint solver — and whatever it
      is has to stay reproducible tick-for-tick, because match outcomes are meant to re-simulate
      (see the trig-table entry under `## Next`)

### Run structure
- [ ] FTL-shaped run: node graph of events, one currency, fame as score, 20-40 minutes, no galaxy
      map and no trading (explicitly rejected as a time sink). Meta-progression unknown.
- [ ] Encounter roster from the 892-ship corpus, tiered by measured strength
      (`tools/corepox/corepox-tourney.ts`, `tools/corepox/corepox-archetype-vs-corpus.ts`) rather than by hand.
      This is the reason the content problem that sank the comparables (Nimbatus "repetitive",
      Reassembly "no end-game") may not apply here.

### Encounters — roster picked 2026-08-19 (Tom), none built

Two axes, so variety is a product rather than a sum: **verbs** (what you are doing) x
**environmental modifiers** (what the sky is doing to you). The corpus supplies opponents inside a
verb; it supplies no verbs, so verbs are authored. Verbs the engine has already shown, from the 9
recovered missions: aim/track (`Aim`, `ManualAim`, `TwinTurrets`), evade (`Avoid`), survive a spawn
ring (`Aim`), timed fuse (`delayBomb` spec), course-following (`FollowCourse`, no campaign slot).

Verbs:
- [ ] **Duel** — corpus ship, tiered by measured strength (`tools/corepox/corepox-tourney.ts`)
- [ ] **Escort** — keep a moving freighter alive; the enemy wants something that is not you.
      `defend` objectives exist and were fixed once already (they read as constraints, not goals)
- [x] **Mining** — ore against a clock (built 2026-08-21, above). No enemy, so it is where heat
      can be taught before it kills; heat is still not built
- [ ] **Debris field** — traverse, environment damage, no enemy. Tests the pilot solver alone.
      `FollowCourse` is the closest recovered mission and has no campaign slot
- [ ] **Race** — course + clock. The one node where mass is a pure liability, which is the only
      counter-pressure to "more guns" that does not come from a combat rule. Open: against a clock
      or against a rival ship. A rival is more legible; unmeasured
- [ ] **Rescue** — reach a target under a clock, then tow it. Towing changes CoM mid-node, so a ship
      that steered well empty may not steer loaded. Reuses the CoM/torque-arm work; unverified that
      the mass model takes an attached load
- [ ] **Infiltrate, then escape under fire** — two phases whose builds conflict (quiet and small vs
      armoured and fast). The only node on this list that cannot be answered by one build, which is
      why it is worth the extra work. Detection could ride on enemy `Radar`, which already computes
      bearing and dist

Modifiers (apply to any verb; must be visible BEFORE the player commits to the node, or they cannot
rebuild in response — which is the whole point of having them):
- [ ] **Stellar heat** — ambient heat per tick, scaled by proximity. Depends on the heat system
- [ ] **Cosmic rays** — random signal injection into wires. Same mechanism as the EMP weapon idea:
      write it once, consume it as both a hazard and a weapon
- [ ] ~~**Drain field** — cuts Brain supply, forcing brownouts~~ — struck 2026-08-20: rests on the
      invented power model. Revisit only if power is confirmed as a real mechanic
- [ ] Open: whether debris works as a modifier as well as a verb, and how many modifiers one node
      may carry

### Playstyles — framing 2026-08-19 (Tom), none verified

A roguelike needs several builds that all win differently. The generative rule, and the one the
game's own history proves: **a playstyle exists only if some system other than damage is a
bottleneck.** At 138s TTK the only lever that moved anything was more lasers, so there was exactly
one playstyle and the players found it (`plan/corepox-design.md` §1.3).

Bottlenecks available to design against:

```
power          20 per Brain, hop-order brownout   INVENTED in the rebuild -- see caveat
mass/handling  CoM, torque arms                   42% of corpus heavy ships steer badly
heat           -                                  PROPOSED
attention      what hands cannot do at once       arrives with piloting
detection      Radar bearing/dist                 EXISTS
```

Each playstyle below should answer a different one. None is verified viable.

- [ ] **Sniper / artillery** — beats detection with a range gate. Best in self-play (81% win),
      never confirmed against the corpus
- [ ] **Glass cannon** — massed weapons, no armour. Needs a cost other than mass to be a real
      choice; the power framing is struck (see caveat)
- [ ] **Distributed / redundant** — spread the critical components so no single hit ends the ship.
      Justified by damage geometry, not by power
- [ ] **Tank** — armour as plate and heat sink. Currently dominated; needs heat before it can earn
      its mass. `ships.json` says armour marks the heaviest, best-piloted corpus ships
- [ ] **Ram / kinetic** — impact damage is flat 5 per contact per tick (250/s). Blocked on
      steering (`rammer` CoM 2.8:1)
- [ ] **Speed / hit-and-run** — thrust-to-mass, Hyperdrive (6% of corpus). Rewarded by every node
      with a clock
- [ ] **Evasion** — Radar-driven avoidance wiring rather than thrust. The `Avoid` mission is this
- [ ] **Automation / high intelligence** — beats attention. The reason to keep the wiring layer once
      the player has hands, and it only pays in nodes where two things need doing at once (Escort,
      Infiltrate). Sniper's `Radar -> Binary(LT) -> Lazer` gate is the existing proof it can beat
      brute force
- [ ] **Decoy / splitter** — shed a body to draw fire. `splitDetached()` exists and the renderer
      already shows mid-match bodies
- [ ] **Swarm** — several minimal Brain+Engine+Lazer bodies released as independents. Multi-island
      ships already load and `alive` requires a powered Brain per body, so sub-bodies are already
      well defined. Decoy and swarm are the two styles no comparable game can copy, because
      elsewhere breakup is a death state rather than a build
- [ ] **Bomber** — Explosive area damage instead of penetration. 25.4% corpus adoption; the designed
      campaign ships ran Explosive 25 against Lazer 1
- [ ] **Economic** — a run-layer style, not a ship one: take risky nodes, run lean, buy late.
      Needs currency and repair sinks to exist first

Gate, when there is something to test: write each as a ship spec and run it against the 892-ship
corpus (`tools/corepox/corepox-archetype-vs-corpus.ts`). Require rough parity. A style that cannot reach it
is a trap, and shipping traps is what makes roguelike builds feel bad.

Status against that gate, 2026-08-19: **zero confirmed viable.** Last measurement was roster 10.1%
win / 21.6% loss / 68.3% draw against the corpus, and one real 9-part player ship took 24 of 28
duels against the whole roster. The steering retune under `## Next` is on the critical path for all
of them — four of seven archetypes barely reach engagement range, so most of these have never
actually been tested.

### The map arc — the run has no spine, measured (2026-08-21)

Tom, 2026-08-21: think about the large map arc and what it needs to be fun like Slay the Spire
or FTL. Before borrowing any device, what a run actually is today. All of this is measured, and
most of it was a surprise.

```
tools/corepox/corepox-attrition.ts -- 54 decisive wired duels over 9 roster ships, 22 tiles apart
  the winner loses a part in                 0% of wins
  the winner takes ANY hp damage in         11% of wins
  median fight length                       4.5 s
  pairings that DRAW at the 60s limit       50%
  survivingHull, one Armour destroyed  ->   7 of 7 components returned, at full hp
```

- **Nothing persists between nodes.** *(Fixed 2026-08-21 — see the ordered list at the end of
  this section. What follows is what was measured before the fix.)* `survivingHull` is commented *"After the battle the hull IS
  the survivors … parts shot off are not in the hold either, they are gone."* It calls
  `specOfShip`, which maps `ship.comps` — and `Ship.damage` never splices, it sets hp to 0, while
  the split path (`corepox-engine.js:976`) kills components into the parent rather than removing
  them. `specOfShip` writes `type/pos/dir/param/overrides` and **no hp**. So a destroyed component
  comes back at the next node, whole. The comment describes a design that was not built, and two
  entries in the economy section below were written trusting it — corrected there.
- **Winning is free even before that.** The winner is untouched in 89% of fights.
- **Half the board is not played.** `race`, `debris`, `rescue`, `mining`, `shop`, `repair` and
  `unknown` are `battle: false`, and `runEncounter` returns a win for any non-battle node. Ten of
  the 22 draws in `genRun`'s pool are fights; the rest are a click that pays.
- **A loss ends the run outright** (`over: "destroyed"`), so the only feedback a run carries is
  binary and terminal.
- **Every path is the same length**: seven columns, one node taken per column.
- **The boss is 29 parts against a ceiling of 20** (economy section below).

A run is therefore six independent 4.5-second coin flips, half of them a click, followed by a
boss that arithmetic says cannot be beaten — and the hull that arrives is the hull that left,
whatever happened on the way. **No state carries, so there is no arc.** That is one finding, not
six, and it is upstream of every balance question.

#### The four devices, and which ones are missing

1. **Something you carry that gets worse.** FTL's hull, Slay the Spire's HP and deck bloat. This
   is the spine: it makes winning a *cost*, which is what turns "which node" from a payout
   question into a risk question. Corepox has the strongest available version — losing a
   component is a **capability** loss, not a number going down — and currently has none of it,
   twice over: nothing is lost, and what is lost does not carry. **Carrying hp in the spec is the
   cheapest change in this document and the one the rest depends on.**
2. **A clock that forces the pace.** The rebel fleet is FTL's single most important structural
   device: it turns a tour into a race, makes a detour cost something, and makes "leave now" a
   decision. Nothing here does this — and it would fix "every path is the same length" without
   redesigning the board.
3. **Legible, optional risk.** A Slay the Spire elite is visibly harder, visibly better paid, and
   skippable. Corepox posts a reward and no difficulty; `band` exists and is never shown; and the
   risk at a battle node is not "a hard fight", it is "the run ends".
4. **A boss you prepare for, not one you arrive at.** Slay the Spire shows the act boss from the
   first room. The refit bench already draws the foe for the node being entered (2026-08-21) —
   showing the *boss* from turn 1 is a small step from code that exists.

#### What corepox has that neither comparable has

Build the arc on these rather than on imitation.

- **The opponent's program is public.** 892 corpus ships with readable wiring, and the bench
  already renders the foe. Showing its **circuit** before the fight makes encounter prep a puzzle
  with a right answer — *it fires when `dist < 20`, so fight it at 25* — which is a roguelike verb
  neither comparable can copy. Slay the Spire hides intents on purpose; here the information is
  the content.

  **The reveal should be earned, and the price should be hull space** (Tom, 2026-08-21): an
  upgrade, or simply *having a Radar fitted*. That is the better version of the idea and it is
  this game's idiom rather than a roguelike's — information is bought in **cells**, not in
  currency, so intel competes with guns for the same space, and a Radar gets a second job on top
  of the bearing/dist it already feeds in combat. It tiers naturally: no Radar, nothing; a Radar,
  the foe's silhouette and part count; something better, the wiring. `encounterFoe` is already
  pure in `(node, camp.seed)`, so the whole thing is a gate on a panel that exists — no new
  simulation.

  One consequence to take deliberately: the bench draws the foe **unconditionally** today
  (shipped 2026-08-21), so this *removes* something the player currently has. Fine for a run
  structure, but it is a takeaway and not an addition, and a player who has never seen the panel
  will not know what the Radar bought them. Whatever gates it has to advertise itself when it is
  missing — an empty AGAINST panel that says *fit a Radar* beats no panel.
- **Rewards can be capabilities, not statistics.** A Binary is a new sentence in the language, not
  +5 damage. That is progression without a tech tree, which was already rejected for gating ideas.
- **A reward can be unusable until the hull is re-laid-out.** The spatial version of "this card
  does not fit my deck", already in the 2026-08-19 sketch.
- **Failure is structural.** A hull can be cut in two and keep flying as two bodies. Neither
  comparable has partial structural failure, and it is the most legible possible form of carried
  damage — you can *see* what the run has cost you.

#### Failure modes to design against

- **The optimal line.** If one route dominates, the map is a menu with extra steps. A clock and
  per-node economics are what prevent it.
- **The unwinnable run** — FTL's worst failure mode. 29-against-20 means corepox is not
  occasionally in that state, it is always in it.
- **The fight as a formality.** 4.5 seconds means the build decided the fight and the fight
  reported the result. If combat has no middle, the battle node is the least interesting node on
  the board, which inverts the whole design. Caveat on that number: nine roster hulls of 3–16
  parts, wired, from a fixed 22-tile separation. Corpus ships are larger and may fight longer —
  worth re-measuring there before treating 4.5s as the game's TTK. Note also that
  `plan/corepox-design.md` §1.2 diagnosed the *opposite* problem in the pre-port build, so this
  may be an over-correction rather than an original defect.
- **The dead node.** Half the roster pairings draw at the 60s limit, and a draw pays nothing —
  `encounterSpoils` returns `{scrap: 0, parts: {}}` for any verdict that is not a win. A node that
  can end in nothing is a node the player wishes they had skipped.
- Already recorded from the comparables: Nimbatus "repetitive", Reassembly "no end-game".

#### The order I would do it in

Each one unlocks the next, and the numbers are the reason.

1. ~~**Carry hp, and carry destroyed parts, between nodes.**~~ **Built 2026-08-21.** Four
   modules, and one of them was not on the list.

   The spec gained `dmg`, damage carried in, as a field **separate from `hp`**: `hp` in a spec
   declares the part's maximum — a mining field builds its rock at `rockHp` per tile — so
   reusing it for a wound would make the part read as full and cap its repair at whatever was
   left of it. The constructor is now
   `hp: max(0, (c.hp ?? T.hp) - (c.dmg ?? 0)), maxHp: c.hp ?? T.hp`.

   `survivingHull` drops the destroyed components and the wires that touched them, and keeps
   the survivors' damage. `specOfShip` writes `dmg` **only when there is damage**, so an
   undamaged ship serialises byte for byte as before — 21 roster ships checked, none gains a
   field, which is what keeps saved designs, `shipSource` and the corpus round-trip out of it.

   **The module that was not on the list**: `shipBoard`'s own `specOf` in
   `@tomlarkworthy/corepox-board` is the writer the refit bench actually round-trips through,
   not `specOfShip` — two copies of one rule, and corepox-board sits below corepox-shipyard in
   the import graph so it cannot call the other. It wrote `hp: c.hp`, the *current* value, into
   the field the constructor reads as the *maximum*. That was invisible for as long as campaign
   hulls were never damaged and became a compounding bug the moment they were: a hull edited at
   43/50 came back as 43/43, and every later refit ratcheted the ceiling down again. Found by
   reading the bench's data path rather than by a test, then gated.

   Two gates, because the two writers need different instruments:
   - `tools/corepox/corepox-carry.ts` — headless, 11 assertions: the dead part is gone by position, its
     wires went with it, the survivor carries `dmg`, reloading gives the damaged hp with the
     full `maxHp`, spec → Ship → spec is a fixed point, no undamaged ship gains a field, and a
     severed bar keeps only its own island. The fixture picks a **wired** component to destroy,
     so the wire assertion cannot pass on "0 of 0".
   - `tools/corepox/corepox-bench-carry.ts` — in a browser, because `shipEditor` needs a DOM. Loads a
     wounded hull into the real bench and asserts it comes back at 43 hp with `maxHp` 50, and
     that a second round trip is a fixed point.

   Unchanged: engine-test, determinism (identical across 3 runs), missions 12/12 winnable and
   0/12 no-input, encounter-check, duel-check, preflight 0 NEW, qa-campaign 11/12 with
   FollowBoss still the only failure.

   **Known hole, recorded not fixed.** The hold is `{type: count}`, so removing a damaged part
   in the bench and putting it back repairs it for free. Closing it means the hold tracking
   damaged instances, which reaches `partsOf`, `refitCheck` and the chips. Under Tom's proposed
   energy-per-placement the laundering would at least cost energy, but that is unbuilt.
2. **Fix the boss arithmetic.** Until a run is winnable, no other change can be evaluated.
3. **Make the sink real** — the shop, or better the factory component, which does the same job
   from inside the hull.
4. **Give combat a middle.** The two numbers to move are 4.5s and 11%-of-winners-scratched. Most
   design risk, most payoff, and the tourney tools are the right instrument.
5. **Add the clock.**
6. **Show the boss, and the enemy's circuit, from turn 1.**

1–3 are arithmetic and plumbing. 4 is a balance question. 5–6 are new interface. Nothing here is
built.

### The run economy — played and it does not work (Tom, 2026-08-21). Nothing here is built

Tom played a run: "the boss is OP for what components we have and there are few chances to get
more components". Before any of the ideas below, the arithmetic, because two of the three
complaints are not tuning — they are a missing feature and a formula.

`tools/corepox/corepox-econ-audit.ts`, over three run seeds at `galaxy 2, jumps 7`:

```
start hull  wiredCore: 3 parts, 1 wire  [Brain Engine Constant]
start hold  Engine 2, Lazer 2, Armour 4, Constant 2, Radar 1 = 11 spares
start scrap 214

seed 41  greedy path escort -> duel -> infiltrate -> rescue -> duel -> debris -> boss
         scrap on that path 515  (start 214 -> 729), parts won <= 7
         boss band = 5 + col*2 + 12 = 29 parts
```

- **The boss is a 29-part ship and the player cannot field more than 20.** `encounterFoe` picks
  by size: `band = 5 + col*2 + R.band`, and `boss.band = 12` on top of the column's own +12. The
  player's ceiling at that node is 3 (hull) + 11 (starting hold) + 6 (one part per win, six nodes
  before the boss) = 20, and that is bolting on literally everything ever owned, including the
  Constants. The gap is structural, not a difficulty curve.
- **Scrap has no sink. There is no shop.** `ENCOUNTER_RULES.shop` is `{battle: false, scrap: 0}`
  and `runEncounter` resolves it as a stop; the only reader of `PART_COST` is the salvage
  weighting. `refitCheck` gates on part *counts* in the hold, never on scrap. So the panel's
  "buy parts / sell salvage" and REFIT's "Costs scrap; costs no time" are both promises with no
  implementation, and a run ends holding ~730 of a currency that was never spendable.
- **The part roll is worth about 16 scrap and is usually not a weapon.** Spoils are one item
  weighted `1/max(5, cost)`, so: Constant 32.0%, Armour 16.0%, Binary 13.3%, Explosive 8.9%,
  Engine 8.0%, Radar 6.4%, Lazer 5.3%, Orb 4.6%, LaserTurret2 2.9%, Hyperdrive 2.7%. Expected
  value **16.0 scrap**, P(weapon) **21.7%** — so a whole run's part income is ~96 scrap of value
  and **~1.3 weapons**, against 515 scrap that cannot be spent on anything.

That is the shape of "few chances to get more components", measured: the currency you earn most
of is the one with no sink, and the currency that matters arrives at one cheap item per node.

**Fix the shop before tuning anything.** Until scrap has a sink, no economy change is
measurable — every number below is unfalsifiable while the only real income channel is a
21.7%-weapon roll.

#### What Tom proposed

Recorded as said, 2026-08-21. None of it is built.

- **Fitting a component costs money, and removing one costs money too** — "so you want a ship
  that does not change too much as it's expensive refitting it".
- **Do not be stingy with component rewards**, because the upkeep is already a headwind.
- **"Scrap" is the wrong word.** Maybe **metal** and **energy**.
- **The ship generates resources every turn, depending on its loadout** — "so you have to pilot
  an economy too?"
- **The point of all of it**: a map turn with economic consequences makes movement a dimension of
  choice alongside combat.

#### Reactions, with what they cost

- **Two resources are only two if they do different jobs.** If metal and energy both buy parts
  they are one currency with an exchange step. The split that carries its weight is
  **metal = stock, energy = flow**: metal is conserved and buys/repairs/welds; energy is produced
  and consumed *per jump* by the loadout and does not bank (or banks to a small cap). Then a
  heavy ship is expensive to *move*, which is the headwind, and route choice becomes an energy
  question while refit stays a metal question. Falsifiable: if a player can convert one to the
  other at a stable rate, this collapses back to one currency and the second was a tax on
  attention.
- **Note what "energy" is not.** The game being ported has no power system —
  `ShipComponentStats` is `{hyperspeed, maxHp, panel}` and a per-tick power budget invented during
  the rebuild was removed on 2026-08-20 as unsourced. A per-jump strategic resource is a
  *designed addition* and should be labelled one, not smuggled in as fidelity. It is also a
  different object from the per-tick budget that failed: it is charged once per map turn, not
  inside the physics loop, so it cannot make a brainless hull refuse to move.
- **Charging for removal punishes the editor, which is where the game is.** Tom's aim —
  commitment, a hull with an identity — is right, but a flat removal fee taxes exactly the
  experimentation the build screen exists for. Three ways to keep the commitment and not the tax,
  cheapest first: free at REFIT/SHOP nodes and costly in the field; a per-jump allowance of one
  free part moved; a cost that scales with joints changed rather than parts touched, so
  re-siting a wing is dear and swapping one plate is not. Recommendation: the first two together
  — the node types already exist and the allowance is one integer on `camp`.
- **Do not charge twice for a bad fight.** ~~`survivingHull` already deletes the parts shot off
  you: attrition is an existing metal sink.~~ **Corrected 2026-08-21**: it does not. `specOfShip`
  maps `ship.comps`, destroyed components stay in `comps` at hp 0, and the spec carries no hp — a
  destroyed part comes back whole at the next node (`tools/corepox/corepox-attrition.ts`, and the arc
  section above). There is no existing sink. The recommendation survives the correction and
  becomes conditional: **if** attrition is made to persist, voluntary removal must not be charged
  on top of it, and destroyed slots must clear free.
- **Naming**: `ore` is already a real thing in the mining node and pays into `scrap` today. If
  the currency becomes **metal**, ore should refine into metal rather than sit beside it, or
  there are three currencies by accident.
- **Per-turn generation needs a readout or it cannot be piloted.** "+12 energy/jump" belongs on
  the refit bench next to the HOLD chips, live as the player builds — the bench already renders
  chips, so this is cheap, and without it the loadout-to-income link is invisible and the player
  is not making a choice, they are being surprised.
- **Where the generation comes from, three options.** A dedicated Reactor part: legible, and it
  is a tax slot every build must pay. Every component carrying a small yield and a small upkeep:
  richer, composition matters, invisible without the readout above. Income from what you *did*
  last turn — ore cut, ship killed: ties the economy to play rather than to inventory, and needs
  no new part. Recommendation: the third plus a Reactor, and keep per-component upkeep out of the
  first version.
- **The real risk of per-turn upkeep is the death spiral.** Income tied to loadout is a feedback
  loop: a bad fight costs parts, fewer parts earn less, the next fight is worse. Sublinear
  upkeep, a floored income, or a rubber-banded boss all break it — but a rubber band contradicts
  the principle the pilot is built on, that the failure is the build's. Flagging the tension
  rather than resolving it.

#### Other ideas this opens up

- **Economic verbs on the map, so route and loadout interact.** A node that pays energy and no
  metal (a gas skim), one that pays metal and no energy (a wreck), one that pays only if you are
  carrying the right component (a refinery that wants a Radar). Today every node pays the same
  currency, so the loadout has no say in which node is worth visiting.
- **Make some edges cost more than others.** The map is columns and edges already; a long jump
  or a hazard-covered column charging more energy turns the board from a menu into a plan.
  `genRun` already places STELLAR HEAT and COSMIC RAYS and **nothing consumes them** — they are
  drawn, labelled with an effect, and read by no other module. That is a free hook.
- **Weight the salvage roll by what you fought, not by price.** "Loot the ship you killed" is
  already on the older sketch; the measured 21.7%-weapon rate is the argument for it. A duel
  against a gunboat should drop a gun.
- **Sell the hold.** The inverse sink: if metal buys parts, parts should return metal at a loss,
  or a player who has built into a corner has no way to pivot and the commitment is a trap
  rather than a decision.
- **The boss band should be a function of the run, not a constant.** `+12` was picked with no
  reference to what a run can accumulate. If income changes, this number has to be re-derived
  from it, and the honest version is to compute the band from the player's *available* parts at
  that column rather than from the column index.
- **Sweep it, do not tune it.** The whole run is headless: `newRunCampaign` + `runEncounter` play
  a node without a screen, so an economy can be swept over seeds the way the mining field was.
  Worth a `corepox-econ-run.ts` reporting metal in/out, parts in/out and boss win rate per seed
  before any number is chosen. (`tools/corepox/corepox-econ.ts` already exists and its hit-rate column
  carries no information — do not read it as a baseline.)

#### Second pass (Tom, 2026-08-21): put the economy in the build

- **A factory component**: makes parts in exchange for metal, +1 part per jump.
- **Energy is used to place parts.**
- **Energy generators, or batteries to store energy.**
- **Energy + metal for repairs.**
- **Hard missions like rescue need to reward artifacts to be worth doing.**

**This is a better shape than the one above.** The previous pass put the economy in the wallet —
two currencies, upkeep, a shop. These four put it in the *hull*: a factory, a generator and a
battery are components, so they take cells, take mass, and compete with guns for the same space.
That makes the economy a build problem, which is where this game already lives, and it means
"pilot an economy" is not a second screen — it is the ship.

The costs, one at a time.

- **The factory is the missing sink, and it is a better one than a shop.** A run earns 515 scrap
  it cannot spend and ~6 parts it desperately needs (measured above); a factory converts the
  first into the second at a rate you control, and it does it *without* the run having to route
  through a SHOP node. It also doubles part income — 6 jumps at +1 is the same order as the whole
  salvage curve.
- **But on the current board the factory is not a route decision.** `genRun` gives every path the
  same length: seven columns, one node taken per column. A per-jump yield therefore pays the same
  whatever route is chosen, so it changes what you build and not where you go. To make it the
  map-turn mechanic Tom is after, one of these has to change: paths differ in length, or the
  factory's yield depends on the node it jumps *from* (a DEBRIS or MINING field feeds it, a
  RESCUE does not). The second is better — it makes route and loadout argue with each other,
  which was the stated goal.
- **What the factory produces has to be chosen at the last refit, not rolled.** A random output
  is a slot machine, and a free choice on arrival is a shop with a delay. A part named when you
  commit and delivered on arrival is a commitment device, which is the same thing Tom wants from
  expensive refitting, obtained from a component instead of from a fee.
- **The factory needs a rule against making factories**, or the first purchase every run is a
  second factory and the curve is exponential. Cheapest version: a factory cannot produce its
  own type.
- **Energy-for-placement is better than metal-for-placement**, which is what the section above
  proposed. It makes refitting compete with *moving and fighting* rather than with buying, so a
  player who rebuilds heavily arrives depleted — the cost lands where the player can feel it.
- **Energy needs a second consumer or it is just slower metal.** Placement alone makes it a
  one-purpose token. Repairs are one (below). The jump itself is the other, and there is a
  component already waiting for that job — see Hyperdrive below.
- **Generator and battery are the stock/flow split, relocated into components**, and that is the
  right place for it. Metal stays the only banked number; energy is produced per jump by
  generators and held only to the capacity of the batteries fitted. The consequence is the one
  Tom asked for, and it falls out rather than being imposed: **a hull with no battery cannot save
  up for a big refit, so it must refit little and often.** A hull that wants one big rebuild has
  to carry the capacity to afford it, in cells, all run.
- **Placement must be free onto a destroyed slot** — conditional on attrition existing at all,
  which today it does not (see the correction above and the arc section). Once it does: a player
  who is losing would otherwise pay the placement fee *and* the parts, and a player rebuilt down
  to nothing with no energy is a soft-lock.
- **Repair may not need to exist as a third mechanic.** Under factory-plus-placement, replacing a
  destroyed part is already priced: metal to make it, energy to fit it. What is *not* covered is a
  part that survived damaged — components carry `hp` and now `maxHp`, so topping one up is a real
  and distinct verb. Recommendation: repair restores hp on surviving parts and costs energy only;
  replacement is the factory loop and costs metal and energy. Two verbs, two prices, no overlap —
  rather than a repair system that duplicates the factory.
- **Every economy component is a slot not spent on a gun, and the ship is already too small.**
  The ceiling measured above is 20 parts against a 29-part boss. Adding a factory, a generator
  and a battery spends three of those twenty before a shot is fired, so the economy makes the
  boss problem worse before it makes it better. The factory pays back — one slot returns about
  six parts over a full run, so it is a clear buy on jump 1 and a clear loss on jump 5, which is
  a real decision curve. The generator and battery only *enable* spending, so their payback is
  indirect and they are the ones most likely to be a trap. Worth measuring before drawing them.

**Hard missions and artifacts.**

- **Rescue is not a hard mission. It is the easiest node in the game.** `ENCOUNTER_RULES` gives
  `race`, `debris` and `rescue` `battle: false`, and `runEncounter` returns
  `{verdict: "win"}` for any node that is not a battle. All three are a click that pays 35–50.
  Attaching artifacts to "hard missions" is the right instinct, but the difficulty has to be
  built before the reward means anything — otherwise it is a free artifact per run.
- **INFILTRATE already advertises an artifact roll it does not do.** `NODE_KINDS.infiltrate.r2`
  is `"+ artifact roll"` and `encounterSpoils` gives it the same price-weighted salvage roll as a
  DUEL. Same promise-with-no-implementation pattern as the shop, in the same module.
- **A run node minting artifacts bypasses every anti-farm rule the artifact design has.** The
  ladder design (§ Progression) is deliberately attack-side, with four rules — no repeat attack
  inside 24h, a strength threshold on the target, a combinatorial-richness threshold on the source
  island, and uniform indexed sampling — precisely so a shape cannot be farmed. An encounter is a
  pure function of `(camp.seed, node.id)`, which is exactly what makes a good seed replayable.
  Two ways out: run-minted artifacts live and die inside the run, contributing to that run's power
  curve and never entering the persistent inventory; or a run-minted artifact carries a proof of
  the run and is subject to the same thresholds. The first is much cheaper and is probably right
  for a single-player curve.

**Hyperdrive is the jump component and it is currently inert.** `TYPES.Hyperdrive` is 14 tiles,
hp 200, one `in` port, recovered from the real prefab and confirmed against the sprite to within
0.1 of a tile — and there is **no `case "Hyperdrive"` in the component tick**. It does nothing, in
the largest footprint in the game, in 57 corpus ships. If the jump costs energy, this is the part
that spends it, and that is the one economy component that does not have to be invented or drawn.
It also gives the map turn a component to argue about: 14 cells is an enormous commitment, so a
cheaper jump has to be worth it.

#### Against the 2026-08-19 guard

The older sketch below fixed one currency, no market, no price differences between nodes,
because a market is the time sink that was rejected with the galaxy map. Two resources is a
departure and should be argued for, not assumed: it is defensible only while metal and energy
cannot be traded for each other and no node prices anything differently from another. The moment
either is true, this is the market that was rejected.

### Shop and economy — sketch 2026-08-19 (Tom), the spend point still does not exist

Superseded in part by the section above. Its opening sentence is now wrong: currency and
inventory both exist (`newCampaign`, `applySpoils`, `refitCheck`). What does not exist is the
spend point it was written about — see the audit above.

No currency, no inventory and no between-node persistence exist today. Guard, from the same
conversation that rejected the galaxy map: one currency, no buy-low-sell-high, no price differences
between nodes. A shop is a spend point, not a market — the moment it becomes a market it is the
time sink that was rejected.

- [ ] **Sell composites — pre-wired sub-assemblies.** `LazerHardpoint` already reads
      bearing -> angle, dist -> fire as one unit. Bought as a part it hands a new player working
      automation they did not wire, and opening it up is how they learn the wiring layer. This is
      the entry-toll problem (see From the Depths, `plan/corepox-design.md` comparables) solved by
      the economy instead of by a tutorial, and it gives the composite mechanic a job in the run —
      it is currently 24.6% corpus adoption with only 7 examples and no purpose beyond atproto
- [ ] ~~**A Brain is budget, not a gun**~~ — struck 2026-08-20, same caveat
- [ ] **A purchase can be unusable until the ship is re-laid-out** — hull space has to be found. Elsewhere a shop purchase is a stat increase; here it is a spatial
      problem handed to the editor, which is where the game is
- [ ] **Loot the ship you killed** — a duel drops one of that corpus ship's actual components.
      Makes 892 anonymous opponents individual and ties acquisition to the encounter
- [ ] **Escalating prices within a visit**, from Build & Battle: each purchase makes the remaining
      options dearer this round, one may be banked for later. Commitment without a class system —
      the run's playstyle is discovered rather than chosen, which is the point if playstyles are
- [ ] **Sell back at a loss.** Corepox builds are spatial, so a player who has built into a corner
      cannot otherwise pivot. Untested whether this makes commitment meaningless
- [ ] Repairs are the second sink (see the damage-economy ideas above). The intended tension is
      repair now against a new gun; unverified that the numbers can be made to bite

### atproto: the match result is a proof, not a claim — design 2026-08-20 (Tom), nothing built

Raised as "users write ship designs into their PDS, but what else, and how does it last?" The
storage half is the boring half. **Nothing here is built.**

The load-bearing observation: Corepox already requires that matches re-simulate identically —
that requirement is why GPU particle simulation was ruled out for the renderer. That constraint,
which looked like a cost, is exactly what removes the need for a trusted server. A match is fully
determined by `(shipA@cid, shipB@cid, seed, engine, ruleset)`, so **anyone can recompute it**.

- [ ] Results are **cached computations, not reports**. Disputes resolve by re-running, not by
      appeal to an authority. Publishing a false result is *detectable*, so an app view can score
      publishers by how often their results verify — spam defence with no moderation.
- [ ] The ladder is a **pure function of the firehose**. Independent app views agree because they
      recompute the same deterministic thing.
- [ ] **The opponent need not participate.** A win is publishable and checkable without the loser
      being online, which deletes async matchmaking as a server problem.
- [ ] **Pin the engine by CID.** lopecode is already content-addressed, so the rules of a match are
      themselves a content-addressed module and a result stays verifiable after the engine moves on.
      This also gives seasons: a season *is* an engine CID plus constants, so changing one number
      re-ranks the entire existing corpus by re-simulation, with no player action. Content from a
      config change.

Record types beyond `ship`: `block` (a citable subassembly — `module-selection` applied to
circuits), `challenge` (names the opponent at a CID so it cannot be hot-swapped), `result`,
`season`, `bounty` (objective function public, solutions checkable, winning circuits readable).

**Limits, stated where they bite:**

- **No secrets, ever.** A PDS record is public, so there is no fog of war on designs. Commit-reveal
  buys blind tournaments; the default genre is chess, not poker. Decide deliberately.
- **Sybil resistance comes from computation, not identity.** Anyone can publish infinite ships for
  free. What is scarce is a verified win against a pinned opponent, because it cannot be faked, so
  rank on verified results and never on publishing volume.
- **You cannot gate anything on a PDS** — there is no server to refuse a write. Progression is
  *validated*, not withheld: entitlement is a fold over public history that anyone can recompute,
  and ranked/creative are two app views over the same records. Creative validates nothing, so
  sharing and copying stay unrestricted; only the ranked view enforces possession.

### Progression: artifacts and assembly levelling — design 2026-08-20 (Tom), nothing built

The atproto integration was raised as "users write ship designs into their PDS, but what else?"
This is the answer to the progression half. **Nothing here is built.** The corpus numbers are
measured and dated; the mechanics are not.

**Two ideas were raised and dropped the same day**, recorded so they are not re-proposed:

- **Budget-tier leagues** (6/12/20/40 components as parallel ladders). Dropped — Tom: *"That will
  not scale very far to have 4 leagues."* It fragments a player base that does not exist yet and
  has a fixed ceiling.
- **A component-type tech tree** (unlock Radar, then Binary, then Hyperdrive). Dropped because a
  locked component type is a locked *idea*, and the idea is the entire content of this game.
  Levelling replaces it: **capability is never gated, only power is.** A new player can express
  any design they can imagine, and copying a veteran's circuit works — you get the folk version.

#### What already exists, so this is not from nothing

- A `Composite` carries its whole sub-ship inline in `param` and is expanded at load, translated
  and rotated by placement (`corepox-engine.js:322-347`). Artifacts are therefore already
  self-contained and already travel inside the ship record.
- `composites.json` shipped **seven named fixed shapes** — Braitenberg 1 (5 components), Weapon
  Station (13), Mini Drone (4), Lazer Turret Hardpoint (10), Devouring Love (11), Unfinished Orb
  Drone (9). A seed roster.
- `server/match.ts` transferred captured composites into the winner's inventory. **Capture-on-win
  already existed in the original.**
- `knowledge/corepox-extracted-design.md:148` already reached this conclusion from the source:
  Composite is *"a subroutine system and a unit of reward and a tutorial device"*.

#### The mechanic

- [ ] An **artifact** is a frozen connected subgraph of a ship, minimum 4 components, with a rigid
      shape that cannot be edited. Every member gets **+20% on its one natural stat** — Lazer
      damage, Engine thrust, Armour hp. There is no roll over which stat: each type has one.
- [ ] **The level belongs to the assembly, not the component.** An Engine does not gain
      experience; the assembly was tuned in combat, and +20% is what tuning is worth. This is what
      makes salvage coherent (below) and removes a whole levelled-loose-parts inventory class.
- [ ] **Levels are integers, applied as `stat * (5 + level) / 5`.** L1 = 6/5, L2 = 7/5. Not floats:
      `1.2` is not exactly representable in binary floating point and compounding `1.2^2` drifts
      across platforms, which breaks cross-client verification. Same risk class as the `Math.sin`
      flag below, and cheap to get right now.
- [ ] **Re-looting a shape you already hold levels it rather than duplicating it.** Double-levelled
      is extremely rare (Tom). This doubles as the anti-farm mechanic: farming your ideal block
      yields one artifact creeping up a steepening curve, never a stack.
- [ ] **Salvage destroys the tuning** and returns base components. Keeps the choice sharp — rigid
      and strong, or flexible and ordinary — and guarantees no drop is worthless, which matters
      because most drops are junk by design.
- [ ] **Capture on defeat**, as the original did. Artifacts circulate rather than accumulate, so the
      ladder does not stratify and holding is ongoing work.

Why the +20% is modest and must stay so: if a levelled ship beats a better-designed one, the
open-information metagame stops working, because reading the winning circuit no longer tells you
how to beat it. Unverified — needs the intransitivity result below to even be meaningful.

#### Minting is attack-side

Defence-side minting was proposed (you cannot farm what you did not choose) and **rejected** —
Tom: *"its more fun attacking to get loot, that encourages engagement."* Waiting to be attacked is
passive. So opponent selection is back, and three rules replace it:

- [ ] **No repeat attack on the same ship inside 24 hours.**
- [ ] **Only opponents over a strength/history threshold can drop.** Beating a ship with no record
      mints nothing, which kills the sockpuppet-feeder — the puppet must first be credible, which
      costs real wins.
- [ ] **The source island must be combinatorially rich.** An artifact may only come from a connected
      island with at least T possible connected 4-subgraphs. This is the rule that defeats the
      multi-part exploit: a ship built as five separate 4-component islands has exactly one
      combination per island, every island fails the threshold, and it mints nothing.
- [ ] **Sample uniformly over the enumerated combinations**, indexed by `hash(result CID) mod C` —
      not by growing from a random seed component, which biases toward high-degree components and
      *is* shapeable by a farmer. Uniform indexing is deterministic, verifiable by anyone
      re-simulating, and unbiasable.

A bit of farming is acceptable (Tom). The threshold sets how much, in units: if the sample is
uniform over C combinations, hitting one *chosen* shape is `1/C`, so expected **wins** to pin a
chosen shape is `D x C` where D is one-drop-in-D-wins. D and C multiply, so a rare drop already
carries most of the rate limiting and C only has to be large enough that the *shape* is not yours
to choose.

#### Measured: how pinnable is a sample? (2026-08-20)

`bun tools/corepox/corepox-artifact-entropy.ts 4` — counts connected 4-subgraphs per island over all 892
corpus ships, using the engine's own reach-2 adjacency via `Ship.islands`, not a reimplementation.

```
k = 4   ships 892   islands 1048   multi-island 137/892 (15%)

connected 4-subgraphs in a ship's best island
   min 0   p25 25   median 150   p75 722   p90 2237   max 8228

ships with at least one PINNABLE island (1-3 combinations):  50/892 (6%)

could mint at threshold T:
   T >=  10    753/892 (84%)      T >=  50    594/892 (67%)
   T >=  25    672/892 (75%)      T >= 100    524/892 (59%)
```

**The exploit shape already exists in the corpus.** 6% of published ships have an island with only
1-3 possible 4-combinations, built by players who were not trying to farm anything. So the
threshold is not hypothetical protection.

**Recommended T = 10 to 25.** It excludes every pinnable island while leaving 84-75% of real
designs able to mint, which keeps the bottom of the ladder able to participate. Pushing T to 100
mostly excludes ordinary players without buying much, because D is doing the rate limiting.
Enumeration cost is bounded — the worst island in the whole corpus has 8228 combinations.

#### On atproto

- [ ] A ship record holds its design **inline**. Measured 2026-08-20: median 1366 bytes, p90 3183,
      max 5183, whole 892-ship corpus 1.4 MB. No blobs and no CID dedup, unlike
      `com.lopecode.bundle` (median block 7 KB, ~75 uploads per notebook, `specs/atproto.md`). The
      complete design travels on the firehose.
- [ ] **The mint must be a pure function of the replay** — drop/no-drop, which subgraph, which
      level — all seeded from `hash(result CID)`. Then loot is verifiable by re-simulation and
      cannot be forged, and the sampler must live inside the pinned engine, not in a client.
- [ ] **The shape is public, the instance is scarce.** Anyone can read your artifact and hand-build
      the same shape; it works, at base stats. Only an instance with a provenance chain back to a
      verified mint carries the +20%. Copying stays legal, so the knowledge economy and the loot
      economy do not fight.

#### What is unverified, and what it would cost

- **Per-instance stats are the real work item.** `TYPES` is a flat per-type table today
  (`corepox-engine.js:110-133`) — every Lazer in the game is `{hp, pwr, tiles, ins, outs}` and
  identical to every other. Levelling makes stats per-instance, which touches the whole simulation.
  The loot bookkeeping is the easy half.
- **Cross-platform determinism is assumed, not verified.** `Math.sin` is not bit-identical across
  JS engines. Everything above — verifiable results, verifiable loot, a serverless ladder — rests
  on it. The original used trig lookup tables; whether the rebuild does is not checked here.
- **One rule still undecided:** does a partially destroyed artifact still grant its bonus?
  Per-surviving-part is the safe default. All-or-nothing keyed to a core cell is more interesting,
  because the artifact is public and opponents can target the keystone, but it risks making
  artifacts not worth building around. Ship per-part, try keystone as a season rule.
- **A prior negative result bears on this.** The composite-as-tutorial device already shipped —
  Braitenberg 1 was handed to players precisely to teach sensor to actuator wiring — and it did not
  work. Across 492 real designs Binary appears once per fifteen components and Radar once per
  seventeen; players still built `Constant -> Engine` bricks
  (`knowledge/corepox-extracted-design.md:517`). **Artifact-as-loot is untested. Artifact-as-teaching
  has already failed once**, and leaning on it to solve onboarding would repeat that experiment.

#### Measured: is there a metagame at all? (2026-08-20) — NEGATIVE RESULT

This was the check that gates everything above. A transitive tournament has one strictly best ship
and a ladder collapses to "who has the strongest hull"; a metagame needs cycles (A beats B beats C
beats A). Reference points: fully transitive = 0% cyclic triads, coin-flip random = 25%.

`bun tools/corepox/corepox-intransitivity.ts 32 2` — 32 corpus ships spread evenly through the 502
that have >=6 parts and >=3 wires, every pair played 2 seeds x **both orientations** so a side
advantage cannot manufacture a cycle. Decisive means a win fraction outside 0.5 +/- 0.1.

```
1984 matches in 1203.6s  (606.7 ms/match)
side-A win rate across all matches: 49.3%   (50% = no positional bias)

decisive pairs        299/496 (60%)
fully decisive triads 1376
CYCLIC triads         19 (1.4%)          transitive = 0%,  random = 25%
ships beaten by nobody: 2      top win rate 79%,  bottom 2%
```

**1.4% against a 25% random baseline. The corpus matchup graph is very nearly a strict power
ordering.** Ship strength is close to a scalar, and as things stand there is almost no
rock-paper-scissors for counter-design to work with.

The harness is not the explanation: side-A wins 49.3%, so there is no positional bias. And the
thin sampling argues the same way — 4 matches per pair means noise, and noise *creates* spurious
cycles rather than hiding real ones, so 1.4% reads as an upper bound.

**What it does not say.** These are legacy designs from the original game, played on the rebuilt
engine whose constants are partly invented (see the `Ship.SUPPLY` caveat above). It measures the
rebuild's balance over old ships, not a designed metagame.

**What it changes.** Intransitivity has to be *engineered*; it cannot be assumed to emerge from
ship-vs-ship balance. The cheapest source is not balance tuning at all — it is **varying the
objective**. A ship optimised to duel is bad at escort, bad at a race, bad at mining under a
timer. That makes the encounter verb roster picked on 2026-08-19 the primary source of a
metagame rather than flavour, and the same is true of the environmental modifiers. Before any
ladder or economy is built on top, re-run this measurement *per verb* and check whether the
ordering actually differs between them. If it does not, the ladder collapses whatever the loot
system does.

**Second finding, on feasibility.** At 607 ms/match a full 892-ship round-robin is 397,386 pairs =
**~67 core-hours**. A client-side app view cannot re-simulate the whole ladder per season. Either
the engine gets much faster, the ladder samples rather than exhausts, or it needs an indexer of
the Contrail kind (`specs/atproto.md`).

- [ ] **The placement sparks are a second recovered effect, unbuilt** (found 2026-08-23 while
      colour-matching the core explosion). `fx/Placement.cs` + `FxAtlas.placement`: when a component
      is placed, `n` sparks appear on a ring of `radius` around it, converge INWARD onto points
      sampled from the component's own collider on `Ease.InCubic`, fade `clear -> white` linearly,
      and stretch on `DOScaleY(baseScaling * 10)` for the first half then back for the second. The
      component's own graphics start at `Color.clear` and fade up over `dwellTime` at the end, so
      the part assembles out of the sparks.

      Visible in `data/corepox/video/reel-CE4bDuaCGIe.mp4` at **54.6s and 55.7s**, on the build
      grid, pale green, whole run ~0.25s. The prefab's `n` / `radius` / `trailTime` / `dwellTime`
      have NOT been read yet -- only `CoreExplosion.prefab` was opened. It would sit on the same
      `World.fx` + lane-path machinery the core explosion already uses, and the board is where a
      player spends most of their time.

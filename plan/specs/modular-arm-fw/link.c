// Link board: six struts, homed against the retracted stop, following setpoints streamed by the arm controller.
#include "hal.h"
#include "proto.h"
#define EXPORT __attribute__((visibility("default")))

enum { S_UNHOMED, S_IDLE, S_FOLLOW, S_HOMING, S_FAULT };
enum { F_NONE, F_STALL, F_HOME_TIMEOUT, F_HOT };
enum { LOG_HOMED = 1, LOG_FAULT, LOG_BOOT_RESTORED, LOG_BOOT_UNHOMED, LOG_FRAME };
enum { P_ADDR, P_HOME_MA, P_MOVE_MA, P_MAX_DUTY, P_MIN_DUTY, P_STALL_MS, P_HOME_TIMEOUT_MS, P_DEADBAND, P_CONT_MA, P_HEAT_TAU_MS, P_N };
static int32_t P[P_N];
#define SLOT_S 0.01f   // a segment's length: the arm controller's slot
static float KP = 2.0f, KFF = 0.13f;   // permille per count of error; permille per count/s

typedef struct {
  uint8_t state, fault, homed;
  int32_t zero, last_count;
  float   heat;                        // the measured current squared, A^2, through a first-order lag of P_HEAT_TAU_MS
  float   target, vel, seg_s;          // counts from the stop, counts/s; seg_s: seconds of the segment still to run
  int32_t sp_pos, sp_vel;              // the last setpoint, to tell a repeat from a new segment
  int8_t  sign;                        // of the last drive, for the stall check
  uint32_t last_change_us, started_us, sp_us;   // sp_us: when the last setpoint came
} strut_t;
static strut_t S[NSTRUT];
static rx_t rx;
static uint8_t boot_mask;
static uint32_t last_tick_us;

#define MAGIC 0x41524d32u  // "ARM2"
typedef struct { uint32_t magic; int32_t pos[NSTRUT]; uint32_t sum; } saved_t;
static uint32_t checksum(const saved_t *s) {
  uint32_t h = 2166136261u; const uint8_t *p = (const uint8_t *)s;
  for (uint32_t i = 0; i < sizeof(saved_t) - 4; i++) h = (h ^ p[i]) * 16777619u;
  return h;
}
static int valid(int32_t ch) { return (uint32_t)ch < NSTRUT; }

EXPORT void fw_init(void) {
  P[P_ADDR] = 1; P[P_HOME_MA] = 420; P[P_MOVE_MA] = 1500; P[P_MAX_DUTY] = 840; P[P_MIN_DUTY] = 250;
  P[P_STALL_MS] = 20; P[P_HOME_TIMEOUT_MS] = 30000; P[P_DEADBAND] = 2;
  P[P_CONT_MA] = 375; P[P_HEAT_TAU_MS] = 60000;   // 25% of the 1.5 A stall (Pololu's continuous rule); the time constant is a guess, to be measured
  for (int i = 0; i < NSTRUT; i++) { S[i] = (strut_t){ .state = S_UNHOMED }; hal_drive(i, 0); }
  rx.n = 0; boot_mask = 0; last_tick_us = hal_now_us();
}
EXPORT void    fw_set(int32_t p, int32_t v) { if ((uint32_t)p < P_N) P[p] = v; }
EXPORT int32_t fw_get(int32_t p) { return (uint32_t)p < P_N ? P[p] : 0; }
EXPORT int32_t fw_state(int32_t ch) { return valid(ch) ? S[ch].state : -1; }
EXPORT int32_t fw_fault(int32_t ch) { return valid(ch) ? S[ch].fault : -1; }
EXPORT int32_t fw_heat_ma(int32_t ch) { return valid(ch) ? (int32_t)(__builtin_sqrtf(S[ch].heat) * 1000) : 0; }   // the RMS current the heat stands for
EXPORT int32_t fw_pos(int32_t ch) { return valid(ch) ? hal_encoder(ch) - S[ch].zero : 0; }

static void stop(int ch, uint8_t state, uint8_t fault) {
  hal_drive(ch, 0); S[ch].state = state; S[ch].fault = fault;
  if (!fault) return;
  hal_log(LOG_FAULT, ch, fault);
  // one strut down: the other five hold where they are, rather than carry the plate on to a pose the six were meant to reach together
  for (int j = 0; j < NSTRUT; j++) if (S[j].state == S_FOLLOW) { S[j].target = (float)(hal_encoder(j) - S[j].zero); S[j].vel = 0; S[j].seg_s = 0; }
}
static int any_fault(void) { for (int j = 0; j < NSTRUT; j++) if (S[j].state == S_FAULT) return 1; return 0; }
static void start(int ch, uint8_t state, int32_t ma) {
  uint32_t now = hal_now_us();
  S[ch].state = state; S[ch].fault = F_NONE; S[ch].last_count = hal_encoder(ch);
  S[ch].last_change_us = S[ch].started_us = now; hal_current_limit(ch, ma);
}
EXPORT void fw_home(int32_t mask) {
  for (int i = 0; i < NSTRUT; i++) if (mask & (1 << i)) { S[i].homed = 0; start(i, S_HOMING, P[P_HOME_MA]); }
}
// a setpoint: hold pos, moving at vel, until the next one
EXPORT void fw_follow(int32_t ch, int32_t pos, int32_t vel) {
  if (!valid(ch)) return;
  strut_t *s = &S[ch];
  if (s->state != S_IDLE && s->state != S_FOLLOW) return;   // never move an unhomed or faulted strut
  if (any_fault()) return;                                  // nor its neighbours, until a home clears the fault
  s->sp_us = hal_now_us();
  // the controller repeats a segment on every bus turn until its next slot. Only a new one restarts the target: restarted by each
  // repeat, the target stepped back to the segment's start every few ms (2026-11-10: duty 616-694 permille at constant speed, in 4 ms steps).
  if (s->state == S_FOLLOW && pos == s->sp_pos && vel == s->sp_vel) return;
  s->sp_pos = pos; s->sp_vel = vel; s->target = (float)pos; s->vel = (float)vel; s->seg_s = SLOT_S;
  if (s->state != S_FOLLOW) start(ch, S_FOLLOW, P[P_MOVE_MA]);
}

EXPORT void fw_shutdown(void) {
  saved_t sv = { .magic = MAGIC };
  for (int i = 0; i < NSTRUT; i++) { hal_drive(i, 0); sv.pos[i] = S[i].homed ? fw_pos(i) : INT32_MIN; }
  sv.sum = checksum(&sv);
  hal_flash_write(0, (const uint8_t *)&sv, sizeof sv);
}
// restores the struts saved at a clean shutdown, then invalidates the record so a later power loss cannot reuse it
EXPORT int32_t fw_boot(void) {
  fw_init();
  saved_t sv; hal_flash_read(0, (uint8_t *)&sv, sizeof sv);
  if (sv.magic != MAGIC || sv.sum != checksum(&sv)) { hal_log(LOG_BOOT_UNHOMED, 0, 0); return 0; }
  for (int i = 0; i < NSTRUT; i++) if (sv.pos[i] != INT32_MIN) {
    S[i].zero = hal_encoder(i) - sv.pos[i]; S[i].state = S_IDLE; S[i].homed = 1; boot_mask |= 1 << i;
  }
  uint32_t dead = 0; hal_flash_write(0, (const uint8_t *)&dead, 4);
  hal_log(LOG_BOOT_RESTORED, boot_mask, 0);
  return boot_mask;
}

static void reply(void) {
  st_t st; uint8_t homed = 0; uint8_t out[FR_MAX + 6];
  for (int i = 0; i < NSTRUT; i++) { st.pos[i] = fw_pos(i); st.state[i] = S[i].state; st.fault[i] = S[i].fault; homed |= S[i].homed << i; }
  hal_imu_accel(st.acc); st.boot_mask = boot_mask; st.homed_mask = homed;
  hal_bus_tx(out, fr_encode(out, (uint8_t)P[P_ADDR], C_REPLY, &st, sizeof st));
}
static void handle(const uint8_t *f) {
  if (f[1] != (uint8_t)P[P_ADDR]) return;
  const uint8_t *pl = f + 4;
  if (f[2] == C_SETPOINT && f[3] == sizeof(sp_t)) {
    sp_t sp; for (unsigned i = 0; i < sizeof sp; i++) ((uint8_t *)&sp)[i] = pl[i];
    for (int i = 0; i < NSTRUT; i++) fw_follow(i, sp.pos[i], sp.vel[i]);
  } else if (f[2] == C_HOME && f[3] == 1) fw_home(pl[0]);
  else if (f[2] == C_SHUTDOWN) fw_shutdown();
  reply();
}

EXPORT void fw_tick(void) {
  uint8_t in[FR_MAX + 6]; int n = hal_bus_rx(in, sizeof in);
  for (int k = 0; k < n; k++) if (fr_feed(&rx, in[k])) handle(rx.buf);
  uint32_t now = hal_now_us(), stall_us = (uint32_t)P[P_STALL_MS] * 1000u;
  float dt = (now - last_tick_us) * 1e-6f; last_tick_us = now;
  for (int i = 0; i < NSTRUT; i++) {
    strut_t *s = &S[i];
    int32_t c = hal_encoder(i);
    if (c != s->last_count) { s->last_count = c; s->last_change_us = now; }
    int stalled = now - s->last_change_us >= stall_us;
    // winding heat, as the mean of the current squared over about P_HEAT_TAU_MS: bursts to stall pass, a sustained current over
    // P_CONT_MA does not. Runs in every state, so a strut cools while it rests.
    { float a = hal_current_ma(i) * 1e-3f, k = dt * 1000.0f / (float)P[P_HEAT_TAU_MS], lim = P[P_CONT_MA] * 1e-3f; if (k > 1) k = 1;
      s->heat += (a * a - s->heat) * k;
      if (s->heat > lim * lim && (s->state == S_FOLLOW || s->state == S_HOMING)) { stop(i, S_FAULT, F_HOT); continue; } }
    if (s->state == S_HOMING) {
      hal_drive(i, -P[P_MAX_DUTY]);
      if (stalled) { s->zero = c; s->homed = 1; stop(i, S_IDLE, F_NONE); hal_log(LOG_HOMED, i, c); }
      else if (now - s->started_us >= (uint32_t)P[P_HOME_TIMEOUT_MS] * 1000u) stop(i, S_FAULT, F_HOME_TIMEOUT);
    } else if (s->state == S_FOLLOW) {
      // no setpoint for 50 ms (the controller faulted, or the bus is down): hold where the target is, rather than run on at the last speed
      // to a stop. 2026-11-08, jogging at 40 mm/s:
      // the tip ran on 27.5 mm in the second after an arm fault without this, 1.7 mm with it (tools/scratch/sns/case_wd.js).
      if (now - s->sp_us > 50000u) s->vel = 0;
      { float step = dt < s->seg_s ? dt : s->seg_s; s->seg_s -= step; s->target += s->vel * step; }   // to the segment's end and no further
      float err = s->target - (float)(c - s->zero);
      float duty = KFF * s->vel + KP * err, lim = (float)P[P_MAX_DUTY], mn = (float)P[P_MIN_DUTY];
      if (duty > lim) duty = lim; if (duty < -lim) duty = -lim;
      // inside the deadband the drive is off unless the speed asked is itself worth more than the minimum duty: with the deadband
      // only at zero speed, a strut asked to creep was kicked at the minimum duty one way and then the other, 0.44 A at about 40 Hz
      // on a strut moving 0.004 mm/s (2026-11-10, the elbow's link 1 while link 2 jogs)
      { float ff = KFF * s->vel; if (err > -P[P_DEADBAND] && err < P[P_DEADBAND] && ff > -mn && ff < mn) { hal_drive(i, 0); s->last_change_us = now; continue; } }
      if (duty > -mn && duty < mn) duty = duty < 0 ? -mn : mn;
      // a reversal restarts the stall window: dithering at the minimum duty through the nut's backlash leaves the encoder still for
      // 20 ms with the error past 50 counts, on a strut nothing holds (2026-11-07, a jog reversing at 10 mm/s/s)
      int8_t sg = duty < 0 ? -1 : 1; if (sg != s->sign) { s->sign = sg; s->last_change_us = now; stalled = 0; }
      hal_drive(i, (int32_t)duty);
      if (stalled && (err > 50 || err < -50)) stop(i, S_FAULT, F_STALL);   // commanded and not moving: collision, a jam, or a load over the limit
    }
  }
}

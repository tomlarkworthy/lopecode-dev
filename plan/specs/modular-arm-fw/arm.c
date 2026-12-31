// Arm controller: bus master over the links. Knows the layout, checks stored counts against the IMUs at power-up,
// plans a straight tool path or follows a streamed tool velocity, and tracks either in strut space with SNS (see below).
#include "hal.h"
#include "proto.h"
#include "kin.h"
#include "mathlite.h"
#define EXPORT __attribute__((visibility("default")))
#define MAXMOD 8
#define MAXLINK 3
#define NQ (6 * MAXLINK)

enum { M_CUBE, M_LINK, M_TOOL };
enum { A_BOOT, A_CHECK, A_HOMING, A_READY, A_MOVING, A_FAULT, A_SETTLING, A_JOG };
enum { E_NONE, E_LINK_FAULT, E_TILT_AFTER_HOME, E_IK, E_BUS, E_SETTLE };
enum { LOG_TILT = 20, LOG_HOME_LINK, LOG_IK_FAIL, LOG_BUS_TIMEOUT, LOG_ARRIVED, LOG_STATE };

typedef struct { int type, arg; float len; } mod_t;
static mod_t M[MAXMOD]; static int nm, nl;
static geo_t G; static float joinH, cubeBelow, cubeAbove, cpm, tiltTolDeg = 1.5f, vmax = 4.0f;   // mm/s a strut is planned to; under load it does less
static uint32_t settle_us;
static xf_t base;

typedef struct { st_t st; int fresh; pose_t pose; float L[6]; } linkview_t;
static linkview_t V[MAXLINK];
static int state, err, cur, waiting, homing_link = -1, home_attempted[MAXLINK], home_cmd_pending, home_acked;
static uint32_t sent_us, last_slot_us;
static int miss[MAXLINK];   // bus turns in a row a link has not answered
#define MISS_MAX 5
// multiply-adds the SNS solves took: this slot, and the most on any slot since the last read
static uint32_t ops, ops_max;
EXPORT uint32_t arm_ops_max(void) { uint32_t m = ops_max; ops_max = 0; return m; }
static rx_t rx;
static float out[64];
EXPORT float *arm_q(void);   // read by the host page: tip xyz, axis xyz, link poses ...

// plan: tool tip p0 -> p1, axis a0 -> a1, over T seconds
static float p0[3], p1[3], a0[3], a1[3], Tplan, tplan; static uint32_t t0_us; static int p2p_stuck;
static float q[NQ], q_nom[NQ];
// jdq: each strut's step on the last slot, for the acceleration bound. jsec: the secondary step's share of it. sec_c: the secondary's
// ramp, 0 to 1. sec_left: the largest strut step, mm, the secondary took last slot. sec_pull_f: the share of the nominal pull in use.
static float jdq[NQ], jsec[NQ], sec_c, sec_left, sec_pull_f = 1;

static int32_t sp_pos[MAXLINK][6], sp_vel[MAXLINK][6], sp_nx[MAXLINK][6];   // sp_nx: the last point solved, where the segment sent ends

EXPORT float *arm_out(void) { return out; }
EXPORT int32_t arm_state(void) { return state; }
EXPORT int32_t arm_error(void) { return err; }
EXPORT void arm_geo(float rb, float rp, float sepB, float sepP, float h, float Lmin, float Lmax, float cone, float baseOff, float topOff) {
  G = (geo_t){ rb, rp, sepB, sepP, h, Lmin, Lmax, cone, baseOff, topOff };
}
EXPORT void arm_join(float jh, float below, float above, float counts_per_mm) { joinH = jh; cubeBelow = below; cubeAbove = above; cpm = counts_per_mm; }
EXPORT void arm_base(float x, float y, float z, float rx, float ry, float rz) { xf_t T, R; xf_trans(&T, x, y, z); xf_rot(&R, rx, ry, rz); xf_mul(&base, &T, &R); }
EXPORT void arm_module(int32_t type, int32_t arg, float len) { if (nm < MAXMOD) { M[nm++] = (mod_t){ type, arg, len }; if (type == M_LINK) nl++; } }
EXPORT void arm_init(void) { nm = nl = 0; state = A_BOOT; err = E_NONE; cur = 0; waiting = 0; rx.n = 0; xf_id(&base); for (int i = 0; i < MAXLINK; i++) { home_attempted[i] = 0; miss[i] = 0; V[i].fresh = 0; } }

// stack forward kinematics from link poses; frames[k] = each link's top plate (IMU frame); returns the tool frame at the tip
static void stack_fk(const pose_t *poses, xf_t *tool, xf_t *tops, xf_t *joints) {
  xf_t F = base, T; int li = 0;
  for (int k = 0; k < nm; k++) {
    if (k > 0 && joinH != 0) { xf_trans(&T, 0, 0, joinH); xf_mul(&F, &F, &T); }
    if (M[k].type == M_CUBE) {
      xf_t c, turn; xf_trans(&T, 0, 0, cubeBelow); xf_mul(&c, &F, &T);
      const float d = PI_F / 2;
      switch (M[k].arg) { case 1: xf_rot(&turn, 0, d, 0); break; case 2: xf_rot(&turn, 0, -d, 0); break; case 3: xf_rot(&turn, -d, 0, 0); break; case 4: xf_rot(&turn, d, 0, 0); break; default: xf_id(&turn); }
      xf_mul(&c, &c, &turn); xf_trans(&T, 0, 0, cubeAbove); xf_mul(&F, &c, &T);
    } else if (M[k].type == M_LINK) {
      xf_t J, top; xf_trans(&T, 0, 0, G.baseOff); xf_mul(&J, &F, &T);
      if (joints) joints[li] = J;
      link_top(&G, &poses[li], &top); xf_mul(&J, &J, &top);
      if (tops) tops[li] = J;
      xf_trans(&T, 0, 0, G.topOff); xf_mul(&F, &J, &T); li++;
    } else { xf_trans(&T, 0, 0, M[k].len); xf_mul(&F, &F, &T); }
  }
  *tool = F;
}
static void tip_of(const float *qq, float tip[3], float axis[3]) {
  pose_t ps[MAXLINK]; xf_t tool;
  for (int l = 0; l < nl; l++) ps[l] = (pose_t){ qq[6 * l], qq[6 * l + 1], qq[6 * l + 2], qq[6 * l + 3] / 100, qq[6 * l + 4] / 100, qq[6 * l + 5] / 100 };
  stack_fk(ps, &tool, 0, 0);
  for (int i = 0; i < 3; i++) { tip[i] = tool.t[i]; axis[i] = tool.R[i][2]; }
}
static int q_ok(const float *qq) {
  for (int l = 0; l < nl; l++) { pose_t p = { qq[6 * l], qq[6 * l + 1], qq[6 * l + 2], qq[6 * l + 3] / 100, qq[6 * l + 4] / 100, qq[6 * l + 5] / 100 }; if (!link_ok(&G, &p)) return 0; }
  return 1;
}
// damped least squares on all link poses (rotations scaled x100); a pull toward mid-stroke acts only in the null space,
// so it never fights the tool target
static float ik_pull = 0.05f;   // null-space pull toward mid-stroke, per iteration
static int ik(const float tgt[3], const float ax[3]) {
  int n = 6 * nl; float J[6][NQ];
  for (int it = 0; it < 15; it++) {
    float tip[3], axis[3], e[6]; tip_of(q, tip, axis);
    for (int i = 0; i < 3; i++) e[i] = tgt[i] - tip[i];
    e[3] = 100 * (axis[1] * ax[2] - axis[2] * ax[1]); e[4] = 100 * (axis[2] * ax[0] - axis[0] * ax[2]); e[5] = 100 * (axis[0] * ax[1] - axis[1] * ax[0]);
    float worst = 0; for (int i = 0; i < 6; i++) if (m_abs(e[i]) > worst) worst = m_abs(e[i]);
    if (it < 15) out[48 + it] = worst; out[63] = (float)it;   // solver trace, read by the page
    if (worst < 0.005f && it > 0) return q_ok(q) ? 0 : 2;
    for (int j = 0; j < n; j++) {
      float keep = q[j], t1[3], x1[3]; q[j] = keep + 0.01f; tip_of(q, t1, x1); q[j] = keep;
      for (int i = 0; i < 3; i++) J[i][j] = (t1[i] - tip[i]) / 0.01f;
      float e1[3] = { 100 * (x1[1] * ax[2] - x1[2] * ax[1]), 100 * (x1[2] * ax[0] - x1[0] * ax[2]), 100 * (x1[0] * ax[1] - x1[1] * ax[0]) };
      for (int i = 0; i < 3; i++) J[3 + i][j] = -(e1[i] - e[3 + i]) / 0.01f;   // e = target - f(q), so J = -de/dq
    }
    // JJt + lambda, solved for the task step and for the part of the pull the task would see
    float A[36], A2[36], y[6], z[NQ], Jz[6];
    for (int a = 0; a < 6; a++) for (int b = 0; b < 6; b++) { float t = 0; for (int k = 0; k < n; k++) t += J[a][k] * J[b][k]; A[a * 6 + b] = t + (a == b ? 0.05f : 0); }
    for (int k = 0; k < 36; k++) A2[k] = A[k] - (k % 7 == 0 ? 0.05f - 1e-3f : 0);   // near-exact projection, or the pull leaks into the tool pose
    for (int a = 0; a < 6; a++) y[a] = e[a];
    if (solve(6, A, y)) return 3;
    for (int k = 0; k < n; k++) z[k] = ik_pull * (q_nom[k] - q[k]);
    for (int a = 0; a < 6; a++) { float t = 0; for (int k = 0; k < n; k++) t += J[a][k] * z[k]; Jz[a] = t; }
    if (solve(6, A2, Jz)) return 3;
    for (int k = 0; k < n; k++) { float d1 = 0, d2 = 0; for (int a = 0; a < 6; a++) { d1 += J[a][k] * y[a]; d2 += J[a][k] * Jz[a]; } q[k] += d1 + z[k] - d2; }
  }
  return 1;
}

static void send(int l, uint8_t cmd, const void *pl, uint8_t len) {
  uint8_t o[FR_MAX + 6]; hal_bus_tx(o, fr_encode(o, (uint8_t)(l + 1), cmd, pl, len)); waiting = 1; sent_us = hal_now_us();
}
static void poll_next(void) {
  int l = cur;
  if (state == A_MOVING || state == A_READY || state == A_SETTLING || state == A_JOG) {
    sp_t sp; for (int i = 0; i < 6; i++) { sp.pos[i] = sp_pos[l][i]; int32_t v = sp_vel[l][i]; sp.vel[i] = (int16_t)(v > 32767 ? 32767 : v < -32767 ? -32767 : v); }
    if (state != A_MOVING && state != A_JOG) for (int i = 0; i < 6; i++) sp.vel[i] = 0;
    send(l, C_SETPOINT, &sp, sizeof sp);
  } else if (state == A_HOMING && homing_link == l && !home_attempted[l]) { uint8_t m = 63; home_attempted[l] = 1; home_cmd_pending = 1; home_acked = 0; send(l, C_HOME, &m, 1); }
  else send(l, C_STATUS, 0, 0);
}
static void on_reply(const uint8_t *f) {
  int l = f[1] - 1; if (l < 0 || l >= nl || f[3] != sizeof(st_t)) return;
  for (unsigned i = 0; i < sizeof(st_t); i++) ((uint8_t *)&V[l].st)[i] = f[4 + i];
  V[l].fresh = 1; miss[l] = 0;
  if (home_cmd_pending && l == homing_link) { home_cmd_pending = 0; home_acked = 1; }   // the reply to the home command itself
  for (int i = 0; i < 6; i++) V[l].L[i] = G.Lmin + V[l].st.pos[i] / cpm;
  // an unhomed strut's count means nothing; a bad pose must not become the next solve's starting guess
  if (V[l].st.homed_mask != 63 || link_fk(&G, V[l].L, &V[l].pose)) { pose_t z = { 0, 0, 0, 0, 0, 0 }; V[l].pose = z; if (V[l].st.homed_mask == 63) link_fk(&G, V[l].L, &V[l].pose); }
}

// angle between this link's IMU and the gravity its own counts predict, given the IMU of the link below (the base, for link 1).
// Uses no other link's counts, so a link can be checked, and homed, alone.
static float tilt_error_deg(int l) {
  pose_t zero[MAXLINK]; xf_t tool, tops[MAXLINK], Js[MAXLINK], rel;
  for (int k = 0; k < nl; k++) zero[k] = (pose_t){ 0, 0, 0, 0, 0, 0 };
  stack_fk(zero, &tool, tops, Js);           // the frames between links are fixed, so any poses give them
  float v[3], u[3];
  if (l == 0) for (int i = 0; i < 3; i++) v[i] = Js[0].R[2][i];   // world up, in link 1's base frame
  else {
    float m[3] = { V[l - 1].st.acc[0], V[l - 1].st.acc[1], V[l - 1].st.acc[2] };
    { float mn2 = m_sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]); if (!(mn2 > 850 && mn2 < 1150)) return 180; }
    for (int i = 0; i < 3; i++) { float w = 0; for (int k = 0; k < 3; k++) w += tops[l - 1].R[i][k] * m[k]; u[i] = w; }   // to world, at zero poses
    for (int i = 0; i < 3; i++) { float w = 0; for (int k = 0; k < 3; k++) w += Js[l].R[k][i] * u[k]; v[i] = w; }        // to link l's base frame
  }
  link_top(&G, &V[l].pose, &rel);
  float g[3]; for (int i = 0; i < 3; i++) { float w = 0; for (int k = 0; k < 3; k++) w += rel.R[k][i] * v[k]; g[i] = w; }   // into its top plate
  float a[3] = { V[l].st.acc[0], V[l].st.acc[1], V[l].st.acc[2] };
  // an accelerometer that reads far from 1 g (dead, saturated, or the arm is being moved) proves nothing: all zeros gave 0/0 here,
  // which m_acos turned into 0 degrees, and any stored counts passed
  float an = m_sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), gn = m_sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
  if (!(an > 850 && an < 1150) || !(gn > 1e-3f)) return 180;
  float c = (g[0] * a[0] + g[1] * a[1] + g[2] * a[2]) / (m_sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) * m_sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]));
  return m_acos(c) * 180 / PI_F;
}
static void links_to_q(void) { for (int l = 0; l < nl; l++) { float *p = &V[l].pose.x; for (int k = 0; k < 6; k++) q[6 * l + k] = k < 3 ? p[k] : p[k] * 100; } }
static void q_to_setpoints(const float *qq, int32_t pos[MAXLINK][6]) {
  for (int l = 0; l < nl; l++) {
    pose_t p = { qq[6 * l], qq[6 * l + 1], qq[6 * l + 2], qq[6 * l + 3] / 100, qq[6 * l + 4] / 100, qq[6 * l + 5] / 100 }; float L[6];
    // clamped to the stroke: link_ok allows 0.01 mm past a stop for rounding, 12 counts, and settling wants 3
    int32_t top = (int32_t)((G.Lmax - G.Lmin) * cpm + 0.5f);
    link_ik(&G, &p, L); for (int i = 0; i < 6; i++) { int32_t c = (int32_t)((L[i] - G.Lmin) * cpm + 0.5f); pos[l][i] = c < 0 ? 0 : c > top ? top : c; }
  }
}

// boot: poll every link once, then check tilt; home the highest mismatched link alone; recheck
static int link_faults(void) {
  for (int l = 0; l < nl; l++) if (V[l].fresh) for (int i = 0; i < 6; i++) if (V[l].st.state[i] == 4) { state = A_FAULT; err = E_LINK_FAULT; hal_log(LOG_STATE, state, l); return 1; }
  return 0;
}
static void supervise(void) {
  int all = 1; for (int l = 0; l < nl; l++) all &= V[l].fresh;
  if (!all) return;
  if (link_faults()) return;
  if (state == A_HOMING) {
    if (!home_acked) return;                                                     // a reply from before the command says nothing
    for (int i = 0; i < 6; i++) if (V[homing_link].st.state[i] == 3) return;   // still homing
    state = A_CHECK;
  }
  if (state == A_BOOT || state == A_CHECK) {
    for (int l = nl - 1; l >= 0; l--) {
      float e = V[l].st.homed_mask == 63 ? tilt_error_deg(l) : 180;
      out[40 + l] = e;
      if (e > tiltTolDeg) {
        if (home_attempted[l]) { state = A_FAULT; err = E_TILT_AFTER_HOME; hal_log(LOG_TILT, l, (int32_t)(e * 100)); return; }
        homing_link = l; state = A_HOMING; hal_log(LOG_HOME_LINK, l, (int32_t)(e * 100)); return;
      }
    }
    links_to_q(); for (int j = 0; j < NQ; j++) q_nom[j] = 0;   // the solver leans toward mid-stroke, not toward the stops
    q_to_setpoints(q, sp_pos); for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { sp_vel[l][i] = 0; sp_nx[l][i] = sp_pos[l][i]; }
    state = A_READY; hal_log(LOG_STATE, state, 0);
  }
}

// the share of the path done at the share u of its time: speed ramps up over the first PATH_BLEND of the time, holds, and ramps down
// over the last. Its peak speed is 1.25 of the mean, against 1.5 for the smoothstep it replaced, so a move planned to the same strut speed is
// 17% shorter (2026-11-10). Over the same time its peak acceleration would be the smoothstep's (6.25 against 6 path lengths per
// time squared); over the shorter time it is about 1.5 times that.
#define PATH_BLEND 0.2f
static float path_s(float u) {
  const float b = PATH_BLEND, vp = 1 / (1 - b);
  return u < b ? vp * u * u / (2 * b) : u > 1 - b ? 1 - vp * (1 - u) * (1 - u) / (2 * b) : vp * (u - b / 2);
}
EXPORT int32_t arm_goto(float x, float y, float z, float ax, float ay, float az, float seconds) {
  if (state != A_READY) return 1;
  float tip[3], axis[3]; links_to_q(); tip_of(q, tip, axis);
  float n = m_sqrt(ax * ax + ay * ay + az * az);
  if (!(n > 1e-6f && n < 1e6f) || !(m_abs(x) < 1e5f) || !(m_abs(y) < 1e5f) || !(m_abs(z) < 1e5f)) return 3;   // no axis, or a value that is not a finite number
  for (int i = 0; i < 3; i++) { p0[i] = tip[i]; a0[i] = axis[i]; }
  p1[0] = x; p1[1] = y; p1[2] = z; a1[0] = ax / n; a1[1] = ay / n; a1[2] = az / n;
  // the slowest strut sets the duration: sample the path, take the steepest strut length per unit of path, x the path's peak speed over its mean (path_s)
  float keep[NQ], Lp[MAXLINK][6], steep = 0; for (int j = 0; j < NQ; j++) keep[j] = q[j];
  for (int k = 0; k <= 8; k++) {
    float s = k / 8.0f, tg[3], ag[3], an = 0, Lk[MAXLINK][6];
    for (int i = 0; i < 3; i++) { tg[i] = p0[i] + (p1[i] - p0[i]) * s; ag[i] = a0[i] + (a1[i] - a0[i]) * s; an += ag[i] * ag[i]; }
    an = m_sqrt(an); for (int i = 0; i < 3; i++) ag[i] /= an;
    // no pull toward the nominal poses here: from a pose the tracker left, the pull added strut travel the tracker does not make, and
    // a 60 mm move was planned at 7.6 s against 4.4
    ik_pull = 0; int rk = ik(tg, ag); ik_pull = 0.05f;
    if (rk) { for (int j = 0; j < NQ; j++) q[j] = keep[j]; state = A_READY; err = E_IK; hal_log(LOG_IK_FAIL, 9, k); return 2; }
    for (int l = 0; l < nl; l++) { pose_t pp = { q[6 * l], q[6 * l + 1], q[6 * l + 2], q[6 * l + 3] / 100, q[6 * l + 4] / 100, q[6 * l + 5] / 100 }; link_ik(&G, &pp, Lk[l]); }
    if (k) for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { float d = m_abs(Lk[l][i] - Lp[l][i]) * 8; if (d > steep) steep = d; }
    for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) Lp[l][i] = Lk[l][i];
  }
  for (int j = 0; j < NQ; j++) q[j] = keep[j];
  float need = 1.1f / (1 - PATH_BLEND) * steep / vmax;   // the path's peak speed over its mean, and 10% so the tracker is not at vmax: at exactly vmax the 30:1 arm lagged its plan 1.05 mm
  q_to_setpoints(q, sp_pos); for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { sp_vel[l][i] = 0; sp_nx[l][i] = sp_pos[l][i]; }
  for (int j = 0; j < NQ; j++) jdq[j] = jsec[j] = 0; sec_c = 0; p2p_stuck = 0;
  Tplan = seconds > need ? seconds : need; tplan = 0; t0_us = hal_now_us(); last_slot_us = t0_us - 10000; state = A_MOVING; err = E_NONE;
  return 0;
}
EXPORT void arm_grip(int32_t on) { hal_grip(on); }
EXPORT void arm_vmax(float mm_per_s) { vmax = mm_per_s; }
EXPORT float arm_planned_s(void) { return Tplan; }

// jog: the host streams a tip velocity (mm/s) and a tool axis; every 10 ms the commanded point moves by it, eased in,
// scaled by SNS so no strut is asked for more than vmax or past its soft stop or a joint cone, and held where nothing fits.
// A new call replaces the velocity at once, so the arm can be steered while it moves. Zero velocity for 0.2 s settles.
static float jv[3], ja[3], jcv[3], jp[3], jax[3], jw, jgain = 1, sacc = 10.0f;
#define JOG_R 100.0f      // mm of tip per radian of tool turn, for the shared acceleration limit and gain
#define JOG_WMAX 0.35f    // rad/s, about 20 deg/s
static uint32_t jog_still_us;
// strut acceleration, mm/s/s: a strut that starts or reverses faster draws near stall current, and every strut of a link starts at once
EXPORT void arm_jog_accel(float strut_mm_per_s2) { sacc = strut_mm_per_s2; }
EXPORT int32_t arm_jog(float vx, float vy, float vz, float ax, float ay, float az) {
  float n = m_sqrt(ax * ax + ay * ay + az * az); if (!(n > 1e-6f && n < 1e6f) || !(m_abs(vx) < 1e4f) || !(m_abs(vy) < 1e4f) || !(m_abs(vz) < 1e4f)) return 2;   // written so that NaN and infinity fail
  if (state == A_READY || state == A_SETTLING) {
    float tip[3], axis[3]; links_to_q(); tip_of(q, tip, axis);   // from the measured pose, as arm_goto: q may hold a test solve
    // setpoints from the same pose: from SETTLING the links may still be tens of counts from the last setpoints, and a slot allows about 48
    q_to_setpoints(q, sp_pos); for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { sp_vel[l][i] = 0; sp_nx[l][i] = sp_pos[l][i]; }
    for (int i = 0; i < 3; i++) { jp[i] = tip[i]; jax[i] = axis[i]; jcv[i] = 0; } jw = 0; jgain = 3; sec_c = 0; sec_pull_f = 1; for (int j = 0; j < NQ; j++) jdq[j] = jsec[j] = 0;   // until a step is big enough to measure it; starting at 1, a 15 deg turn on the elbow peaked at 3.9 A, at 3 it peaked at 2.2 A
    state = A_JOG; err = E_NONE; last_slot_us = hal_now_us() - 10000; jog_still_us = hal_now_us();
  }
  if (state != A_JOG) return 1;
  jv[0] = vx; jv[1] = vy; jv[2] = vz; for (int i = 0; i < 3; i++) ja[i] = (i == 0 ? ax : i == 1 ? ay : az) / n;
  return 0;
}
// the tool axis jax turned toward ja by jw * 10 ms * f, about their common normal
// atan2 of |a x b| and a.b: acos of a dot product near 1 reads about 4e-4 rad of float noise as a turn
static float ang(const float *a, const float *b) {
  float c[3] = { a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] };
  return m_atan2(m_sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
}
static float jog_angle(void) { return ang(jax, ja); }
static void jog_axis(float f, float *ax) {
  float th = jog_angle(), a = jw * 0.01f * f;
  if (f <= 0) { for (int i = 0; i < 3; i++) ax[i] = jax[i]; return; }
  if (th < 1e-4f || a >= th) { for (int i = 0; i < 3; i++) ax[i] = ja[i]; return; }
  float u[3] = { jax[1] * ja[2] - jax[2] * ja[1], jax[2] * ja[0] - jax[0] * ja[2], jax[0] * ja[1] - jax[1] * ja[0] }, un = m_sqrt(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]);
  float c = m_cos(a), sn = m_sin(a), an = 0;
  for (int i = 0; i < 3; i++) u[i] /= un;
  float w[3] = { u[1] * jax[2] - u[2] * jax[1], u[2] * jax[0] - u[0] * jax[2], u[0] * jax[1] - u[1] * jax[0] };   // u x jax, at right angles to both
  for (int i = 0; i < 3; i++) { ax[i] = jax[i] * c + w[i] * sn; an += ax[i] * ax[i]; }
  an = m_sqrt(an); for (int i = 0; i < 3; i++) ax[i] /= an;
}
// Jog and point to point track the tool with SNS, saturation in the null space, from
//   F. Flacco, A. De Luca, O. Khatib, "Prioritized multi-task motion control of redundant robots under hard joint constraints",
//   IROS 2012, Algorithms 1 and 2: https://cs.stanford.edu/groups/manips/publications/pdfs/Flacco_2012.pdf
//   and Rethink Robotics' sns_ik (Apache-2.0, commit 354be0f): https://github.com/RethinkRobotics-opensource/sns_ik
//   (sns_vel_ik_base.cpp for the loop, sns_ik_base.cpp for findScaleFactor, sns_velocity_ik.cpp for the bounds' shape).
// Here the joints are the strut lengths, so the stops are box bounds on each slot's strut step: a strut that would leave its box
// is pinned at the bound and the task is solved again on the rest; when too few are left, the whole step is scaled down.
// Added to the paper's form: joint cones as linear rows pinned the same way, a soft zone at each stop, a secondary step
// (push off stops and cones, pull toward the nominal poses) pinned the same way, and per-strut acceleration bounds in jog.
#define NT 5            // task rows: tip xyz, and the tool axis's turn about two directions at right angles to it
#define CONE_ZONE 0.02f   // cos difference, about 2 deg at a 35 deg cone
static float soft_mm = 1.0f, push_mm = 3.0f, cone_push = 2.0f;   // a strut does not go deeper than this from either stop; inside it, it may only move out
EXPORT void arm_soft(float mm, float push) { soft_mm = mm; push_mm = push; }
#define SEC_DONE_MM 0.05f
static float sec_push = 1.0f, sec_pull = 5.0f, sec_ramp = 0.02f;   // 1/s: depth into a soft zone, and a link's distance from its nominal pose, to strut speed
EXPORT void arm_sns_tune(float push, float pull, float ramp, float cone) { sec_push = push; sec_pull = pull; sec_ramp = ramp; cone_push = cone; }
static int solve_tol(int n, float *A, float *b) {   // as solve(), but a pivot small against the diagonal counts as singular
  float big = 0; for (int i = 0; i < n; i++) if (m_abs(A[i * n + i]) > big) big = m_abs(A[i * n + i]);
  for (int i = 0; i < n; i++) {
    int p = i; for (int k = i + 1; k < n; k++) if (m_abs(A[k * n + i]) > m_abs(A[p * n + i])) p = k;
    if (m_abs(A[p * n + i]) < 1e-6f * big + 1e-12f) return 1;
    if (p != i) { for (int j = 0; j < n; j++) { float t = A[i * n + j]; A[i * n + j] = A[p * n + j]; A[p * n + j] = t; } float t = b[i]; b[i] = b[p]; b[p] = t; }
    for (int k = i + 1; k < n; k++) { float f = A[k * n + i] / A[i * n + i]; for (int j = i; j < n; j++) A[k * n + j] -= f * A[i * n + j]; b[k] -= f * b[i]; }
  }
  for (int i = n - 1; i >= 0; i--) { float s = b[i]; for (int j = i + 1; j < n; j++) s -= A[i * n + j] * b[j]; b[i] = s / A[i * n + i]; }
  return 0;
}
// Rows of the constraint set: the task's NT rows, then one per pinned strut (its own step fixed), then one per pinned cone row of C.
#define NC NQ
#define NR (NT + NQ + NC)
static float rowv(float J[NT][NQ], float C[NC][NQ], int rid, int k) { return rid < NT ? J[rid][k] : rid < NT + NQ ? (float)(rid - NT == k) : C[rid - NT - NQ][k]; }
// x = A^T (A A^T)^-1 r for the rows listed: the least strut step meeting them all; 1 if they have lost rank
static int lsq(int n, float J[NT][NQ], float C[NC][NQ], const int *rows, int m, const float *r, float *x) {
  static float A[NR * NR]; float y[NR];
  for (int a = 0; a < m; a++) { y[a] = r[a]; for (int b = 0; b <= a; b++) { float t = 0; for (int k = 0; k < n; k++) t += rowv(J, C, rows[a], k) * rowv(J, C, rows[b], k); A[a * m + b] = A[b * m + a] = t + (a == b ? 1e-7f : 0); } }
  ops += (uint32_t)(m * (m + 1) / 2 * n + m * m * m / 3 + m * m + n * m);
  if (solve_tol(m, A, y)) return 1;
  for (int k = 0; k < n; k++) { float t = 0; for (int a = 0; a < m; a++) t += rowv(J, C, rows[a], k) * y[a]; x[k] = t; }
  return 0;
}
static float scale_for(float low, float upp, float a) {   // sns_ik's findScaleFactor
  if (m_abs(a) > 1e8f) return 0;
  if (a < 0 && low < 0) return a < low ? low / (a < -1e-12f ? a : -1e-12f) : 1;
  if (a > 0 && upp > 0) return upp < a ? upp / (a > 1e-12f ? a : 1e-12f) : 1;
  return 0;
}
static float scale_lower(float ga, float gb, float clo) {   // the largest s <= 1 with ga s + gb >= clo, from s = 0
  if (gb < clo - 1e-9f) return 0;
  if (ga >= 0) return 1;
  float f = (gb - clo) / -ga; return f < 1 ? f : 1;
}
// the largest s <= 1 and a strut step dq with lo <= dq <= hi, C dq >= clo, and J dq = s dx. A strut or cone row that would be
// broken is pinned at its bound and the task solved again on the rest; when too few are left, the whole step is scaled down.
// fr and cp return which struts were left free and which cone rows were pinned.
static float sns(int n, float J[NT][NQ], const float *dx, const float *lo, const float *hi, int nc, float C[NC][NQ], const float *clo, float *dq, int *fr, int *cp) {
  float pv[NQ], a[NQ], b[NQ], ra[NR], rb[NR], best = 0, bv[NQ]; int pin[NQ], bp[NQ], bc[NC], rows[NR], have = 0;
  for (int k = 0; k < n; k++) { pin[k] = 0; pv[k] = 0; } for (int c = 0; c < nc; c++) cp[c] = 0;
  for (int it = 0; it <= n + nc; it++) {
    int m = 0; for (int i = 0; i < NT; i++) { rows[m] = i; ra[m] = dx[i]; rb[m++] = 0; }
    for (int k = 0; k < n; k++) if (pin[k]) { rows[m] = NT + k; ra[m] = 0; rb[m++] = pv[k]; }
    for (int c = 0; c < nc; c++) if (cp[c]) { rows[m] = NT + NQ + c; ra[m] = 0; rb[m++] = clo[c]; }
    if (m > n || lsq(n, J, C, rows, m, ra, a) || lsq(n, J, C, rows, m, rb, b)) break;
    int bad = 0;
    for (int k = 0; k < n; k++) { dq[k] = a[k] + b[k]; if (!pin[k] && (dq[k] < lo[k] - 1e-7f || dq[k] > hi[k] + 1e-7f)) bad = 1; }
    for (int c = 0; c < nc; c++) if (!cp[c]) { float t = 0; for (int k = 0; k < n; k++) t += C[c][k] * dq[k]; if (t < clo[c] - 1e-7f) bad = 1; }
    if (!bad) { for (int k = 0; k < n; k++) fr[k] = !pin[k]; return 1; }
    float s = 1e30f; int jc = -1, cc = -1;
    for (int k = 0; k < n; k++) if (!pin[k]) { float f = scale_for(lo[k] - b[k], hi[k] - b[k], a[k]); if (f < s) { s = f; jc = k; cc = -1; } }
    for (int c = 0; c < nc; c++) if (!cp[c]) { float ga = 0, gb = 0; for (int k = 0; k < n; k++) { ga += C[c][k] * a[k]; gb += C[c][k] * b[k]; } float f = scale_lower(ga, gb, clo[c]); if (f < s) { s = f; cc = c; jc = -1; } }
    if (jc < 0 && cc < 0) break;
    if (s > best || !have) { best = s; have = 1; for (int k = 0; k < n; k++) { bv[k] = pv[k]; bp[k] = pin[k]; } for (int c = 0; c < nc; c++) bc[c] = cp[c]; }
    if (jc >= 0) { pin[jc] = 1; pv[jc] = dq[jc] > hi[jc] ? hi[jc] : lo[jc]; } else cp[cc] = 1;
  }
  if (!have || best < 1e-4f) { for (int k = 0; k < n; k++) { dq[k] = 0; fr[k] = 1; } for (int c = 0; c < nc; c++) cp[c] = 0; return 0; }
  int m = 0; for (int i = 0; i < NT; i++) { rows[m] = i; ra[m++] = best * dx[i]; }
  for (int k = 0; k < n; k++) { pin[k] = bp[k]; pv[k] = bv[k]; if (pin[k]) { rows[m] = NT + k; ra[m++] = pv[k]; } }
  for (int c = 0; c < nc; c++) { cp[c] = bc[c]; if (cp[c]) { rows[m] = NT + NQ + c; ra[m++] = clo[c]; } }
  if (lsq(n, J, C, rows, m, ra, a)) { for (int k = 0; k < n; k++) { dq[k] = 0; fr[k] = 1; } for (int c = 0; c < nc; c++) cp[c] = 0; return 0; }
  for (int k = 0; k < n; k++) { fr[k] = !pin[k]; dq[k] = a[k] < lo[k] ? lo[k] : a[k] > hi[k] ? hi[k] : a[k]; }
  return best;
}
// a secondary strut step z, projected so it moves neither the task nor a pinned strut or cone row, scaled to stay in the bounds,
// added to dq. As the task: a strut or cone row that stops it is pinned and the step projected again. Projected once, a push off
// one stop that needed another strut deeper into its zone scaled to 0, and the elbow held on a stop never moved.
static float sns_secondary(int n, float J[NT][NQ], const int *fr, int nc, float C[NC][NQ], const float *clo, const int *cp0, const float *z, const float *lo, const float *hi, float *dq) {
  float w[NQ], Az[NR], y[NQ], c = 0; int rows[NR], pin[NQ], cp[NC];
  for (int k = 0; k < n; k++) pin[k] = !fr[k]; for (int q2 = 0; q2 < nc; q2++) cp[q2] = cp0[q2];
  for (int it = 0; it < 8; it++) {
    int m = 0; for (int i = 0; i < NT; i++) rows[m++] = i;
    for (int k = 0; k < n; k++) if (pin[k]) rows[m++] = NT + k;
    for (int q2 = 0; q2 < nc; q2++) if (cp[q2]) rows[m++] = NT + NQ + q2;
    if (m >= n) { c = 0; for (int k = 0; k < n; k++) w[k] = 0; break; }
    for (int a = 0; a < m; a++) { float t = 0; for (int k = 0; k < n; k++) t += rowv(J, C, rows[a], k) * z[k]; Az[a] = t; }
    if (lsq(n, J, C, rows, m, Az, y)) { c = 0; for (int k = 0; k < n; k++) w[k] = 0; break; }
    for (int k = 0; k < n; k++) w[k] = pin[k] ? 0 : z[k] - y[k];
    int jc = -1, cc = -1; c = 1;
    for (int k = 0; k < n; k++) if (!pin[k] && m_abs(w[k]) > 1e-9f) { float f = scale_for(lo[k] - dq[k], hi[k] - dq[k], w[k]); if (f < c) { c = f; jc = k; cc = -1; } }
    for (int q2 = 0; q2 < nc; q2++) if (!cp[q2]) { float ga = 0, gb = 0; for (int k = 0; k < n; k++) { ga += C[q2][k] * w[k]; gb += C[q2][k] * dq[k]; } float f = scale_lower(ga, gb, clo[q2]); if (f < c) { c = f; cc = q2; jc = -1; } }
    if (c > 0.2f || (jc < 0 && cc < 0)) break;
    if (jc >= 0) pin[jc] = 1; else cp[cc] = 1;
  }
  // and within its own share of the acceleration (half of sacc) of its last step: unlimited, it ran the struts at vmax in the
  // null space, 5 A on the elbow and 13 mm of lag in pick and place
  float da = 0.5f * sacc * 1e-4f, cl = 0, ch = c;
  for (int k = 0; k < n; k++) if (m_abs(w[k]) > 1e-9f) {
    float a = (jsec[k] - da) / w[k], b = (jsec[k] + da) / w[k]; if (a > b) { float t = a; a = b; b = t; }
    if (a > cl) cl = a; if (b < ch) ch = b; }
  c = cl <= ch ? ch : 0;
  sec_left = 0; for (int k = 0; k < n; k++) { jsec[k] = c * w[k]; dq[k] += jsec[k]; if (m_abs(jsec[k]) > sec_left) sec_left = m_abs(jsec[k]); }
  return c;
}
static void link_cone_margins(const pose_t *p, float *m) {
  float a[6][3], b[6][3]; xf_t top; link_legs(&G, p, a, b); link_top(&G, p, &top);
  float nn[3] = { top.R[0][2], top.R[1][2], top.R[2][2] }, cc = m_cos(G.cone);
  for (int i = 0; i < 6; i++) { float d[3] = { b[i][0] - a[i][0], b[i][1] - a[i][1], b[i][2] - a[i][2] }, L = m_sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    float u = d[2] / L - cc, v = (d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]) / L - cc; m[i] = u < v ? u : v; }
}
static void cone_margins(const float *qq, float *m) {
  for (int l = 0; l < nl; l++) { pose_t p = { qq[6 * l], qq[6 * l + 1], qq[6 * l + 2], qq[6 * l + 3] / 100, qq[6 * l + 4] / 100, qq[6 * l + 5] / 100 }; link_cone_margins(&p, m + 6 * l); }
}
// at pose qq: strut lengths Lc, each link's d(pose)/d(lengths) Mi, and the task Jacobian over strut lengths J.
// Task rows: tip (mm) and JOG_R x the axis's change along b1 and b2, which are at right angles to the axis and to each other.
static int strut_jacobian(const float *qq, const float *b1, const float *b2, float J[NT][NQ], float *Lc, float Mi[MAXLINK][36], float Mo[MAXLINK][36], float Jq[NT][NQ]) {
  float qd[NQ], tip[3], axis[3]; int n = 6 * nl;
  for (int j = 0; j < n; j++) qd[j] = qq[j];
  tip_of(qd, tip, axis);
  for (int j = 0; j < n; j++) {
    float keep = qd[j], t1[3], x1[3]; qd[j] = keep + 0.01f; tip_of(qd, t1, x1); qd[j] = keep;
    for (int i = 0; i < 3; i++) Jq[i][j] = (t1[i] - tip[i]) / 0.01f;
    float d[3] = { x1[0] - axis[0], x1[1] - axis[1], x1[2] - axis[2] };
    Jq[3][j] = JOG_R * (d[0] * b1[0] + d[1] * b1[1] + d[2] * b1[2]) / 0.01f; Jq[4][j] = JOG_R * (d[0] * b2[0] + d[1] * b2[1] + d[2] * b2[2]) / 0.01f;
  }
  for (int l = 0; l < nl; l++) {
    pose_t p = { qq[6 * l], qq[6 * l + 1], qq[6 * l + 2], qq[6 * l + 3] / 100, qq[6 * l + 4] / 100, qq[6 * l + 5] / 100 }; float L0[6], M[36];
    link_ik(&G, &p, L0); for (int i = 0; i < 6; i++) Lc[6 * l + i] = L0[i];
    for (int k = 0; k < 6; k++) { pose_t pp = p; float *v = &pp.x, L1[6]; v[k] += k < 3 ? 0.01f : 1e-4f; link_ik(&G, &pp, L1); for (int i = 0; i < 6; i++) M[i * 6 + k] = (L1[i] - L0[i]) / 0.01f; }
    for (int k = 0; k < 36; k++) Mo[l][k] = M[k];
    for (int c = 0; c < 6; c++) { float A[36], e[6]; for (int k = 0; k < 36; k++) A[k] = M[k]; for (int i = 0; i < 6; i++) e[i] = i == c; if (solve(6, A, e)) return 1; for (int k = 0; k < 6; k++) Mi[l][k * 6 + c] = e[k]; }
    for (int i = 0; i < NT; i++) for (int c = 0; c < 6; c++) { float t = 0; for (int k = 0; k < 6; k++) t += Jq[i][6 * l + k] * Mi[l][k * 6 + c]; J[i][6 * l + c] = t; }
  }
  return 0;
}
// each strut's step bounds for one slot of dt seconds: vmax, and a soft stop soft_mm from each end approached on a braking curve.
// Inside the soft zone a strut may move out but not deeper. pos[k] says the position bound is the tighter one.
static void strut_bounds(int n, const float *Lc, float dt, float *lo, float *hi, int *pos) {
  float v = vmax * dt, lo_s = G.Lmin + soft_mm, hi_s = G.Lmax - soft_mm;
  for (int k = 0; k < n; k++) {
    float dl = Lc[k] - lo_s, du = hi_s - Lc[k];
    float bl = dl <= 0 ? 0 : m_sqrt(2 * sacc * dl) * dt, bu = du <= 0 ? 0 : m_sqrt(2 * sacc * du) * dt;
    if (dl > 0 && dl < bl) bl = dl; if (du > 0 && du < bu) bu = du;
    lo[k] = -(bl < v ? bl : v); hi[k] = bu < v ? bu : v; pos[k] = bl < v || bu < v;
  }
}
static void axis_basis(const float *a, float *b1, float *b2) {
  float r[3] = { 1, 0, 0 }; if (m_abs(a[0]) > 0.8f) { r[0] = 0; r[1] = 1; }
  float d = r[0] * a[0] + r[1] * a[1] + r[2] * a[2], n = 0;
  for (int i = 0; i < 3; i++) { b1[i] = r[i] - d * a[i]; n += b1[i] * b1[i]; }
  n = m_sqrt(n); for (int i = 0; i < 3; i++) b1[i] /= n;
  b2[0] = a[1] * b1[2] - a[2] * b1[1]; b2[1] = a[2] * b1[0] - a[0] * b1[2]; b2[2] = a[0] * b1[1] - a[1] * b1[0];
}
// one 10 ms slot of tracking in strut space, shared by jog and point to point: prepare (Jacobian, bounds), solve for a target
// tip and axis, then commit (secondary step, cones, setpoints)
static struct { int n, nc, cp[NC]; float tip[3], axis[3], b1[3], b2[3], J[NT][NQ], Lc[NQ], Mi[MAXLINK][36], M[MAXLINK][36], Jq[NT][NQ], lo[NQ], hi[NQ], lov[NQ], hiv[NQ], m0[NQ], C[NC][NQ], clo[NC]; int pos[NQ]; } TK;
static int track_prep(int accel) {
  int n = TK.n = 6 * nl;
  tip_of(q, TK.tip, TK.axis); axis_basis(TK.axis, TK.b1, TK.b2);
  if (strut_jacobian(q, TK.b1, TK.b2, TK.J, TK.Lc, TK.Mi, TK.M, TK.Jq)) return 1;
  strut_bounds(n, TK.Lc, 0.01f, TK.lov, TK.hiv, TK.pos);
  // and each strut's change of speed within sacc: a strut pinned at a bound changes the others' share of the step at once,
  // and without this the elbow drew 3.4 A (5.5 A with the secondary step) where 3 is the limit. The stops win where both cannot hold.
  float da = sacc * 0.01f * 0.01f;
  for (int j = 0; j < n; j++) {
    float lo = TK.lov[j], hi = TK.hiv[j], a = jdq[j] - da, b = jdq[j] + da;
    if (a > hi) a = b = hi; else if (b < lo) a = b = lo;
    TK.lo[j] = !accel ? lo : a > lo ? a : lo; TK.hi[j] = !accel ? hi : b < hi ? b : hi;
  }
  // a joint within CONE_ZONE of its cone becomes a constraint row: its margin's gradient over that link's strut lengths, and how
  // much the margin may fall this slot (half of what is left; past it, it must come back by half). 2026-11-07: with the cones only checked after the
  // solve, the stack held at 24.9 deg of 26 refused 2932 steps in a row toward a target it could reach.
  cone_margins(q, TK.m0); TK.nc = 0;
  for (int l = 0; l < nl; l++) {
    int near = 0; for (int i = 0; i < 6; i++) if (TK.m0[6 * l + i] < CONE_ZONE) near = 1;
    if (!near) continue;
    pose_t p = { q[6 * l], q[6 * l + 1], q[6 * l + 2], q[6 * l + 3] / 100, q[6 * l + 4] / 100, q[6 * l + 5] / 100 }; float D[6][6];
    for (int k = 0; k < 6; k++) { pose_t pp = p; float *v = &pp.x, m1[6]; v[k] += k < 3 ? 0.01f : 1e-4f; link_cone_margins(&pp, m1); for (int i = 0; i < 6; i++) D[i][k] = (m1[i] - TK.m0[6 * l + i]) / 0.01f; }
    for (int i = 0; i < 6 && TK.nc < NC; i++) if (TK.m0[6 * l + i] < CONE_ZONE) {
      float *g = TK.C[TK.nc]; for (int k = 0; k < n; k++) g[k] = 0;
      for (int c = 0; c < 6; c++) { float t = 0; for (int k = 0; k < 6; k++) t += D[i][k] * TK.Mi[l][k * 6 + c]; g[6 * l + c] = t; }
      float m = TK.m0[6 * l + i]; TK.clo[TK.nc++] = m > 0 ? -0.5f * m : -0.5f * m < 0.002f ? -0.5f * m : 0.002f;   // past it: half back each slot
    }
  }
  return 0;
}
// the step toward tip tgt and axis axt from the solver's pose; the scale s of it that fits, 0 if none
static float track_solve(const float *tgt, const float *axt, float *dq, int *fr, int *accel) {
  float dx[NT], d[3] = { axt[0] - TK.axis[0], axt[1] - TK.axis[1], axt[2] - TK.axis[2] };
  for (int i = 0; i < 3; i++) dx[i] = tgt[i] - TK.tip[i];
  dx[3] = JOG_R * (d[0] * TK.b1[0] + d[1] * TK.b1[1] + d[2] * TK.b1[2]); dx[4] = JOG_R * (d[0] * TK.b2[0] + d[1] * TK.b2[1] + d[2] * TK.b2[2]);
  float s = sns(TK.n, TK.J, dx, TK.lo, TK.hi, TK.nc, TK.C, TK.clo, dq, fr, TK.cp); *accel = 1;
  if (s <= 0) { s = sns(TK.n, TK.J, dx, TK.lov, TK.hiv, TK.nc, TK.C, TK.clo, dq, fr, TK.cp); *accel = 0; }   // the stops and vmax only: the task kept, a jolt allowed
  return s;
}
// held at a stop: nothing fitted, or the step was scaled down by a strut pinned at a position bound (not by vmax)
static int track_held(float s, const int *fr) {
  if (s <= 0) return 1;
  if (s < 1) for (int j = 0; j < TK.n; j++) if (!fr[j] && TK.pos[j]) return 1;
  return 0;
}
// adds the secondary step, moves q and the setpoints; 1 if the step would leave a joint cone (nothing moved)
static int track_commit(float *dq, const int *fr, int accel, float *smax) {
  int n = TK.n; float z[NQ], *lo = TK.lov, *hi = TK.hiv; (void)accel;   // vmax and the stops only: inside the acceleration box the main step leaves it nothing
  // the secondary step: struts in a soft zone pushed out of it, the rest pulled toward each link's nominal pose
  // the push starts push_mm from a stop, outside the soft zone, so a strut is moved off before it is pinned at the zone's edge
  float lo_s = G.Lmin + push_mm, hi_s = G.Lmax - push_mm;
  sec_c = sec_c + sec_ramp < 1 ? sec_c + sec_ramp : 1;
  // the pull is toward each link's nominal pose (untilted, mid-stroke), as ik() pulls: pulled toward mid-stroke length instead, the
  // two links of a stack tilted against each other and the backlash put the true tip 0.24-0.39 mm off a target the controller held
  // to 0.01 mm (2026-11-07, against 0.15-0.17 mm with ik())
  // Projected off the task in pose space first, where ik() measures it (rotations x100): projected only in strut lengths, the pull
  // left the links tilted and the tip 0.10-0.29 mm off
  { float zq[NQ], A[NT * NT], y[NT];
    for (int j = 0; j < n; j++) zq[j] = q_nom[j] - q[j];
    for (int a = 0; a < NT; a++) { float t = 0; for (int k = 0; k < n; k++) t += TK.Jq[a][k] * zq[k]; y[a] = t;
      for (int b = 0; b < NT; b++) { float u = 0; for (int k = 0; k < n; k++) u += TK.Jq[a][k] * TK.Jq[b][k]; A[a * NT + b] = u + (a == b ? 1e-7f : 0); } }
    if (solve_tol(NT, A, y)) for (int a = 0; a < NT; a++) y[a] = 0;
    for (int k = 0; k < n; k++) { float t = 0; for (int a = 0; a < NT; a++) t += TK.Jq[a][k] * y[a]; zq[k] -= t; }
    for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { float t = 0; for (int k = 0; k < 6; k++) t += TK.M[l][i * 6 + k] * zq[6 * l + k]; z[6 * l + i] = sec_pull * sec_pull_f * t; } }
  for (int j = 0; j < n; j++) { float L = TK.Lc[j]; z[j] = sec_c * 0.01f * (L < lo_s ? (lo_s - L) * sec_push : L > hi_s ? (hi_s - L) * sec_push : z[j]); }
  // a joint within CONE_ZONE of its cone is pushed off it along its row, as a strut is off a stop
  { float m0c[NC]; int c = 0;
    for (int j = 0; j < n && c < TK.nc; j++) if (TK.m0[j] < CONE_ZONE) m0c[c++] = TK.m0[j];
    for (c = 0; c < TK.nc; c++) { float *g = TK.C[c], gg = 1e-12f; for (int k = 0; k < n; k++) gg += g[k] * g[k];
      float f = sec_c * 0.01f * cone_push * (CONE_ZONE - m0c[c]) / gg; for (int k = 0; k < n; k++) z[k] += f * g[k]; } }
  float dq1[NQ]; for (int j = 0; j < n; j++) dq1[j] = dq[j];
  sns_secondary(n, TK.J, fr, TK.nc, TK.C, TK.clo, TK.cp, z, lo, hi, dq);
  // a step is refused only if it takes a joint further past its cone: refusing any step that ends past one held a pose already
  // past it for good. Refused, the secondary step alone is tried.
  float qn[NQ], m1[NQ], *m0 = TK.m0; int ok = 0;
  for (int pass = 0; pass < 2 && !ok; pass++) {
    if (pass) for (int j = 0; j < n; j++) { dq[j] -= dq1[j]; dq1[j] = 0; }
    for (int j = 0; j < NQ; j++) qn[j] = q[j];
    for (int l = 0; l < nl; l++) for (int k = 0; k < 6; k++) { float t = 0; for (int c = 0; c < 6; c++) t += TK.Mi[l][k * 6 + c] * dq[6 * l + c]; qn[6 * l + k] += t; }
    cone_margins(qn, m1); ok = 1; for (int j = 0; j < n; j++) if (m1[j] < 0 && m1[j] < m0[j] - 1e-5f) ok = 0;
  }
  if (!ok) return 1;
  int32_t pn[MAXLINK][6]; q_to_setpoints(qn, pn); *smax = 0;
  for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) {
    // the links get the segment from the last point solved to this one, so they arrive at each point rather than extrapolate past
    // it: sent from the new point with the speed that reached it, a stop overshot and came back through the nut's backlash, and the
    // true tip ended 0.24-0.39 mm off where the controller held it to 0.01 mm (2026-11-07)
    float d = m_abs((float)(pn[l][i] - sp_nx[l][i])) / cpm; if (d > *smax) *smax = d;
    sp_pos[l][i] = sp_nx[l][i]; sp_vel[l][i] = (int32_t)((pn[l][i] - sp_nx[l][i]) / 0.01f); sp_nx[l][i] = pn[l][i];
  }
  for (int j = 0; j < NQ; j++) q[j] = qn[j];
  for (int j = 0; j < n; j++) jdq[j] = dq1[j];
  return 0;
}
static void track_hold(void) { for (int j = 0; j < NQ; j++) jdq[j] = jsec[j] = 0; for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { sp_vel[l][i] = 0; sp_pos[l][i] = sp_nx[l][i]; } }

static void jog_slot(uint32_t now) {
  if (now - last_slot_us < 10000) return;
  last_slot_us = now; ops = 0;
  int r = 0;
  float th = jog_angle(), wd = 4 * th < JOG_WMAX ? 4 * th : JOG_WMAX, dw = JOG_R * (wd - jw);
  float dv[3], dn = dw * dw; for (int i = 0; i < 3; i++) { dv[i] = jv[i] - jcv[i]; dn += dv[i] * dv[i]; }
  // strut acceleration limit as a tip one: divided by the fastest strut's speed per unit of tip speed, measured on the last slot
  float tacc = sacc / jgain; dn = m_sqrt(dn); float k = dn > tacc * 0.01f ? tacc * 0.01f / dn : 1;
  for (int i = 0; i < 3; i++) jcv[i] += dv[i] * k;
  jw += (wd - jw) * k;
  float dq[NQ], tgt[3], axf[3], s = 0, tf = 1, smax; int fr[NQ], acc = 1;
  if (track_prep(1)) { r = 3; goto hold; }
  // closed loop on the commanded tip and axis: the step is to where they are going, from where the solver's pose is
  for (int i = 0; i < 3; i++) tgt[i] = jp[i] + jcv[i] * 0.01f;
  for (int pass = 0; pass < 2; pass++) {
    tf = pass ? 0 : 1; jog_axis(tf, axf);
    s = track_solve(tgt, axf, dq, fr, &acc);
    // a turn that cannot go on must not stop the tip: held at a stop, the rest of a turn can need a strut past it while the tip
    // can still move. Tried also when the turn asked is tiny: the host's axis and the solver's differ by sag and backlash, and at
    // home no strut can shorten to turn by that.
    if (s > 0.05f) break;
  }
  r = track_held(s, fr) || (tf == 0 && jog_angle() > 1e-3f) ? 2 : 0;
  // held, the null-space step still runs: it is what moves the rest of the arm off a stop the task is pinned against.
  // 2026-11-07: the elbow, tool tilted 26 deg and held 36 mm down, stayed there for good without it.
  if (s <= 0) { s = 0; for (int j = 0; j < NQ; j++) { dq[j] = 0; fr[j] = 1; } jw = 0; for (int i = 0; i < 3; i++) jcv[i] = 0; }
  if (track_commit(dq, fr, acc, &smax)) { r = 2; goto hold; }
  {
    float ax2[3]; jog_axis(s * tf, ax2);
    float step = JOG_R * ang(ax2, jax); step *= step; for (int i = 0; i < 3; i++) step += jcv[i] * 0.01f * s * jcv[i] * 0.01f * s; step = m_sqrt(step);
    if (step > 0.02f) { float gn = smax / step; jgain = gn < 0.05f ? 0.05f : gn; }   // over 0.02 mm a slot the counts outweigh the jitter
    for (int i = 0; i < 3; i++) { jp[i] += jcv[i] * 0.01f * s; jax[i] = ax2[i]; jcv[i] *= s; } jw *= s * tf;
  }
  out[33] = (float)r; out[34] = s;
  goto done;
hold:
  track_hold(); out[33] = (float)r; out[34] = 0; jw = 0; for (int i = 0; i < 3; i++) jcv[i] = 0;
done:
  for (int i = 0; i < 3; i++) out[30 + i] = jp[i];
  { float a = m_sqrt(jcv[0] * jcv[0] + jcv[1] * jcv[1] + jcv[2] * jcv[2]), b = m_sqrt(jv[0] * jv[0] + jv[1] * jv[1] + jv[2] * jv[2]); out[35] = b > 0 ? a / b : 1; }   // tip speed got, over asked
  float v2 = jv[0] * jv[0] + jv[1] * jv[1] + jv[2] * jv[2], c2 = jcv[0] * jcv[0] + jcv[1] * jcv[1] + jcv[2] * jcv[2];
  // a turn still under way keeps the jog alive, unless it was held this slot (r): a turn the arm cannot make would never end
  if (v2 > 0 || c2 > 0.01f || (!r && (jog_angle() > 1e-3f || jw > 1e-3f))) jog_still_us = now;
  else if (now - jog_still_us > 200000) { track_hold(); state = A_SETTLING; settle_us = now; t0_us = now; }
}

// every 10 ms while moving: the next sample of the path, tracked as a jog slot is. The path's clock advances by the
// scale that fitted, so a strut at vmax or at a stop slows the move rather than faulting it; a second with no progress ends it.
static void plan_slot(uint32_t now) {
  if (now - last_slot_us < 10000) return;
  last_slot_us = now; ops = 0;
  // aimed a slot further on: the links get each segment a slot after it is solved
  float u = (tplan + 0.02f) / Tplan; if (u > 1) u = 1;
  float sm = path_s(u), tgt[3], ax[3], an = 0, dq[NQ], s = 0, smax; int fr[NQ], acc = 1, r = 0;
  for (int i = 0; i < 3; i++) { tgt[i] = p0[i] + (p1[i] - p0[i]) * sm; ax[i] = a0[i] + (a1[i] - a0[i]) * sm; an += ax[i] * ax[i]; }
  an = m_sqrt(an); for (int i = 0; i < 3; i++) ax[i] /= an;
  // no acceleration box: the path's speed ramps already (path_s), and with the box the 30:1 arm lagged its plan by 1.8 mm
  // the pull toward the nominal poses at a fifth while the path runs, in full once it is done: at full strength throughout it took
  // strut speed the move needed (planned 6.2 s against 5.0 s, lag 0.87 mm against 0.51 mm on a 60 mm move)
  sec_pull_f = tplan >= Tplan ? 1 : 0.2f;
  if (track_prep(0)) r = 3;
  else { s = track_solve(tgt, ax, dq, fr, &acc); r = track_held(s, fr) ? 2 : 0; if (s <= 0) { s = 0; for (int j = 0; j < NQ; j++) { dq[j] = 0; fr[j] = 1; } } if (track_commit(dq, fr, acc, &smax)) { s = -1; r = 2; } }
  if (s < 0) { track_hold(); s = 0; }
  out[33] = (float)r; out[34] = s;
  tplan += 0.01f * s; if (tplan > Tplan) tplan = Tplan;
  p2p_stuck = s < 0.01f ? p2p_stuck + 1 : 0;
  float e = 0; for (int i = 0; i < 3; i++) e += (p1[i] - TK.tip[i]) * (p1[i] - TK.tip[i]);
  // arrived also waits for the pull toward the nominal poses to settle, as the step it still takes (at most 1.5 s more; a push
  // against a stop that cannot go on takes none): ended where the path ended, the links
  // stayed tilted and the true tip was 0.24-0.39 mm off after a 15 mm descent, against 0.16 mm once the pull had done
  int over = now - t0_us > (uint32_t)(Tplan * 1e6f) + 1500000u;
  int arrived = tplan >= Tplan && e < 0.01f * 0.01f && (sec_left * 100 / (sec_pull > 0 ? sec_pull : 1) < SEC_DONE_MM || over);
  if (arrived || p2p_stuck > 100 || (tplan >= Tplan && now - t0_us > (uint32_t)(Tplan * 1e6f) + 3000000u)) {
    if (!arrived) { err = E_IK; hal_log(LOG_IK_FAIL, r, (int32_t)(tplan / Tplan * 1000)); }
    track_hold(); state = A_SETTLING; settle_us = now;
  }
}

EXPORT void arm_tick(void) {
  uint32_t now = hal_now_us();
  uint8_t in[FR_MAX + 6]; int n = hal_bus_rx(in, sizeof in);
  for (int k = 0; k < n; k++) if (fr_feed(&rx, in[k]) && rx.buf[2] == C_REPLY) { on_reply(rx.buf); waiting = 0; cur = (cur + 1) % nl; }
  if (waiting && now - sent_us > 3000) {
    hal_log(LOG_BUS_TIMEOUT, cur, 0); waiting = 0;
    // a link that stays silent: its last counts are no longer where it is, so nothing may be planned or called settled on them
    // Not at boot: a link that powers up after the controller is waited for, as before.
    if (++miss[cur] >= MISS_MAX && state != A_FAULT && state != A_BOOT) { V[cur].fresh = 0; state = A_FAULT; err = E_BUS; hal_log(LOG_STATE, state, err); }
    cur = (cur + 1) % nl;
  }
  if (state != A_FAULT) {
    if (state == A_MOVING) plan_slot(now);
    if (state == A_JOG) jog_slot(now);
    if (ops > ops_max) ops_max = ops;
    if (state == A_SETTLING) {   // arrived when every strut reports within 3 counts of its last setpoint
      int done = 1; for (int l = 0; l < nl; l++) for (int i = 0; i < 6; i++) { int32_t d = V[l].st.pos[i] - sp_pos[l][i]; if (d > 3 || d < -3) done = 0; }
      if (done) { state = A_READY; hal_log(LOG_ARRIVED, (int32_t)((now - t0_us) / 1000), 0); }
      else if (now - settle_us > 3000000) { state = A_FAULT; err = E_SETTLE; hal_log(LOG_STATE, state, err); }
    }
    if (state != A_MOVING && state != A_SETTLING && state != A_JOG && state != A_FAULT) supervise();
    else if (state != A_FAULT) link_faults();   // a jog has no time bound, so a strut fault must stop it
    if (!waiting && nl) poll_next();
  }
  float tip[3], axis[3], qm[NQ];   // the measured tip, without touching q (the solver's warm start)
  for (int l = 0; l < nl; l++) { float *p = &V[l].pose.x; for (int k = 0; k < 6; k++) qm[6 * l + k] = k < 3 ? p[k] : p[k] * 100; }
  tip_of(qm, tip, axis);
  for (int i = 0; i < 3; i++) { out[i] = tip[i]; out[3 + i] = axis[i]; }
  for (int l = 0; l < nl; l++) { float *p = &V[l].pose.x; for (int k = 0; k < 6; k++) out[6 + 6 * l + k] = p[k]; }
}

// test hooks: solve from the current q without moving anything
EXPORT int32_t arm_ik_test(float x, float y, float z, float ax, float ay, float az) { float t[3] = { x, y, z }, a[3] = { ax, ay, az }; links_to_q(); return ik(t, a); }
EXPORT float *arm_q(void) { return q; }

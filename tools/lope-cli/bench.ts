#!/usr/bin/env bun
// Median wall time of each arm over N runs. bun tools/lope-cli/bench.ts [N]
const N = Number(process.argv[2] ?? 10);
const S = "tools/scratch/lope-cli";
const NB = "lopebooks/notebooks/@tomlarkworthy_code-metrics.html";
const arms: Record<string, string[]> = {
  "node": ["node", `${S}/build-node/main.mjs`],
  "bun --compile": [`${S}/build-bun/lope-bun`],
  "quickjs native": [`${S}/build-native/lope-qjs`],
  "quickjs rust": [`${S}/rust-target/release/lope-cli-rust`],
  "quickjs cosmo (via sh)": ["sh", `${S}/build-cosmo/lope-qjs.com`],
};
const floors: Record<string, string[]> = {
  "node": ["node", "-e", "0"],
  "bun --compile": ["bun", "-e", "0"],
  "quickjs native": [`${S}/dl-quickjs/quickjs-2025-09-13/qjs`, "-e", "0"],
};
const cases: Record<string, string[]> = { workload: [NB, "@tomlarkworthy/code-metrics"], "boot, then error": ["missing.html", "@x/y"] };
const med = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const time = (cmd: string[]) => {
  const xs: number[] = [];
  for (let i = 0; i < N; i++) { const t = performance.now(); Bun.spawnSync(cmd, { env: { ...process.env, LOPE_CLI_NOTEBOOK: `${S}/lope-cli.html` } }); xs.push(performance.now() - t); }
  return med(xs).toFixed(0).padStart(6) + " ms";
};
console.log(`date ${new Date().toISOString()}  N=${N}  ${process.platform}-${process.arch}`);
for (const [arm, cmd] of Object.entries(arms)) {
  const row = Object.entries(cases).map(([c, a]) => `${c} ${time([...cmd, ...a])}`);
  console.log(arm.padEnd(24), row.join("   "), floors[arm] ? `   engine start ${time(floors[arm])}` : "");
}

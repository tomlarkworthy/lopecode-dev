const A = "234567abcdefghijklmnopqrstuvwxyz";
export function tidTime(t: string): string {
  let n = 0n;
  for (const c of t) n = n * 32n + BigInt(A.indexOf(c));
  return new Date(Number((n >> 10n) / 1000n)).toISOString();
}
if (import.meta.main) for (const t of process.argv.slice(2)) console.log(t, tidTime(t));

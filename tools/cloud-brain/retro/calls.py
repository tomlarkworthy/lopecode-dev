import json,subprocess,sys,os,time,collections,datetime
# calls.py   the Services line's reads of core.calls (metric.query), from the repository root, BRAIN_BASE=cb4.
# Usage: S=<scratch dir> python3 tools/cloud-brain/retro/calls.py [--until MS]   writes $S/calls_*.json, prints the tables.
# metric.query takes since and until in ms (not from/to: 400) and a step of whole seconds, at least a sixtieth of the span
# (400 below it); its dimensions are worker, method, status, caller (caller since 2026-12-05 14:32). Read with RETRO_AS's
# token (the retro's since 2026-12-05, a rule.put on its name retro-3e8c) or the owner's session. Retro 2026-12-06.
S=os.environ["S"]; WHO=["--as",os.environ["RETRO_AS"]] if os.environ.get("RETRO_AS") else ["--owner"]
until=int(sys.argv[sys.argv.index("--until")+1]) if "--until" in sys.argv else int(time.time())//60*60000
D=86400000
def q(name,**p):
    qs="&".join(f"{k}={v}" for k,v in {"metric":"core.calls",**p}.items())
    r=subprocess.run(["bun","tools/cloud-brain/brain.ts","curl",f"/xrpc/com.lopecode.brain.metric.query?{qs}",*WHO],capture_output=True,text=True,timeout=180)
    try: d=json.loads(r.stdout)
    except Exception: sys.exit(f"calls.py: {name}: no JSON: {r.stdout[:200]} {r.stderr[-200:]}")
    if "series" not in d: sys.exit(f"calls.py: {name}: {d.get('error')}: {d.get('message','')}")
    json.dump(d,open(f"{S}/calls_{name}.json","w")); return d
day=lambda t: datetime.datetime.fromtimestamp(t/1000,datetime.UTC).strftime("%m-%d")
w=q("7d",by="worker,method,status",since=until-7*D,until=until,step=D)
st=collections.Counter(); st24=collections.Counter(); byday=collections.Counter(); m=collections.defaultdict(lambda:[0,0,0]); bad=collections.Counter()
for r in w["series"]:
    st[r["status"]]+=r["n"]; byday[day(r["t"])]+=r["n"]
    if r["t"]>=until-D: st24[r["status"]]+=r["n"]
    a=m[r["method"]]; a[0]+=r["n"]; a[1]+=r["sum"]; a[2]=max(a[2],r["max"])
    if r["status"]>=500: bad[(r["worker"],r["method"],r["status"])]+=r["n"]
for name,c in (("7d",st),("24h",st24)):
    n=sum(c.values()); no=sum(v for k,v in c.items() if not 200<=k<300)
    print(f"{name}: calls {n}, not 2xx {no} ({100*no/max(n,1):.2f} %), 5xx {sum(v for k,v in c.items() if k>=500)}; by status {dict(sorted(c.items()))}")
print("calls by 24 h from until-7 d (not UTC days):",dict(sorted(byday.items())),"| sampled",w.get("sampled"))
print("5xx, 7d, by worker, method, status:"); [print(f"  {v:6} {k}") for k,v in bad.most_common(10)]
# brain-core's (unknown) 501s, about 250 a day all week, were 214 of 220 from anonymous callers on 12-06: XRPC's answer to an
# unknown method, not a fault of the Brain's own callers (retro 2026-12-07). So the 5xx of 24 h by caller too.
c=q("5xx24h",by="worker,method,status,caller",since=until-D,until=until,step=D); b5=collections.Counter()
for r in c["series"]:
    if r["status"]>=500: b5[(r["worker"],r["method"],r["status"],r.get("caller") or "")]+=r["n"]
print("5xx, 24h, by worker, method, status, caller:"); [print(f"  {v:6} {k}") for k,v in b5.most_common(10)]
# 1,204 delegation.create 400s from the loop's own token (caller owner), 10:25 to 13:45 on 12-06, were seen by no one: a 4xx of
# the Brain's own callers is a loop that retries what is refused (retro 2026-12-07). Anonymous callers are left out.
b4=collections.Counter()
for r in c["series"]:
    if 400<=r["status"]<500 and (r.get("caller") or "")!="anonymous": b4[(r["worker"],r["method"],r["status"],r.get("caller") or "")]+=r["n"]
print("4xx, 24h, of callers that are not anonymous:"); [print(f"  {v:6} {k}") for k,v in b4.most_common(8)]
print("methods by total time, 7d:"); [print(f"  {k:34} n {n:7}  total {s/1000:7.0f} s  mean {s/n:6.0f} ms  max {mx} ms") for k,(n,s,mx) in sorted(m.items(),key=lambda kv:-kv[1][1])[:12]]
p=q("pct",by="method",percentiles="50,95,99",step=7*D,since=until-28*D,until=until)
ts=sorted({r["t"] for r in p["series"]}); last,prev=ts[-1],ts[-2]; by=collections.defaultdict(dict)
for r in p["series"]: by[r["method"]][r["t"]]=r
print(f"p50 and p95 ms, week from {day(prev)} against week from {day(last)} (methods with 100 calls or more in both; '<' a rise of 30 % and 20/50 ms):")
for k,d in sorted(by.items(),key=lambda kv:-kv[1].get(last,{"sum":0})["sum"]):
    if last in d and prev in d and min(d[last]["n"],d[prev]["n"])>=100:
        a,b=d[prev]["percentiles"],d[last]["percentiles"]
        up=(b["50"]>1.3*a["50"] and b["50"]-a["50"]>20) or (b["95"]>1.3*a["95"] and b["95"]-a["95"]>50)
        print(f"  {k:34} n {d[prev]['n']:7}->{d[last]['n']:<7} p50 {a['50']:6}->{b['50']:<6} p95 {a['95']:6}->{b['95']:<6}{' <' if up else ''}")
# A public answer with a limit set outside the Brain: Bluesky's AppView drops a getFeedSkeleton answer after 5,000 ms
# (feedGenSkeletonTimeout, atproto #5528) and its reader sees "feed unavailable"; the feed's operator is told nothing. The
# week-on-week table marked /lc/feed/* and db.sql from 12-11 and no run traced them (retro 2026-12-14). So each day's tail.
f=q("feed",by="method,status",worker="brain-x-feed",percentiles="90,95,99",step=D,since=until-7*D,until=until)
# /lc/feed/* holds did.json and describeFeedGenerator too (about half its 200s), which brain-x-feed answers itself; only
# getFeedSkeleton asks bundles.posts. The metric names no path below /lc/feed/*, so bundles.posts' count is the skeleton calls.
print("brain-x-feed /lc/feed/* 200s by 24 h, against the AppView's 5,000 ms ('<' p99 over 4,000 ms or max over 5,000):")
for r in sorted(f["series"],key=lambda r:r["t"]):
    if r["method"]=="/lc/feed/*" and r["status"]==200:
        pc=r["percentiles"]; print(f"  {day(r['t'])} n {r['n']:5}  p90 {pc['90']:5}  p95 {pc['95']:5}  p99 {pc['99']:5}  max {r['max']:6}{' <' if pc['99']>4000 or r['max']>5000 else ''}")

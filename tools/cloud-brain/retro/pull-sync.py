import json,subprocess,sys,os,time
# pull-sync.py  writes $S/events.json (the whole tracker record, issue.sync), $S/deploys7d.json (logs.deploys, 7 days)
# and $S/loopcfg.json (config.get of brain-x-loop: width, budgetUsd)
# for measure.py. S defaults to /tmp/retro and is made. Run from the repository root with the owner's state file, or with the
# kept token RETRO_AS names (run.sh's token mode: retro).
S=os.environ.get("S","/tmp/retro"); os.makedirs(S,exist_ok=True)
WHO=["--as",os.environ["RETRO_AS"]] if os.environ.get("RETRO_AS") else ["--owner"]
after=0; events=[]
while True:
    r=subprocess.run(["bun","tools/cloud-brain/brain.ts","curl",f"/xrpc/com.lopecode.brain.issue.sync?after={after}&limit=500",*WHO],capture_output=True,text=True)
    try: d=json.loads(r.stdout)
    except Exception: sys.exit(f"pull-sync.py: issue.sync answered no JSON after seq {after}: {r.stdout[:200]} {r.stderr[:200]}")
    if d.get("error"): sys.exit(f"pull-sync.py: issue.sync answered {d['error']}: {d.get('message','')}. An ended owner session: bun tools/cloud-brain/brain.ts session; with RETRO_AS, a token that does not name issue.sync")
    ev=d.get("events") or []
    if not ev: 
        print("keys",list(d.keys()),{k:d[k] for k in d if k!="events"} ,file=sys.stderr); break
    events+=ev; after=ev[-1]["seq"]
    if not d.get("more") and len(ev)<500: break
json.dump(events,open(S+"/events.json","w"))
print(len(events),"events, last seq",after, "first at", events[0]["at"] if events else None, "last at", events[-1]["at"] if events else None,file=sys.stderr)
now=int(time.time()*1000)
# one day a call: 7 days in one call passed brain.ts curl's 30 s on 2026-12-07 (1,430 lines a day, 4,348 a week on 12-06).
# A window that does not answer is read again as two halves, down to 15 minutes: from 12-09 one day answered 504 on 5 of 7 days
# (about 6,000 deploy.released lines a day, retro 2026-12-11).
dep={"from":now-7*86400000,"to":now,"lines":[],"restores":[]}
def deploys(f,t):
    r=subprocess.run(["bun","tools/cloud-brain/brain.ts","curl",f"/xrpc/com.lopecode.brain.logs.deploys?from={f}&to={t}",*WHO],capture_output=True,text=True)
    try: d=json.loads(r.stdout); dep["lines"].extend(d["lines"]); dep["restores"].extend(x for x in d.get("restores",[]) if x not in dep["restores"]); return True
    except Exception:
        if t-f<=900000: print(f"logs.deploys not read, {f} to {t}:",r.stdout[:200],r.stderr[:200],file=sys.stderr); return False
        m=(f+t)//2; return deploys(f,m) and deploys(m,t)
if not all(deploys(now-i*86400000,now-(i-1)*86400000) for i in range(7,0,-1)): dep=None
if dep: json.dump(dep,open(S+"/deploys7d.json","w")); print(len(dep["lines"]),"deploy lines, 7 d",file=sys.stderr)
r=subprocess.run(["bun","tools/cloud-brain/brain.ts","curl","/xrpc/com.lopecode.brain.config.get?worker=brain-x-loop",*WHO],capture_output=True,text=True)
try: d=json.loads(r.stdout); json.dump(d,open(S+"/loopcfg.json","w")); print("brain-x-loop budgetUsd",d.get("values",{}).get("budgetUsd"),file=sys.stderr)
except Exception: print("config.get of brain-x-loop not read:",r.stdout[:200],r.stderr[:200],file=sys.stderr)

#!/usr/bin/env python3
# measure.py  the daily retro's numbers, from the tracker's record and the deployer's log. No model, read-only.
#   python3 pull-sync.py                              # writes $S/events.json from issue.sync (brain.ts curl --owner)
#   python3 measure.py [--now ISO] [--json]           # reads $S/events.json and $S/deploys7d.json, prints the tables
# S defaults to /tmp/retro. The classes of an issue (product, loop, tracker, docs, tooling, owners) are regexes over
# `about` and the title (CLASS below): say so when quoting them. Written 2026-10-20 by the first retro.
import json,collections,re,os,sys,datetime,statistics,bisect
S=os.environ.get("S","/tmp/retro")
E=json.load(open(S+"/events.json"))
# a hidden issue's events come to a token without `by` or a body (12, of test issues, on 2026-11-30); the mode token's run crashed on them
E=[e for e in E if "by" in e]
try: DEP=json.load(open(S+"/deploys7d.json"))
except Exception: DEP=None
args=sys.argv[1:]
NOW=E[-1]["at"]
if "--now" in args: NOW=int(datetime.datetime.fromisoformat(args[args.index("--now")+1].replace("Z","+00:00")).timestamp()*1000)
# --now drops what came after it: until 2026-12-03 its "24h" dollars took in every later cost event too (the 12-01 and 12-02 retros subtracted by hand)
E=[e for e in E if e["at"]<=NOW]
if isinstance(DEP,dict) and "lines" in DEP: DEP["lines"]=[l for l in DEP["lines"] if l.get("t",0)<=NOW]
H=3600000; D1=NOW-24*H; D7=NOW-7*24*H
def iso(ms): return datetime.datetime.fromtimestamp(ms/1000,datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
def who(e):
    b=e["by"]; h=(b.get("holder") or "").split(":")[-1]
    if b.get("tab"): return "owner (tab)"
    if b.get("caller","").startswith("worker:"): return b["caller"]
    return h.split("-")[0] or b.get("caller","?")
ISSUE={}
BYID=collections.defaultdict(list)
for e in E:
    if e.get("id"): BYID[e.get("id")].append(e)
for e in E:
    if e["type"]=="opened": ISSUE[e.get("id")]={"title":e.get("title",""),"about":e.get("about",""),"kind":e.get("kind",""),"opened":e["at"],"by":who(e),"labels":set(e.get("labels") or [])}
for e in E:
    if e["type"]=="labelled" and e.get("id") in ISSUE:
        ISSUE[e.get("id")]["labels"]|=set(e.get("add") or []); ISSUE[e.get("id")]["labels"]-=set(e.get("remove") or [])
LOOP_ABOUT={"cloud-brain-dev","brain-x-loop","brain-x-issues","brain-x-fly","brain-x-git","issue-loop","loop","issues","dev","tools","rules"}
OWNERS={"brain-core","brain-db","brain-deployer","brain-x-deployer","brain-x-kernel","brain-kernel","deployer","owners"}
LOOP_RE=re.compile(r"\b(drain|loop|triag|approver|reviewer|writer|run\.ts|ship\.ts|push\.ts|tracker|brief|persona|worktree|landing|unstick|orchestrat|redo|token|retro|post.?mortem)\b",re.I)
DOC_RE=re.compile(r"\b(docs?|document|reference|knowledge|record|readme|wiki|philosophy|llms\.txt)\b",re.I)
def klass(i):
    a=i["about"]; t=i["title"]
    # a title word ("token", "reviewer") does not make a service's own issue the factory's (delve-invite-request, mcp-kernel-oauth)
    if a in LOOP_ABOUT or (LOOP_RE.search(t) and not (a.startswith("brain-x-") or a in OWNERS or a=="brain")): return "loop/tracker"
    if a in OWNERS: return "owners-four"
    if DOC_RE.search(t): return "docs"
    if a.startswith("brain-x-") or a in("brain","page","brain-x-page","brain-feedback","cloud-brain-docs","knowledge"): return "product"
    return "other"
def win(at): return "24h" if at>=D1 else ("7d" if at>=D7 else None)
out={}
def P(*a): print(*a)
# ---- 1 done, by class
P("## done moves, by window and class (class = regex over about and title)")
done=collections.defaultdict(lambda: collections.Counter()); done_ids=collections.defaultdict(set); done_about=collections.defaultdict(collections.Counter)
for e in E:
    if e["type"]=="moved" and e["to"]=="done":
        w=win(e["at"]); 
        if not w: continue
        i=ISSUE.get(e.get("id"),{"title":"","about":"?","kind":"?"}); k=klass(i)
        for ww in (["24h","7d"] if w=="24h" else ["7d"]): done[ww][k]+=1; done_ids[ww].add(e.get("id")); done_about[ww][i["about"]]+=1
for w in("24h","7d"): P(w,"done moves:",sum(done[w].values()),"issues:",len(done_ids[w]),dict(done[w].most_common())); P("   by about:",dict(done_about[w].most_common(12)))
P("product done, 7d, titles:")
for e in E:
    if e["type"]=="moved" and e["to"]=="done" and e["at"]>=D7:
        i=ISSUE.get(e.get("id")); 
        if i and klass(i)=="product": P("  ",iso(e["at"]),e.get("id"),"|",i["about"],"|",i["title"][:90])
# ---- 2 deploys
P("\n## deploys (deployer log, logs.deploys)")
if DEP:
    L=DEP["lines"]
    for w,lo in(("24h",D1),("7d",D7)):
        c=collections.Counter(l["at"] for l in L if l["t"]>=lo); ver=collections.Counter(l["target"] for l in L if l["t"]>=lo and l["at"]=="deploy.verified")
        P(w,"verified:",sum(ver.values()),dict(ver),"| put-back:",c["deploy.put-back"],"waiting:",c["deploy.waiting"],"approved:",c["deploy.approved"],"refused:",c["deploy.refused"],"failed:",c["deploy.failed"])
    P("by (who deployed), 7d:",dict(collections.Counter(l.get("by") for l in L if l["at"]=="deploy.reason")))
    P("restores 7d:",[(r["target"],iso(r["putBack"]),round(r["ms"]/H,1) if r["ms"] is not None else "not restored") for r in DEP["restores"]])
    # Lines of each kind by 24 h window, the last against the median of the six before: a kind that rose 3 times and by 500, or
    # is new at 500, is marked. deploy.released went from none to ~6,000 a day at 12-09 00:41 and was seen by no one for 2 days
    # (retro 2026-12-11, deployer-released-every-tick).
    byk=collections.defaultdict(lambda:[0]*7)
    for l in L:
        k=int((NOW-l["t"])//(24*H))
        if 0<=k<7: byk[l["at"]][6-k]+=1
    P("deployer lines by kind, 7 windows of 24 h to now (oldest first); '<' a rise of 3x and 500 over the median of the six before:")
    for k,v in sorted(byk.items(),key=lambda x:-x[1][6])[:12]:
        m=statistics.median(v[:6]); P(f"   {k:28s} {v} {'<' if v[6]>=3*m and v[6]-m>=500 else ''}")
    # A line of the four kinds that label an issue, made while a live wait named its Worker@hash12, and no receive/ comment
    # of that kind on that issue: the tracker never heard it. issue.receive refused keys over 100 characters until
    # brain-x-issues db051d31b47f (retro 2026-10-28: five approvals of fb-loop-assign-step-reads-every-list lost).
    WAITS=collections.defaultdict(list); ENDAT={}
    for e in E:
        if e["type"]=="waits":
            for w in str(e.get("note") or "").split():
                if w.startswith("deploy:"): WAITS[w[7:]].append((e["id"],e["at"],e.get("until") or 9e15))
        if e["type"]=="moved" and e.get("to") in ("done","closed","rejected"): ENDAT.setdefault(e["id"],e["at"])
    # Keyed by Worker@hash12 too: an issue that heard an approval of one hash had hid a lost approval of the next (retro 2026-11-06).
    GOT={m.groups()+(h,) for e in E if e["type"]=="commented" for m in [re.match(r"receive/[^/]+/([a-z.-]+)/(.+)/comment$",e.get("key",""))] if m
         for h in [next((r["value"].split("@")[0]+"@"+r["value"].split("@")[1][:12] for r in e.get("refs") or [] if r.get("kind")=="deployed" and "@" in r.get("value","")),None)]}
    for w,lo in(("24h",D1),("7d",D7)):
        lost=set()
        for l in L:
            k=l["at"][7:]
            if l["t"]<lo or k not in ("waiting","approved","confirmed","put-back") or not l.get("target") or not l.get("hash"): continue
            for i,a,u in WAITS.get(l["target"]+"@"+l["hash"][:12],[]):
                if a<=l["t"]<u and not ENDAT.get(i,9e15)<l["t"] and (k,i,l["target"]+"@"+l["hash"][:12]) not in GOT: lost.add((iso(l["t"]),k,l["target"]+"@"+l["hash"][:12],i))
        P(w,"deploy lines a live wait named that never reached the issue:",len(lost),sorted(lost)[:12])
    # Late, not lost: the topic holds every line behind one it pushes again, and a review-first hold's waiting line, which no
    # wait names, held them 15 min each from 11-07 (retro 2026-11-09: p90 73 to 107 s a day before, 816 and 731 s on 11-07 and 11-08).
    SAID=collections.defaultdict(list)
    for l in L:
        if l.get("target") and l.get("hash"): SAID[(l["at"][7:],l["target"],l["hash"])].append(l["t"])
    for v in SAID.values(): v.sort()
    for w,lo in(("24h",D1),("7d",D7)):
        late=[]
        for e in E:
            m=re.match(r"receive/[^/]+/([a-z.-]+)/(.+)/comment$",e.get("key","")) if e["type"]=="commented" and e["at"]>=lo else None
            ref=next((r["value"] for r in e.get("refs") or [] if r.get("kind")=="deployed" and "@" in r.get("value","")),None) if m else None
            ts=SAID.get((m.group(1),)+tuple(ref.split("@",1))) if ref else None
            j=bisect.bisect_right(ts,e["at"])-1 if ts else -1
            if j>=0: late.append((e["at"]-ts[j])/1000)
        late.sort()
        P(w,"s from a deploy line to its issue's comment: n",len(late),"median",round(statistics.median(late)) if late else None,"p90",round(late[int(.9*len(late))]) if late else None,"max",round(late[-1]) if late else None,"over 300 s:",sum(1 for x in late if x>300))
# pass -> live on the tracker: a pass review then a comment that says deployed/live
P("hours from a pass to a `live`/`deployed` comment, 7d, service issues:")
lat=[]
for id,i in ISSUE.items():
    ev=BYID.get(id,[])
    passes=[e for e in ev if e["type"]=="reviewed" and e["verdict"]=="pass"]
    # "live" in the key matched every drain2 DM ("deliver/…"): until 12-07 this list was pass to first DM (retro 2026-12-07)
    lives=[e for e in ev if e["type"]=="commented" and passes and e["at"]>=passes[0]["at"] and ((e.get("body") or "").startswith("Deployed by") or "deployed the patch" in (e.get("body") or ""))]
    if passes and lives and passes[0]["at"]>=D7:
        h=(min(l["at"] for l in lives)-passes[0]["at"])/H; lat.append((round(h,1),id,i["about"]))
lat.sort()
P("  n=",len(lat),"median h=",round(statistics.median([x[0] for x in lat]),1) if lat else None,"max=",lat[-1] if lat else None); P("  ",lat)
# A passed patch held at the owner or at the deployer's cap of 3 own-path deploys a UTC day is in no list above: on 12-07,
# 8 open issues had waited 1 to 81 h since their pass, 5 of them counted above as live in under 0.5 h by a DM (retro 2026-12-07).
STATE={}
for e in E:
    if e["type"]=="moved" and e.get("id"): STATE[e["id"]]=e.get("to")
held=[]
for id,i in ISSUE.items():
    if STATE.get(id) in ("done","closed","rejected","reverted"): continue
    ev=BYID.get(id,[]); ps=[e for e in ev if e["type"]=="reviewed" and e.get("verdict")=="pass"]
    if not ps: continue
    after=[e for e in ev if e["seq"]>ps[-1]["seq"] and e["type"]=="commented"]
    if any((e.get("body") or "").startswith("Deployed by") for e in after): continue
    no=[e for e in ev if e["type"]=="commented" and (e.get("body") or "").startswith("deploy.ts did not deploy")]
    if not ({"deploy-held","waiting-deploy"}&i["labels"]) and not (no and no[-1]["seq"]>ps[-1]["seq"]): continue
    m=re.search(r"patch [0-9a-f]{64}: (.{0,100})",no[-1]["body"]) if no else None
    held.append((round((NOW-ps[-1]["at"])/H,1),id,i["about"],",".join(sorted(x for x in i["labels"] if x.startswith(("needs-","waiting-")))),m.group(1) if m else ""))
held.sort(reverse=True)
P("open issues whose last pass is not live (a held deploy, or deploy.ts refused it since):",len(held),"| at needs-owner:",sum(1 for h in held if "needs-owner" in h[3]),"| hours since the pass, max:",held[0][0] if held else None)
for h in held: P(f"  {h[0]:6} h  {h[1]:40} {h[2]:16} {h[3]:24} {h[4]}")
# ---- 3 owner acts
P("\n## the owner's acts (by.tab true)")
for w,lo in(("24h",D1),("7d",D7)):
    acts=[e for e in E if e["by"].get("tab") and e["at"]>=lo]
    P(w,"events:",len(acts),dict(collections.Counter(e["type"]+(":"+e["move"] if e["type"]=="moved" else "") for e in acts).most_common()))
    appr=[e for e in acts if e["type"]=="moved" and e["move"] in("approve","owner-reject")]
    P("   approvals/rejects by class:",dict(collections.Counter(klass(ISSUE.get(e.get("id"),{"title":"","about":""})) for e in appr)))
    for e in appr: i=ISSUE.get(e.get("id"),{"title":"","about":""}); P("    ",iso(e["at"]),e["move"],e.get("id"),"|",i["about"],"|",i["title"][:80])
    cm=[e for e in acts if e["type"]=="commented"]; 
    for e in cm: P("    comment",iso(e["at"]),e.get("id"),"|",(e.get("body") or "")[:120].replace("\n"," "))
    op=[e for e in acts if e["type"]=="opened"];
    for e in op: P("    opened",iso(e["at"]),e.get("id"),"|",e.get("kind"),"|",(e.get("title") or "")[:90])
# The owner mostly acts from his laptop's Claude session under an `out-*` token, not his tab (retro 2026-11-26: the
# 11-25 report said "0 events in his tab", verdict ok, while he answered on 11-24 and 11-25). An out-* holder is the retro's (or run.sh's)
# when one of its events is on a retro-YYYY-MM-DD issue; the rest are outside sessions.
OUT=collections.defaultdict(list)
for e in E:
    h=(e["by"].get("holder") or "")
    if h.startswith("secret:out-"): OUT[h].append(e)
RETRO_OUT={h for h,L in OUT.items() if any(re.match(r"retro-\d{4}-\d\d-\d\d$",e.get("id") or "") for e in L)}
P("\n## the owner's outside sessions (out-* holders that are not the retro's)")
for w,lo in(("24h",D1),("7d",D7)):
    ev=[e for h,L in OUT.items() if h not in RETRO_OUT for e in L if e["at"]>=lo]
    word=[e for e in ev if e["type"] in("commented","opened") and re.match(r"\**(The owner|Owner)",e.get("body") or "")]
    P(w,"events:",len(ev),"sessions:",len({e["by"]["holder"] for e in ev}),"| comments giving his word:",len(word))
    for e in word: P("    ",iso(e["at"]),e.get("id"),"|",(e.get("body") or "")[:110].replace("\n"," "))
# needs-owner spans that ended in 7 d: how long an ask waited for him, and who took the label off
spans=[]
for id,ev in BYID.items():
    on=None
    for e in ev:
        if e["type"]!="labelled": continue
        if "needs-owner" in (e.get("add") or []) and on is None: on=e["at"]
        elif "needs-owner" in (e.get("remove") or []) and on is not None:
            if e["at"]>=D7: spans.append(((e["at"]-on)/H,id,"retro" if e["by"].get("holder") in RETRO_OUT else who(e)))
            on=None
spans=sorted(s for s in spans if s[0]>=0.1)  # a label put on and taken off in one act is no wait
P("needs-owner spans of 0.1 h or more ended, 7d: n",len(spans),"median h",round(statistics.median([s[0] for s in spans]),1) if spans else None,"| by who ended:",dict(collections.Counter(s[2] for s in spans)))
P("   ",[(round(s[0],1),s[1],s[2]) for s in spans])
# needs-owner spans by what the ask was, read from the last comment before the label: on 12-08 the owner's outside sessions made
# 2 events (22 to 38 a day before), 19 asks stayed open and 42 of 48 half-hours had nothing doable (retro 2026-12-09). A held
# deploy's url is /auth/request?id=dp-…; a token's is any other id.
def ask_class(id,b):
    if "standing" in ISSUE.get(id,{}).get("labels",()): return "standing"
    if "auth/request?id=dp-" in b: return "approve a held deploy"
    if "auth/request?id=" in b or "request-token.ts" in b: return "approve a token"
    if re.search(r"owner's four|the owner deploys|apply\.ts --patch|--owner\b",b[:1500]): return "deploy one of his four"
    if re.search(r"(your|you) (run|page|session|tab)|from your|live check",b[:1500]): return "a run or read of his"
    return "decision/other"
AS=[]
for id,ev in BYID.items():
    on=None; last=""
    for e in ev:
        if e["type"] in("commented","opened") and not (e.get("key") or "").startswith(("deliver/","drain/")): last=e.get("body") or ""
        add=e.get("add") if e["type"]=="labelled" else (e.get("labels") if e["type"]=="opened" else None)
        if "needs-owner" in (add or []) and on is None: on=(e["at"],ask_class(id,last))
        elif on and ((e["type"]=="labelled" and "needs-owner" in (e.get("remove") or [])) or (e["type"]=="moved" and e.get("to") in("done","closed","rejected"))):
            AS.append((on[0],e["at"],on[1],id)); on=None
    if on: AS.append((on[0],None,on[1],id))
AS=[a for a in AS if (a[1] or NOW)>=D7 and ((a[1] or NOW)-a[0])>=0.1*H]
inw=lambda a: ((a[1] or NOW)-max(a[0],D7))/H
P("needs-owner spans in 7d by the ask (hours inside the 7 d; open: still at needs-owner):")
for k in sorted({a[2] for a in AS},key=lambda k:-sum(inw(a) for a in AS if a[2]==k)):
    L=[a for a in AS if a[2]==k]; op=sorted(a[3] for a in L if a[1] is None)
    P(f"   {k:24} n {len(L):3}  h {sum(inw(a) for a in L):7.1f}  open {len(op)} {op}")
ends=[NOW-NOW%(24*H)-d*24*H for d in range(6,-1,-1)]
P("   open asks at the end of each UTC day:",{iso(t-1)[5:10]:sum(1 for a in AS if a[2]!="standing" and a[0]<t and (a[1] is None or a[1]>=t)) for t in ends})
# ---- 4 dollars
# A resumed run's usd was its session's total until drain2.ts keyed a run's own cost /run-cost (accept.ts runUsd, retro
# 2026-10-24): each cost event's usd is replaced by what that run cost, the same reading of the record.
_before=collections.defaultdict(float); _since=collections.defaultdict(float)
for e in E:
    if e["type"]!="cost" or not e.get("session"): continue
    u=e.get("usd") or 0; s=e["session"]
    if str(e.get("key","")).endswith("/run-cost"): _since[s]+=u
    else: e["usd"]=max(0,u-_before[s]-_since[s]); _before[s]=max(_before[s],u)
P("\n## dollars (cost events; a resumed run's session total turned into the run's own cost)")
for w,lo in(("24h",D1),("7d",D7)):
    # test-retro-cost-* are run.sh's checks of its cost path; test-retro-cost-1792527157 carried the real 12.58 of retro-2026-10-20
    cs=[e for e in E if e["type"]=="cost" and e["at"]>=lo and not str(e.get("id","")).startswith("test-retro-cost-")]
    byrole=collections.defaultdict(float); n=collections.Counter(); byclass=collections.defaultdict(float)
    for e in cs: byrole[e.get("role")]+=e.get("usd") or 0; n[e.get("role")]+=1; byclass[klass(ISSUE.get(e.get("id"),{"title":"","about":""}))]+=e.get("usd") or 0
    tot=sum(byrole.values()); prod=done[w]["product"]
    P(w,"runs:",len(cs),"usd:",round(tot,2),"by role:",{k:(n[k],round(v,2)) for k,v in sorted(byrole.items(),key=lambda x:-x[1])})
    P("   usd by issue class:",{k:round(v,2) for k,v in sorted(byclass.items(),key=lambda x:-x[1])},"| product done:",prod,"| usd per product done:",round(tot/prod,2) if prod else "n/a")
    top=collections.defaultdict(float)
    for e in cs: top[e.get("id")]+=e.get("usd") or 0
    P("   top issues by usd:",[(k,round(v,2)) for k,v in sorted(top.items(),key=lambda x:-x[1])[:8]])
# brain-x-loop's budgetUsd (the owner, 2026-10-17: 200) is "the budget of the loop" a UTC day; drain2.ts picks from the
# lists and gives each assign back with usd 0, so nothing holds the runs to it (retro 2026-11-08: 11-07 cost 314 USD).
try: BUDGET=json.load(open(S+"/loopcfg.json")).get("values",{}).get("budgetUsd")
except Exception: BUDGET=None
_day=collections.defaultdict(float); _dn=collections.Counter()
for e in E:
    if e["type"]=="cost" and e["at"]>=D7-24*H and not str(e.get("id","")).startswith("test-retro-cost-"):
        k=iso(e["at"])[:10]; _day[k]+=e.get("usd") or 0; _dn[k]+=1
P("   by UTC day, usd (runs); brain-x-loop budgetUsd",BUDGET,"(not enforced):"," ".join(f"{k[5:]} {round(v,2)} ({_dn[k]}){' OVER' if BUDGET and v>BUDGET else ''}" for k,v in sorted(_day.items())))
# Spend after an issue's first pass is deploy and rework: brain-deployer's was 69 % of its 140 USD in 7 d, cloud-brain-dev's 19 %,
# the deployer's own path refusing at its cap and going stale (retro 2026-12-08, deployer-own-path-order).
_p0={}
for e in E:
    if e["type"]=="reviewed" and "pass" in str(e.get("verdict")): _p0.setdefault(e.get("id"),e["at"])
_ap=collections.defaultdict(lambda:[0.0,0.0,0])
for e in E:
    if e["type"]=="cost" and e["at"]>=D7 and not str(e.get("id","")).startswith("test-retro-cost-"):
        a=_ap[ISSUE.get(e.get("id"),{}).get("about") or "?"]; u=e.get("usd") or 0; a[0]+=u
        if e.get("id") in _p0 and e["at"]>_p0[e["id"]]: a[1]+=u; a[2]+=1
P("   7d usd after the issue's first passing review, by about (usd, after, share, runs after):",[(k,round(v[0],2),round(v[1],2),f"{100*v[1]/v[0]:.0f}%",v[2]) for k,v in sorted(_ap.items(),key=lambda x:-x[1][1])[:6] if v[0]])
# ---- 5 retries, rework, stuck
P("\n## retries, run-stops, rework, stuck")
for w,lo in(("24h",D1),("7d",D7)):
    stops=collections.Counter(); per=collections.Counter()
    for e in E:
        if e["type"]=="commented" and e["at"]>=lo and (e.get("body") or "").startswith('{"kind":"run-stop"'):
            try: o=json.loads(e["body"]).get("outcome")
            except Exception: o="?"
            stops[o]+=1; per[e.get("id")]+=1
    rew=[e for e in E if e["type"]=="reviewed" and e["at"]>=lo and e["verdict"]=="changes"]
    nd=[e for e in E if e["type"]=="moved" and e["at"]>=lo and e["to"]=="not-done"]
    runs0=[e for e in E if e["type"]=="cost" and e["at"]>=lo and (e.get("usd") or 0)==0]
    P(w,"run-stops:",sum(stops.values()),dict(stops.most_common(8)),"| top issues:",per.most_common(5))
    P("   reviews=changes:",len(rew),"| moves to not-done:",len(nd),"| cost events with usd 0:",len(runs0),dict(collections.Counter(e.get("outcome") for e in runs0).most_common(6)))
# stuck: replay state
state={}; since={}
for e in E:
    if e["type"]=="opened": state[e.get("id")]=e.get("state","open"); since[e.get("id")]=e["at"]
    if e["type"]=="moved": state[e.get("id")]=e["to"]; since[e.get("id")]=e["at"]
ENDED={"done","closed","rejected","stopped","not-done"}
stuck=[(id,state[id],round((NOW-since[id])/H/24,1)) for id in state if state[id] not in ENDED and NOW-since[id]>24*H]
P("open issues:",dict(collections.Counter(s for s in state.values() if s not in ENDED)))
P("stuck > 1 day in a state:",len(stuck),dict(collections.Counter(s for _,s,_ in stuck)))
for id,s,d in sorted(stuck,key=lambda x:-x[2])[:25]: i=ISSUE.get(id,{"about":"?","title":"","labels":set()}); P("  ",d,"d",s,id,"|",i["about"],"|",sorted(i["labels"]),"|",i["title"][:70])
# ---- 6 openers
P("\n## who opened issues")
for w,lo in(("24h",D1),("7d",D7)):
    op=[e for e in E if e["type"]=="opened" and e["at"]>=lo]
    P(w,"opened:",len(op),"by:",dict(collections.Counter(who(e) for e in op).most_common()),"| kind:",dict(collections.Counter(e.get("kind") for e in op)),"| class:",dict(collections.Counter(klass(ISSUE[e.get("id")]) for e in op)))
# ---- 7 machine idle with work waiting (from runs' cost events: start = at - seconds)
P("\n## runs active vs doable issues, 24h, 30-min buckets (from cost events; doable = not ended, labelled needs-<a persona> and not laptop (the owner's laptop drain runs those, not the Fly machine; retro 2026-11-15), no after link to an issue not ended unless a worker session has run on it; needs-owner counts needs-owner and needs-token)")
B=30*60000; buckets=[D1+k*B for k in range(48)]
runs=[(e["at"]-(e.get("seconds") or 0)*1000,e["at"]) for e in E if e["type"]=="cost" and e["at"]>=D1-6*H]
# state and labels at time t: replay
WSTART=lambda e: e["type"]=="commented" and '"kind":"started"' in (e.get("body") or "") and '"persona":"worker"' in (e.get("body") or "")
timeline=sorted([e for e in E if e["type"] in ("moved","opened","labelled","held") or (e["type"]=="linked" and e.get("rel")=="after") or WSTART(e)],key=lambda e:e["at"])
# The labels a persona of drain2 takes (loop.status personas, 2026-10-24); needs-token waited on the owner and was counted
# doable until then (all 20 idle half-hours of the 2026-10-24 retro's window).
PERSONA_LABELS={"needs-worker","needs-reviewer","needs-spec","needs-spec-reviewer"}; OWNER_LABELS={"needs-owner","needs-token"}
st={}; lab=collections.defaultdict(set); aft=collections.defaultdict(set); worked=set(); hold={}; ti=0; idle=[]; starved=[]
for b in buckets:
    while ti<len(timeline) and timeline[ti]["at"]<=b:
        e=timeline[ti]; ti+=1; i=e.get("id")
        if e["type"]=="moved": st[i]=e["to"]
        elif e["type"]=="opened": st[i]=e.get("state","open"); lab[i]=set(e.get("labels") or [])
        elif e["type"]=="linked": (aft[i].discard if e.get("remove") else aft[i].add)(e.get("to"))
        elif e["type"]=="commented": worked.add(i)
        elif e["type"]=="held": hold[i]=0 if e.get("remove") else (e.get("until") or 0)
        else: lab[i]=(lab[i]|set(e.get("add") or []))-set(e.get("remove") or [])
    # Linked after an issue not ended is no work before its first worker session (route.js beforeAfter; the drain took
    # topic-dbsql-slow, linked after an open issue at its 9th round, on 2026-11-01).
    # A live hold is no work (route.js takes): delve-scout-by-post-advert-check, held with needs-worker 11-11 06:45 to 11-12 00:30, read "idle with work" 30 of 48 (retro 2026-11-12).
    doable=sum(1 for i,v in st.items() if v not in ENDED and lab[i]&PERSONA_LABELS and "laptop" not in lab[i] and hold.get(i,0)<=b and (i in worked or not any(st.get(t,"open") not in ENDED for t in aft[i])))
    owner=sum(1 for i,v in st.items() if v not in ENDED and lab[i]&OWNER_LABELS)
    active=sum(1 for s,t in runs if s<b+B and t>b)
    # Held by an after link to an issue not ended (retro 2026-11-11: 10 parts of rows-atomic-writes chained 83 h behind owner deploys read "idle with work: 0").
    chained=sum(1 for i,v in st.items() if v not in ENDED and "waiting-issue" in lab[i] and any(st.get(t,"open") not in ENDED for t in aft[i]))
    flag="  <- idle with work" if doable and not active else ("  <- nothing doable, chained" if chained and not doable else "")
    P(" ",iso(b),"doable",doable,"needs-owner",owner,"chained",chained,"runs active",active,flag)
    if doable and not active: idle.append(b)
    if chained and not doable: starved.append(b)
P("buckets idle with work:",len(idle),"of 48 (",len(idle)/2,"h )")
P("buckets with nothing doable while issues wait on an after link:",len(starved),"of 48 (",len(starved)/2,"h )")
# What each chained issue waits on: its after links followed, through a project's open parts, to the first issue at needs-owner
# or one with no link of its own. On 12-16, 46 of 48 half-hours read "chained 4" for days and no line named the two owner acts
# (mvc-panel-shell-db, blob-store-cutover) all four waited on (retro 2026-12-16).
PARTS=collections.defaultdict(set)
for e in E:
    if e["type"]=="linked" and e.get("rel")=="part-of": (PARTS[e.get("to")].discard if e.get("remove") else PARTS[e.get("to")].add)(e.get("id"))
def waits(t,seen):
    if t in seen or st.get(t,"open") in ENDED: return set()
    seen.add(t); nxt=aft[t]|PARTS[t]
    if lab[t]&OWNER_LABELS or not nxt: return {t}
    return set().union(set(),*[waits(u,seen) for u in nxt])
ROOT=collections.defaultdict(list)
for i,v in st.items():
    if v not in ENDED and "waiting-issue" in lab[i]:
        for r in set().union(set(),*[waits(t,{i}) for t in aft[i]]): ROOT[r].append(i)
P("chained issues by what they wait on (after links, then a project's open parts):")
for r,l in sorted(ROOT.items(),key=lambda x:-len(x[1])): P(f"  {r:40} {'needs-owner' if lab[r]&OWNER_LABELS else st.get(r,'?'):12} {sorted(lab[r]-OWNER_LABELS)} <- {sorted(l)}")

# ---- unrouted: an open issue no route reads (retro 2026-10-30: services-own-sqlite-objects, an owner's project opened with
# `owner` alone, waited 4.7 days and was never doable above). Routing labels as route.js `routed`; standing and superseded left.
P("\n## issues at open with no routing label for over an hour (no needs-*, *-processing or waiting-*; not standing or superseded; a project at building waits on its parts and is left)")
ROUTED=lambda l: l.startswith("needs-") or l.endswith("-processing") or l.startswith("waiting-")
since={}
for i,v in st.items():
    if v!="open" or any(ROUTED(l) for l in lab[i]) or lab[i]&{"standing","superseded"}: continue
    last=max([e["at"] for e in BYID.get(i,[]) if e["type"] in("labelled","moved","opened")] or [0])
    if NOW-last>H: since[i]=last
for i,t in sorted(since.items(),key=lambda x:x[1]): P(" ",iso(t),v if (v:=st.get(i)) else "",i,"|",ISSUE.get(i,{}).get("kind",""),sorted(lab[i]),"|",ISSUE.get(i,{}).get("title","")[:70])
P("unrouted:",len(since))

# ---- an ask on a closed issue (retro 2026-10-31: 23 passes of 2026-10-22/23, done at the pass, then "For your decision … Land
# it with push.ts" on the done issue; the page's open work and issue.flow leave a closed issue out, and 21 never landed).
P("\n## needs-owner put on at or after the move that closed the issue (an ask no list the owner reads shows)")
CLOSED_ST={"done","closed","rejected","reverted","not-done"}
late=[]
for i,v in st.items():
    if v not in CLOSED_ST or "needs-owner" not in lab[i]: continue
    ev=BYID.get(i,[]); end=max([e["seq"] for e in ev if e["type"]=="moved"] or [0])
    put=[e for e in ev if e["type"]=="labelled" and "needs-owner" in (e.get("add") or []) and e["seq"]>=end]
    if put: late.append((put[-1]["at"],i,v))
for t,i,v in sorted(late): P(" ",iso(t),v,i,"|",ISSUE.get(i,{}).get("title","")[:80])
P("asks on closed issues:",len(late),"| 7d:",sum(1 for t,_,_ in late if t>=D7),"| closed issues carrying needs-owner:",sum(1 for i,v in st.items() if v in CLOSED_ST and "needs-owner" in lab[i]))
# A persona's label put on after the close: no drain starts a session on a closed issue (retro 2026-11-16: the owner's
# deploys of mvpc-shell-resolve-nsid and deployer-edge-check-renews-lease were never asked for, done at the pass, needs-worker after).
P("\n## a persona's needs-* label put on after the move that closed the issue (work no drain starts)")
dead=[]
for i,v in st.items():
    if v not in CLOSED_ST: continue
    ev=BYID.get(i,[]); end=max([e["seq"] for e in ev if e["type"]=="moved"] or [0])
    for e in ev:
        if e["type"]=="labelled" and e["seq"]>end:
            for l in e.get("add") or []:
                if l.startswith("needs-") and l!="needs-owner": dead.append((e["at"],i,v,l))
for t,i,v,l in sorted(dead): P(" ",iso(t),v,l,i,"|",ISSUE.get(i,{}).get("title","")[:80])
P("persona labels on closed issues:",len(dead),"| 7d:",sum(1 for t,*_ in dead if t>=D7))

# ---- an ask that is only a read of the owner's session (retro 2026-11-01: topic-dbsql-slow had three fixes deployed in 9 days
# that no persona could measure, since logs.query is the owner's alone; its reads waited 2.5 days and then 11 h). The retro holds
# that session: it makes the read and comments the figures (brief, step 2, People). Not logs.query alone: delve-strangers-owner-check
# asked a delve.strangers read (rule caller.session) and waited 4.7 days, listed by four retros as "a look of his" (retro 2026-11-03).
SESSION_READ=re.compile(r"logs\.query|caller\.session|your tab alone|no token (?:of mine )?can call|only your session")
P("\n## open issues at needs-owner whose comments since the label name a read only the owner's session makes (the retro makes it; judge each)")
reads=[]
for i,v in st.items():
    if v in ENDED or "needs-owner" not in lab[i]: continue
    ev=BYID.get(i,[]); put=max([e["seq"] for e in ev if e["type"]=="labelled" and "needs-owner" in (e.get("add") or [])] or [0])
    if any(e["type"]=="commented" and e["seq"]>=put-3 and SESSION_READ.search(e.get("body") or "") for e in ev):
        reads.append((min(e["at"] for e in ev if e["seq"]>=put-3),i))
for t,i in sorted(reads): P(" ",iso(t),i,"|",ISSUE.get(i,{}).get("title","")[:80])
P("reads asked of the owner:",len(reads))
# An ask stays on the owner's list until he flips its label, and no persona reads an issue at needs-owner (each role's
# labels-not). On 12-12, of 19: 2 answered days before (GC_TOKEN set out of the tracker, gc-forks nightly since 12-06; deploy.dm
# in the deployer's log, a read of the retro's token), 2 with a changed premise (a boot leaves the kernel; the test passes) (retro 2026-12-12).
RETRO_READ=re.compile(r"logs\.deploys|usage\.account|metric\.query|deploy\.dm|fly\.status|loop\.status|your inbox")
P("\n## open issues at needs-owner: the asks a read of the retro's token may answer, and each ask's last event of any kind (an ask with none for 72 h, the retro re-reads against the system)")
for i,v in sorted(st.items(),key=lambda x:x[0]):
    if v in ENDED or "needs-owner" not in lab[i]: continue
    ev=BYID.get(i,[]); put=max([e["seq"] for e in ev if e["type"]=="labelled" and "needs-owner" in (e.get("add") or [])] or [0])
    since=[e for e in ev if e["seq"]>=put-3 and e["at"]<=NOW]
    rr=any(e["type"] in("commented","opened") and RETRO_READ.search(e.get("body") or "") for e in since)
    quiet=[e for e in ev if e["seq"]>put and e["at"]<=NOW and not (e["type"]=="commented" and "DIGEST_DM_TO" in (e.get("body") or ""))]
    last=max([e["at"] for e in quiet] or [min([e["at"] for e in since] or [NOW])])
    P(f"  {'retro-read ' if rr else '           '}{(NOW-last)/H:6.1f} h since its last event  {i} | {ISSUE.get(i,{}).get('title','')[:70]}")

# ---- an ask the owner answered that stays his (retro 2026-12-21: three draft accepts, on id.lopecode.com, sat at needs-owner 18 to 52 h;
# his comment restarts askReread's 72 h). His tab or an out-* session (not the retro's) commented after the label, and an hour later it is still on.
P("\n## open issues at needs-owner that the owner answered over 1 h ago (his tab or session commented after the label; nothing routed it)")
# labels and states to NOW from every event (st and lab above stop at the last half-hour bucket)
nst={e.get("id"):e["to"] for e in E if e["type"]=="moved"}
ans=[]
for i,v in sorted(ISSUE.items()):
    if nst.get(i,"open") in ENDED or "needs-owner" not in v["labels"]: continue
    ev=BYID.get(i,[]); put=max([e["seq"] for e in ev if (e["type"]=="labelled" and "needs-owner" in (e.get("add") or [])) or (e["type"]=="opened" and "needs-owner" in (e.get("labels") or []))] or [0])
    his=[e for e in ev if e["seq"]>put and e["type"]=="commented" and (e["by"].get("tab") or ((e["by"].get("holder") or "").startswith("secret:out-") and e["by"].get("holder") not in RETRO_OUT))]
    if his and NOW-his[0]["at"]>H: ans.append(((NOW-his[0]["at"])/H,i,his[0]))
P("answered, still at needs-owner:",len(ans))
for h,i,e in sorted(ans,reverse=True): P(f"  {h:6.1f} h  {i}  #{e['seq']} {iso(e['at'])} | {(e.get('body') or '')[:90].replace(chr(10),' ')}")

# ---- a wait on a deploy line that no line answers (retro 2026-11-03: rls-7-specs-ws-line waited 2.3 days at waiting-deploy for
# a deploy.confirmed of a page hash that a shared-only apply never uploads). The newest deploy wait of an open waiting-deploy issue,
# over an hour old, with no deployer line for its hash since that ends or answers it: the retro reads what runs and hands it on.
P("\n## open issues at waiting-deploy whose wait names a hash with no deployer line since that ends it (over 1 h)")
DL=(DEP.get("lines",DEP) if isinstance(DEP,dict) else DEP) or []
ENDS={"deploy.confirmed","deploy.put-back","deploy.failed","deploy.approved","deploy.refused"}
dead=[]
# A holder has one wait on an issue, its newest (retro 2026-11-15: a worker's yield replaced deploy.ts's wait with a note that
# named no deploy, and two put-backs of brain-x-delve reached no issue). An issue at waiting-deploy with no live wait that names
# a deploy is listed too: no deployer line can wake it.
nowake=[]
for i,v in st.items():
    if v in ENDED or "waiting-deploy" not in lab[i]: continue
    newest={}
    for e in BYID.get(i,[]):
        if e["type"]=="waits": newest[(e.get("by") or {}).get("holder")]=e
    ws=sorted([e for e in newest.values() if "deploy:" in (e.get("note") or "") and e.get("until",0)>NOW],key=lambda e:e["at"])
    if not ws:
        if newest: nowake.append((max(e["at"] for e in newest.values()),i))
        continue
    if NOW-ws[-1]["at"]<3600e3: continue
    w=ws[-1]; hs=re.findall(r"deploy:([\w-]+)@([0-9a-f]{12})",w["note"])
    if not any(l.get("target")==t and (l.get("hash") or "").startswith(h) and l.get("t",0)>w["at"] and l.get("at") in ENDS for t,h in hs for l in DL): dead.append((w["at"],i,w["note"]))
for t,i,n in sorted(dead): P(" ",iso(t),i,"|",n)
P("deploy waits no line answers:",len(dead))
for t,i in sorted(nowake): P(" ",iso(t),i,"| at waiting-deploy, no live wait names a deploy")
P("waiting-deploy with no live deploy wait:",len(nowake))

# ---- an approval with no wait to carry it (retro 2026-11-14: raw-library-cas-deploy was opened by hand at needs-owner, no
# wait; the owner approved brain-x-library@c4d6ca82659f on 2026-11-12 07:30, nothing sent it, and it asked him for 42 h more).
P("\n## open issues at needs-owner that name a worker@hash the deployer approved after the mention, not deployed since")
answered=[]
for i,v in st.items():
    if v in ENDED or "needs-owner" not in lab[i]: continue
    for e in BYID.get(i,[]):
        for t,h in set(re.findall(r"\b(brain[\w-]*)@([0-9a-f]{12})",e.get("body") or "")):
            ap=[l for l in DL if l.get("at")=="deploy.approved" and l.get("target")==t and (l.get("hash") or "").startswith(h) and l.get("t",0)>e["at"]]
            if ap and not any(l.get("target")==t and l.get("at") in("deploy.uploaded","deploy.shared") and l.get("t",0)>ap[-1]["t"] for l in DL):
                answered.append((ap[-1]["t"],i,t+"@"+h,ap[-1].get("by")))
for a in sorted(set(answered)): P(" ",iso(a[0]),a[1],a[2],"approved by",a[3])
P("asks the deployer's log has answered:",len(set(answered)))

# ---- done with its deploy still held (retro 2026-11-12: raw-library-cas and raw-static-cas were finished by a review's pass
# while the deployer held their versions for the owner; the owner found it, fb-deploy-end-of-task, cloud-brain-dev 76be28a).
P("\n## service issues moved to done whose last deploy line on the issue, before the move, is deploy.waiting (done, not live)")
DLINE=re.compile(r"deploy\.([a-z.]+) · ([\w-]+)@([0-9a-f]{12})")
held_done=[]
for e in E:
    if e["type"]!="moved" or e.get("to")!="done" or e["at"]<D7: continue
    ls=[m for x in BYID.get(e.get("id"),[]) if x["type"]=="commented" and x["seq"]<e["seq"] and (m:=DLINE.match(x.get("body") or ""))]
    if ls and ls[-1].group(1)=="waiting": held_done.append((e["at"],e.get("id"),ls[-1].group(2)+"@"+ls[-1].group(3)))
for t,i,w in held_done: P(" ",iso(t),i,w)
P("done with a held deploy, 24h:",sum(1 for t,_,_ in held_done if t>=D1),"| 7d:",len(held_done))


# ---- the owner's finish of a major issue (retro 2026-11-12: 28 asks in 7 d waited 161.8 h, none of 43 ended asks sent back; the
# issues linked after them wait for the finish, not for the change, which is live at the ask).
P("\n## asks for the owner's finish of a major issue (drain2.ts \"so its finish is yours\"), 7d, by the ask")
fa={}
for e in E:
    if e["type"]=="commented" and "so its finish is yours" in (e.get("body") or "") and e["at"]>=D7: fa.setdefault(e.get("id"),e)
AFTER_OF=collections.defaultdict(set)
for e in E:
    if e["type"]=="linked" and e.get("rel")=="after": (AFTER_OF[e.get("to")].discard if e.get("remove") else AFTER_OF[e.get("to")].add)(e.get("id"))
fh=dh=wh=0
for i,a in sorted(fa.items(),key=lambda x:x[1]["at"]):
    end=min([x["at"] for x in BYID.get(i,[]) if x["type"]=="moved" and x["seq"]>a["seq"]] or [NOW]); w=(end-a["at"])/H; fh+=w; dh+=w*len(AFTER_OF[i]); wh+=w if AFTER_OF[i] else 0
    P(" ",iso(a["at"]),"%5.1f h"%w,"open" if end==NOW else "ended","after it:",len(AFTER_OF[i]),i)
# after it: issues linked after it now (links removed later are not counted), times the whole wait, so an upper bound.
P("finish asks, 7d:",len(fa),"| hours waited:",round(fh,1),"| of them by asks with an issue after them:",round(wh,1),"| hours of the issues after them (at most):",round(dh,1))


# ---- deploy.ts's holds and review-key approvals, by reason and kind (retro 2026-11-13: deploy.ts used the review key for kind
# task only, so a bug and a promoted feedback, both on the task workflow, went to the owner: 29 holds of 15 issues in 7 d;
# cloud-brain-dev 553d19c reads the workflow). "owner, other" is a hold that is neither a path nor the owner's four.
P("\n## deploy.ts's holds for the owner and the review key's approvals, 7d, by reason and the issue's kind")
# The review key's daily cap (cloud-brain-dev accept.ts REVIEW_DAILY_CAP, the owner's 17A of 2026-11-07): past it the drain gives
# deploy.ts no key, and each held deploy is the owner's with no review and no reason in the hold (retro 2026-12-20: reached
# 12-19 14:15, then 9 holds of 6 issues; 4 waited past 00:00 UTC, when the cap no longer held). The ledger counts an
# (issue, Worker@hash12) once and leaves out brain-x-page and brain-deployer (drain2.ts SELF_DMS).
try: CAP=int(re.search(r"REVIEW_DAILY_CAP = (\d+)",open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","cloud-brain-dev","accept.ts")).read()).group(1))
except Exception: CAP=None
day_of=lambda ms: iso(ms)[:10]
keyed=collections.defaultdict(list); cap_at={}
for e in E:
    b=e.get("body") or ""
    if e["type"]!="commented" or not b.startswith("deploy.ts approved with the review key"): continue
    svc=next((l[9:].split() for l in b.split("\n") if l.startswith("service: ")),[])
    for w in svc:
        if w.rsplit("@",1)[0] in ("brain-x-page","brain-deployer"): continue
        k=(e.get("id"),w[:w.rfind("@")+13]); d=day_of(e["at"])
        if k in [x[1] for x in keyed[d]]: continue
        keyed[d].append((e["at"],k))
        if CAP and len(keyed[d])==CAP: cap_at[d]=e["at"]
def hold_reason(b,at=None):
    if "owner's four" in b: return "owner's four"
    if "serves a path" in b or "adds a path" in b: return "path"
    if "a reviewer's pass of the patch approves it" in b: return "review-first"
    if "waits for the owner's approval" in b:
        d=day_of(at) if at else None
        return "cap" if d in cap_at and at>=cap_at[d] and "refused the review key" not in b else "owner, other"
    return None
hc={"24h":collections.Counter(),"7d":collections.Counter()}; kc={"24h":collections.Counter(),"7d":collections.Counter()}; capheld=collections.defaultdict(list)
for e in E:
    b=e.get("body") or ""
    if e["type"]!="commented" or not (w:=win(e["at"])): continue
    k=ISSUE.get(e.get("id"),{}).get("kind","?")
    r=hold_reason(b,e["at"]) if b.startswith("deploy.ts did not deploy") else None
    if r=="cap": capheld[day_of(e["at"])].append(e.get("id"))
    for x in (["24h","7d"] if w=="24h" else ["7d"]):
        if r: hc[x][(r,k)]+=1
        if b.startswith("deploy.ts approved with the review key"): kc[x][k]+=1
for x in ("24h","7d"):
    P(x,"holds:",dict(sorted(hc[x].items())),"| 'owner, other' on a bug or feedback:",sum(v for (r,k),v in hc[x].items() if r=="owner, other" and k in("bug","feedback")),"| review-key approvals by kind:",dict(kc[x]))
P(f"the review key's cap ({CAP} a UTC day), 7d: approvals the ledger counts, by day:",{d[5:]:len(v) for d,v in sorted(keyed.items()) if d>=day_of(D7)})
for d in sorted(cap_at):
    if d<day_of(D7): continue
    ids=list(dict.fromkeys(capheld[d])); still=[i for i in ids if "needs-owner" in ISSUE.get(i,{}).get("labels",set()) and STATE.get(i) not in ("done","closed","rejected","reverted")]
    P(f"  {d} cap reached {iso(cap_at[d])[11:]}; holds after it: {len(capheld[d])}, of {len(ids)} issues; at needs-owner now: {len(still)} {still}")
# ---- the daily routines, by UTC day: a day with no issue writes no row and no red, so the canary skipped 4 of 33 days
# unseen (canary.ts opens 24 h after its last opening, which drifts later each day; retro 2026-12-02, canary-by-utc-date)
P("\n## daily routines opened, by UTC day: the 7 whole days before now (a letter suffix, as delve-scout-DATEb, counts)")
today=datetime.datetime.fromtimestamp(NOW/1000,datetime.timezone.utc).date()
days=[(today-datetime.timedelta(days=n)).isoformat() for n in range(7,0,-1)]
# opened is not ran: retro-2026-12-17 was opened and its run stopped at boot.sh's fetch, and this line read 7 of 7 (retro 2026-12-18).
# not ended: the day's issue is not done or closed; for the retro, a close whose reason is not "ended (reported)" counts too.
for pre in ("canary-","delve-scout-","digest-","retro-"):
    miss=[d for d in days if not any(i==pre+d or re.fullmatch(re.escape(pre+d)+r"(-?[a-z]|-\d)",i) for i in ISSUE)]
    def ran(d):
        for i in ISSUE:
            if not (i==pre+d or re.fullmatch(re.escape(pre+d)+r"(-?[a-z]|-\d)",i)): continue
            mv=[e for e in BYID[i] if e["type"]=="moved" and e.get("to") in ("done","closed")]
            if mv and (pre!="retro-" or "ended (reported)" in str(mv[-1].get("reason") or "")): return True
        return False
    notran=[d for d in days if d not in miss and not ran(d)]
    P(f"  {pre}DATE: {7-len(miss)} of 7 | missing: {miss} | not ended: {notran} | today: {any(i.startswith(pre+today.isoformat()) for i in ISSUE)}")
# ---- the deployer's asks that reach no one (retro 2026-12-04: the first deploy.self.hold, 32 Workers after a cloudflare-iac
# patch, opened no deployer-redistil issue: issue.open refused its 553-character title, and the only trace was deploy.issue.none)
# drain2.ts DMs an ask from the needs-owner label event; until ask-dm-opened-at-needs-owner an issue opened with the label got none
# (no ask-dm for 8 of 8 in 30 days to 2026-12-05, no DM at all for 5, deployer-redistil-820182d9 among them: retro 2026-12-05)
P("\n## open issues at needs-owner over 1 h with no DM (no deliver/<id>/ comment since needs-owner was last taken off, as accept.ts ownerAsk covers)")
nodm=[]
for i,v in ISSUE.items():
    if "needs-owner" not in v["labels"] or (state.get(i) in ENDED): continue
    put=None
    for e in BYID[i]:
        if (e["type"]=="opened" and "needs-owner" in (e.get("labels") or [])) or (e["type"]=="labelled" and "needs-owner" in (e.get("add") or [])): put=e
    if not put or NOW-put["at"]<H: continue
    off=max([e["seq"] for e in BYID[i] if e["type"]=="labelled" and "needs-owner" in (e.get("remove") or []) and e["seq"]<put["seq"]] or [0])
    if not any(e["type"]=="commented" and e["seq"]>off and str(e.get("key") or "").startswith(f"deliver/{i}/") for e in BYID[i]):
        # a reread's yield noted `stands:` gets no second DM by design (accept.ts ownerAsk; mvc-panel-qa-reviewer-browser, retro 2026-12-13)
        y=[e for e in BYID[i] if e["type"]=="waits" and e["seq"]>put["seq"]]
        if y and str(y[-1].get("note") or "").startswith("stands:") and any(e["seq"]<put["seq"] and str(e.get("key") or "").startswith(f"drain/{i}/ask-reread/") for e in BYID[i]): continue
        nodm.append((put["at"],i,put["type"]))
for at,i,t in sorted(nodm): P(f"  {iso(at)} {i} | needs-owner by {t}")
P("asks with no DM:",len(nodm))
P("\n## the deployer's asks that reached no one, 7d: issue.open refused, a hold or put-back of itself with no issue, a DM not sent, a Worker's put-back on no issue")
if DEP:
    for l in sorted(DEP["lines"],key=lambda l:l["t"]):
        if l["t"]<D7: continue
        a=l["at"]; h=(l.get("hash") or "")[:8]
        if a=="deploy.issue.none" or a=="deploy.dm.none":
            P(f"  {iso(l['t'])} {a} {l.get('target')} {h} | {(l.get('reason') or '')[:120]}")
        elif a in("deploy.self.hold","deploy.self.put-back"):
            i=("deployer-redistil-" if a=="deploy.self.hold" else "fix-tests-brain-deployer-")+h
            P(f"  {iso(l['t'])} {a} {h} workers {len(l.get('workers') or [])} | issue {i}: {'labels '+str(sorted(ISSUE[i]['labels'])) if i in ISSUE else 'NOT OPENED'}")
        # a Worker's put-back that no issue's comment carries (a redistil's, which names no issue): retro 2026-12-05, brain-x-polls 12-04 18:20
        elif a=="deploy.put-back" and not any(e["type"]=="commented" and str(e.get("body") or "").startswith(f"deploy.put-back · {l.get('target')}@{(l.get('hash') or '')[:12]}") for e in E):
            P(f"  {iso(l['t'])} {a} {l.get('target')} {h} | on no issue: {(l.get('reason') or '')[:120]}")
# ---- work an agent left to the retro: the 12-10 run's cause was closed on 12-12 with "the next retro reads the cause", and
# no retro of 12-13 to 12-16 read it (the retro reads its last reports, not other issues' closes); 12-17 failed the same way
P("\n## left to the retro, 7d: comments, reviews and closes not by a retro that name the next retro (read each; say what was done)")
LEFT=re.compile(r"(the next retro|next day's retro|tomorrow's retro|left (?:it )?to the retro|for the retro to|the retro (?:reads|takes|checks))",re.I)
for e in E:
    if e["at"]<D7 or str((e.get("by") or {}).get("holder") or "").startswith("secret:retro-retro-"): continue
    b=str(e.get("body") or e.get("reason") or ""); m=LEFT.search(b)
    if m: P(f"  {iso(e['at'])} #{e['seq']} {e['type']} {e.get('id')} | …{b[max(0,m.start()-100):m.end()+80]}…".replace("\n"," "))
# ---- the volume the drain's seats and the retro share (retro 2026-12-19: /data had 640 MB free from 12-18 22:10, under upkeep.ts's
# DISK_STOP_MB, so each of 379 starts to 12-19 06:41 ended disk-low with no session; the report's disk row was du of /data/retro alone)
P("\n## the volume /data (all of it; read live, and run.sh's lines in retro-logs/boot-DATE.log)")
RD=os.environ.get("RETRO_DATA","/data/retro")
try:
    up=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","..","cloud-brain-dev","upkeep.ts")).read()
    CLEAN,STOP=(int(x) for x in re.search(r"DISK_CLEAN_MB = (\d+), DISK_STOP_MB = (\d+)",up).groups())
except Exception: CLEAN,STOP=None,None
try: st=os.statvfs(RD); free=st.f_bavail*st.f_frsize//2**20; size=st.f_blocks*st.f_frsize//2**20
except Exception: free=size=None
hist=[]
for f in sorted(os.listdir(os.path.join(RD,"retro-logs")) if os.path.isdir(os.path.join(RD,"retro-logs")) else []):
    m=re.fullmatch(r"boot-(\d{4}-\d{2}-\d{2})\.log",f)
    if not m: continue
    for line in open(os.path.join(RD,"retro-logs",f),errors="replace"):
        v=re.search(r"retro (\d\d:\d\d):\d\dZ volume(?: at start)?: (\d+) MB free",line)
        if v: hist.append((m.group(1)+"T"+v.group(1)+"Z",int(v.group(2)),"start" if "at start" in line else "end"))
for h in hist[-6:]: P(f"  {h[0]} {h[2]:5} {h[1]} MB free")
start=[h for h in hist if h[2]=="start"]; before=[h for h in hist if h[2]=="end" and (not start or h[0]<start[-1][0])]
fall=(before[-1][1]-start[-1][1]) if start and before else None
verdict="not read" if free is None or CLEAN is None else ("bad" if (start[-1][1] if start else free)<CLEAN else "watch" if (start[-1][1] if start else free)<2*CLEAN or (fall or 0)>1000 else "ok")
P(f"now {free} of {size} MB free | at this run's start {start[-1][1] if start else 'not read'} | the last run's end {before[-1][1] if before else 'not read'} ({before[-1][0] if before else '-'}), fall {fall} | DISK_CLEAN_MB {CLEAN}, DISK_STOP_MB {STOP} | verdict {verdict} (bad under CLEAN; watch under 2x CLEAN or a fall over 1000 MB since the last run)")
# ---- the machine's CPU (retro 2026-12-22: shared-cpu-4x gets 5 ms of each 80 ms a vCPU, pooled, with a burst balance of at
# most 500 s, docs.fly.io/machines/cpu-performance; since boot, steal was 88 % of the CPU time the processes asked for, the
# whole suite took 1305 s against 446 s the day before, and a CPU-bound loop got 15 to 21 % of a core)
P("\n## the machine's CPU since its boot (/proc/stat: steal is time a vCPU could run and the host did not run it; read live, and run.sh's lines)")
def cpu_line(t):
    v=list(map(int,t.split()[1:9])); user,system,steal=v[0]+v[1],v[2]+v[5]+v[6],v[7]
    asked=user+system+steal
    return user,system,steal,(round(100*steal/asked) if asked else None)
for f in sorted(os.listdir(os.path.join(RD,"retro-logs")) if os.path.isdir(os.path.join(RD,"retro-logs")) else [])[-7:]:
    for line in open(os.path.join(RD,"retro-logs",f),errors="replace"):
        c=re.search(r"retro (\d\d:\d\d):\d\dZ cpu at start: up (\d+) s, (cpu .*)$",line)
        if c: P(f"  {f[5:15]}T{c.group(1)}Z start: up {int(c.group(2))/3600:.1f} h, steal {cpu_line(c.group(3))[3]} % of the CPU asked")
try:
    u,s_,st_,pct=cpu_line(open("/proc/stat").readline()); upt=float(open("/proc/uptime").read().split()[0])
    P(f"now: up {upt/3600:.1f} h, user {u} system {s_} steal {st_} jiffies: steal {pct} % of the CPU asked | verdict {'bad' if pct>50 else 'watch' if pct>20 else 'ok'} (bad over 50 %, watch over 20 %; this run's own load is in it)")
except Exception as e: P(f"now: not read ({e})")

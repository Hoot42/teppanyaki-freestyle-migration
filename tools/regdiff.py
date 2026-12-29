#!/usr/bin/env python3
"""regdiff.py a.json b.json : what changed between two regression runs"""
import json,sys
a,b=[json.load(open(f)) for f in sys.argv[1:3]]; same=0
for k in a:
    if k not in b: print('MISSING',k); continue
    d={x:(a[k].get(x),b[k].get(x)) for x in set(a[k])|set(b[k]) if a[k].get(x)!=b[k].get(x)}
    if d: print(k,' '.join(f'{x}:{v[0]}->{v[1]}' for x,v in sorted(d.items())))
    else: same+=1
m=lambda r:sum(v.get('tips',0) for v in r.values())/len(r)
print('identical',same,'of',len(a),'| average tips',f'{m(a):.2f} -> {m(b):.2f}')

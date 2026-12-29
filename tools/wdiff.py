#!/usr/bin/env python3
"""Word-level diff of long lines: prints only what changed, with a little context. Usage: wdiff.py old new [context]"""
import sys,re,difflib
a=open(sys.argv[1],encoding='utf-8').read().split('\n'); b=open(sys.argv[2],encoding='utf-8').read().split('\n'); ctx=int(sys.argv[3]) if len(sys.argv)>3 else 60
tok=lambda s:re.findall(r'\w+|\s+|[^\w\s]',s)
for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
    if tag=='equal': continue
    for k in range(max(i2-i1,j2-j1)):
        x=a[i1+k] if i1+k<i2 else None; y=b[j1+k] if j1+k<j2 else None
        if x is None: print(f'+ {j1+k+1}: {y}'); continue
        if y is None: print(f'- {i1+k+1}: {x}'); continue
        p,q=tok(x),tok(y); m=difflib.SequenceMatcher(None,p,q,autojunk=False); 
        if m.ratio()<.3: print(f'- {i1+k+1}: {x}\n+ {j1+k+1}: {y}'); continue
        out=[]; ops=[o for o in m.get_opcodes()]
        # merge near changes
        cur=None; groups=[]
        for t,s1,s2,r1,r2 in ops:
            if t=='equal': continue
            if cur and len(''.join(p[cur[1]:s1]))<14: cur[1]=s2; cur[3]=r2
            else:
                cur=[s1,s2,r1,r2]; groups.append(cur)
        for s1,s2,r1,r2 in groups:
            pre=''.join(p[:s1])[-ctx:]; post=''.join(p[s2:])[:ctx//2]
            out.append(f'   …{pre}[-{"".join(p[s1:s2])}-]{{+{"".join(q[r1:r2])}+}}{post}…')
        print(f'~ {i1+k+1}->{j1+k+1}'); print('\n'.join(out))

#!/usr/bin/env python3
"""grid.py out.png width columns file... : pictures of one width in rows"""
import sys
from PIL import Image
o,w,c=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); ims=[Image.open(f).convert('RGB') for f in sys.argv[4:]]; ims=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in ims]
rows=[ims[k:k+c] for k in range(0,len(ims),c)]; S=Image.new('RGB',(c*(w+8),sum(max(i.height for i in r)+8 for r in rows)),(110,110,110)); y=0
for r in rows:
    for k,i in enumerate(r): S.paste(i,(k*(w+8),y))
    y+=max(i.height for i in r)+8
S.save(o); print(o,S.size)

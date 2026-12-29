#!/usr/bin/env python3
"""sheet.py out.png height file... : lay pictures side by side"""
import sys
from PIL import Image
o,h=sys.argv[1],int(sys.argv[2]); ims=[Image.open(f).convert('RGB') for f in sys.argv[3:]]
ims=[i.resize((max(1,int(i.width*h/i.height)),h),Image.LANCZOS) for i in ims]
s=Image.new('RGB',(sum(i.width+8 for i in ims),h),(90,90,90)); x=0
for i in ims: s.paste(i,(x,0)); x+=i.width+8
s.save(o); print(o,s.size)

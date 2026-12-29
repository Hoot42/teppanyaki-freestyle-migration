#!/usr/bin/env python3
"""diff.py base.png other.png [out.png] : how many pixels moved and by how much; out = difference x8"""
import sys, numpy as np
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int); b=np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(int)
d=np.abs(a-b).max(2); print(sys.argv[2].split('/')[-1],'mean %.2f  max %d  >2: %.1f%%  >5: %.1f%%  >10: %.1f%%  >25: %.2f%%'%(np.abs(a-b).mean(),d.max(),*(100*(d>k).mean() for k in (2,5,10,25))))
if len(sys.argv)>3: Image.fromarray(np.clip(np.abs(a-b)*8,0,255).astype('uint8')).save(sys.argv[3])

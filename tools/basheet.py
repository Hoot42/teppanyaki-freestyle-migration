#!/usr/bin/env python3
"""basheet.py <dir> <out.png> [phone level] [pc level] : the labelled before/after sheet from tools/beforeafter.js"""
import sys,os
from PIL import Image, ImageDraw, ImageFont
d,out=sys.argv[1:3]; lp=sys.argv[3] if len(sys.argv)>3 else 'harbor4'; ld=sys.argv[4] if len(sys.argv)>4 else 'bamboo2'
B='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; N='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
f=lambda p,s: ImageFont.truetype(p,s) if os.path.exists(p) else ImageFont.load_default(s)
G=36; PW=760; W=PW*2+G*3; im=[Image.open(f'{d}/{k}-{p}-{l}.png').convert('RGB') for k,p,l in [('old','iphoneP',lp),('new','iphoneP',lp),('old','desk',ld),('new','desk',ld)]]
ph=[i.resize((PW,round(i.height*PW/i.width)),Image.LANCZOS) for i in im[:2]]
pc=[i.resize((PW,round(i.height*PW/i.width)),Image.LANCZOS) for i in im[2:]]
def zoom(i,box,w):                                                            # box as shares of the picture, shown larger with hard pixels kept
    c=i.crop(tuple(round(v*s) for v,s in zip(box,(i.width,i.height)*2))); return c.resize((w,round(c.height*w/c.width)),Image.BICUBIC)
zb=(.30,.20,.62,.50); zo=[zoom(i,zb,PW) for i in im[2:]]
LH=92; H=G+LH+ph[0].height+G+LH+pc[0].height+14+zo[0].height+G
s=Image.new('RGB',(W,H),(28,20,30)); q=ImageDraw.Draw(s)
def label(x,y,a,b): q.text((x,y),a,font=f(B,34),fill=(255,244,226)); q.text((x,y+46),b,font=f(N,25),fill=(220,196,190))
y=G; label(G,y,'Phone, before','154 × 263 pixels, after 10 seconds at 30 fps'); label(G*2+PW,y,'Phone, now','780 × 1328 pixels, never below 399 × 680'); y+=LH
for k,i in enumerate(ph): s.paste(i,(G+k*(PW+G),y))
y+=ph[0].height+G; label(G,y,'PC, before','507 × 285 pixels, after 10 seconds at 30 fps'); label(G*2+PW,y,'PC, now','1920 × 1080 averaged down, never below 819 × 461'); y+=LH
for k,i in enumerate(pc): s.paste(i,(G+k*(PW+G),y))
y+=pc[0].height+14
for k,i in enumerate(zo): s.paste(i,(G+k*(PW+G),y))
s.save(out); print(out,s.size)

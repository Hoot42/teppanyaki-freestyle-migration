"""python3 contrast.py <tag> <profiles...>  reads the CT=1 pictures: contrast (WCAG ratio) between the letters and the pixels right around them (1.5 css px ring, outline and shadow included)"""
import sys,json,glob,os,re,numpy as np
from PIL import Image
D='out/ct/'; tag,profs=sys.argv[1],sys.argv[2:]
DPR={'iphoneP':3,'iphoneL':3,'seL':2,'sePortrait':2,'smallP':3,'smallL':3,'pixelP':2.625,'pixelL':2.625,'iphoneP50':3,'iphoneL50':3,'iphoneLcover':3}
def lum(a):
    v=a[...,:3].astype(np.float32)/255; v=np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4); return v@np.array([.2126,.7152,.0722],np.float32)
def grow(m,r):
    o=m.copy()
    for _ in range(r):
        p=o.copy(); p[1:]|=o[:-1]; p[:-1]|=o[1:]; p[:,1:]|=o[:,:-1]; p[:,:-1]|=o[:,1:]; o=p
    return o
for pr in profs:
    acc={}
    for f in sorted(glob.glob(D+f'{tag}-{pr}-*.json')):
        st=os.path.basename(f)[len(tag)+len(pr)+2:-5]; A=np.asarray(Image.open(f[:-5]+'-a.png').convert('RGB')); B=np.asarray(Image.open(f[:-5]+'-b.png').convert('RGB')); k=DPR[pr]; la,lb=lum(A),lum(B)
        for q in json.load(open(f)):
            if q['o']<.6: continue
            gs=[];rs=[]
            for r in q['rs']:
                x0,y0,x1,y1=[int(round(v*k)) for v in r]; x0=max(0,x0-5); y0=max(0,y0-5); x1=min(A.shape[1],x1+5); y1=min(A.shape[0],y1+5)
                if x1-x0<6 or y1-y0<6: continue
                a,b=A[y0:y1,x0:x1].astype(int),B[y0:y1,x0:x1].astype(int); d=np.abs(a-b).sum(-1); g=d>max(60,d.max()*.7)
                if g.sum()<20: continue
                any_=d>18; ring=grow(any_,max(1,int(round(1.5*k))))&~any_; gs.append(la[y0:y1,x0:x1][g]); rs.append(lb[y0:y1,x0:x1][ring])
            if not gs: continue
            g=float(np.median(np.concatenate(gs))); r=np.concatenate(rs); c=(np.maximum(g,r)+.05)/(np.minimum(g,r)+.05)
            key=re.sub(r'\.(on|up|k-\w+)','',q['n']); acc.setdefault(key,[]).append((float(np.percentile(c,10)),float(np.median(c)),float((c<3).mean()),q['fs'],st,q['t']))
    print('==',tag,pr); 
    for key,v in sorted(acc.items(),key=lambda x:min(y[0] for y in x[1])):
        w=min(v); 
        print(f"  {key[:44]:44} n={len(v):2} worst tenth of the edge {w[0]:4.1f}:1, median {w[1]:4.1f}:1, under 3:1 {w[2]*100:3.0f}% | {w[3]}px in {w[4]} \"{w[5][:26]}\"")

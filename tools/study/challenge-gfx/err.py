import sys,json,numpy as np
from PIL import Image
def gaussian_filter(a,s):
    if s<=0: return a
    r=int(3*s+1); x=np.arange(-r,r+1); k=np.exp(-x*x/(2*s*s)); k/=k.sum()
    for ax in (0,1):
        p=np.pad(a,[(r,r) if i==ax else (0,0) for i in (0,1)],'edge'); o=np.zeros_like(a)
        for i,w in enumerate(k): o+=w*(p[i:i+a.shape[0]] if ax==0 else p[:,i:i+a.shape[1]])
        a=o
    return a
"""err.py tag ... : my own error: mean |difference of lightness L*| against ref after a blur of half a CSS pixel (what an eye still resolves at arm's length). shown = how the browser shows it (bilinear stretch to the screen's pixels)"""
B='out/err-'
def lab(a): y=((a/255.)**2.2)@np.array([.2126,.7152,.0722]); return np.where(y>.008856,116*np.cbrt(y)-16,903.3*y)
for t in sys.argv[1:]:
    I=json.load(open(B+t+'/info.json')); css=I['css']; ref=I['v']['ref']; dp=float(__import__('os').environ.get('DPR',0)) or ref['w']/css[0]; W,H=round(css[0]*dp),round(css[1]*dp); k=dp
    def load(n): v=I['v'][n]; i=Image.fromarray(np.fromfile(f'{B}{t}/{n}.rgb',np.uint8).reshape(v['h'],v['w'],3)); return i if i.size==(W,H) else i.resize((W,H),Image.LANCZOS if n=='ref' else Image.BILINEAR)
    r=gaussian_filter(lab(np.asarray(load('ref'),float)),.5*k); out=[]
    for n in I['v']:
        if n=='ref': continue
        a=gaussian_filter(lab(np.asarray(load(n),float)),.5*k); d=np.abs(a-r); out.append(f"{n} {d.mean():.2f} (guests' band {d[int(.32*H):int(.52*H)].mean():.2f}, worst 5 % {np.sort(d.ravel())[int(.95*d.size):].mean():.1f})")
    print(t,'|',' | '.join(out))

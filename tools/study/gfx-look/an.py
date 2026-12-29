#!/usr/bin/env python3
"""Measures. an.py <data dir> <ref name> <id name> <ppd> names...
rms   : root mean square difference to the reference, in 8-bit steps (0..255), after enlarging to the device's pixels as the browser does (bilinear)
vis   : the same in CIE L* units after the eye's own blur (contrast sensitivity, FLIP's luminance filter) at a normal viewing distance: what a person can see. ~0.3 = just visible, 1 = plain, 2+ = ugly
hf    : energy finer than 2 CSS px that the reference does not have (noise and jaggies only), 8-bit steps
regions: 1 faces 2 hair 3 clothes 4 grill 5 counter 6 food 7 chef 8 background 9 other; shadow = pixels in a soft shadow edge"""
import sys,json,os
import numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(HERE,'data')
def load(d,n):
    m=json.load(open(os.path.join(D,d,n+'.json'))); return np.fromfile(os.path.join(D,d,n+'.rgb'),np.uint8).reshape(m['h'],m['w'],3)
def fit(a,w,h,mode=Image.BILINEAR):
    if a.shape[1]==w and a.shape[0]==h: return a.astype(np.float32)
    big=a.shape[1]>w; return np.asarray(Image.fromarray(a).resize((w,h),Image.BOX if big else mode)).astype(np.float32)
def lin(x): x=x/255.; return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def Lab(img):
    r=lin(img); M=np.array([[.4124564,.3575761,.1804375],[.2126729,.7151522,.0721750],[.0193339,.1191920,.9503041]],np.float32); xyz=r@M.T/np.array([.95047,1.,1.08883],np.float32)
    f=np.where(xyz>.008856,np.cbrt(np.maximum(xyz,1e-9)),7.787*xyz+16/116); return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
def csf(z,ppd,b=.0047):
    h,w=z.shape; fy=np.fft.fftfreq(h)*ppd; fx=np.fft.rfftfreq(w)*ppd; F=np.exp(-b*(fy[:,None]**2+fx[None]**2)); return np.fft.irfft2(np.fft.rfft2(z)*F,s=(h,w))
def gauss(z,s):
    h,w=z.shape; fy=np.fft.fftfreq(h); fx=np.fft.rfftfreq(w); F=np.exp(-2*np.pi**2*s*s*(fy[:,None]**2+fx[None]**2)); return np.fft.irfft2(np.fft.rfft2(z)*F,s=(h,w))
LUM=np.array([.2126,.7152,.0722],np.float32)
def regions(idimg,w,h):
    a=np.asarray(Image.fromarray(idimg).resize((w,h),Image.NEAREST)); rid=np.rint(a[...,0]/255*16).astype(int); sh=a[...,1]/255.; on=a[...,2]>128
    R={'faces':rid==1,'hair':rid==2,'clothes':rid==3,'grill':rid==4,'counter':rid==5,'food':rid==6,'chef':rid==7,'backgr':(rid==0)|(rid>=8)}
    # keep off region borders by 1 px so that edges are counted once, under 'edges'
    e=np.zeros_like(rid,bool); e[:,1:]|=rid[:,1:]!=rid[:,:-1]; e[:,:-1]|=rid[:,1:]!=rid[:,:-1]; e[1:]|=rid[1:]!=rid[:-1]; e[:-1]|=rid[1:]!=rid[:-1]
    for k in R: R[k]=R[k]&~e
    R['edges']=e; R['shadow']=on&(sh>.03)&(sh<.97)&(rid!=8); R['ALL']=np.ones_like(e); return R
def measure(a,ref,R,ppd,css):
    """css = device px per CSS px"""
    d=(a-ref); dl=d@LUM; La,Lr=Lab(a),Lab(ref); v=np.stack([csf(La[...,0]-Lr[...,0],ppd),],-1)[...,0]; hf=dl-gauss(dl,css*1.0)
    out={}
    for k,m in R.items():
        n=m.sum(); 
        if n<200: continue
        out[k]=(float(np.sqrt((dl[m]**2).mean())),float(np.sqrt((v[m]**2).mean())),float(np.sqrt((hf[m]**2).mean())))
    return out,np.abs(v)
KEYS=['ALL','faces','hair','clothes','food','chef','grill','shadow','counter','backgr','edges']
def table(d,refn,idn,ppd,names,css,out=None):
    ref=load(d,refn); h,w=ref.shape[:2]; ref=ref.astype(np.float32); R=regions(load(d,idn),w,h); rows={}
    for n in names:
        q,_=measure(fit(load(d,n),w,h),ref,R,ppd,css); rows[n]=q
    for i,t in enumerate(['rms (8-bit steps)','vis (L*, what the eye sees)','hf (fine noise, 8-bit steps)']):
        print('\n'+d,t); print('%-22s'%''+''.join('%9s'%k for k in KEYS))
        for n in names: print('%-22s'%n+''.join('%9s'%('%.2f'%rows[n][k][i] if k in rows[n] else '-') for k in KEYS))
    return rows
if __name__=='__main__':
    d,ref,idn,ppd,css=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]),float(sys.argv[5]); table(d,ref,idn,ppd,sys.argv[6:],css)

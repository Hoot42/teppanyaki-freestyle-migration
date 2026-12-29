import sys,json,numpy as np
sys.argv=['x']; exec(open('tools/study/challenge-gfx/err.py').read().split('for t in sys.argv')[0])
def L(t,n):
    I=json.load(open(B+t+'/info.json'))['v'][n]; return np.fromfile(f'{B}{t}/{n}.rgb',np.uint8).reshape(I['h'],I['w'],3)
W={'pH':[(360,190,80,42),(528,190,80,42)],'pA':[(700,196,62,40)]}
for k,boxes in W.items():
    for v in ('full','noeye','noavg','nodith'):
        a=gaussian_filter(lab(L(f'{k}-{v}','best').astype(float)),.5); r=gaussian_filter(lab(L(f'{k}-{v}','ref').astype(float)),.5); d=np.abs(a-r)
        print(k,v,' eye boxes:',' '.join(f'{d[y:y+h,x:x+w].mean():.2f}' for x,y,w,h in boxes))

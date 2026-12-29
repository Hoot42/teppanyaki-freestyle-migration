import sys,json,numpy as np
A=sys.argv[1:]; exec(open('tools/study/challenge-gfx/err.py').read().split('for t in sys.argv')[0])
def L(t,n,S):
    I=json.load(open(B+t+'/info.json'))['v'][n]; i=Image.fromarray(np.fromfile(f'{B}{t}/{n}.rgb',np.uint8).reshape(I['h'],I['w'],3)); return np.asarray(i.resize(S,Image.BILINEAR),float)
for t in A:
    S=(390,664); r=gaussian_filter(lab(L(t,'ref',S)),2); out=[]
    for n in ('step3','bottom'):
        a=gaussian_filter(lab(L(t,n,S)),2); d=np.abs(a-r)[int(.02*664):int(.36*664)]; out.append(f'{n} {d.mean():.2f}, mean lightness {a[13:239].mean():.1f}')
    print(t,'background (top third), after a 2 CSS px blur:',' | '.join(out),'| ideal lightness %.1f'%r[13:239].mean())

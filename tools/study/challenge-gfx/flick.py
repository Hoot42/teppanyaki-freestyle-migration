import sys,json,numpy as np
from PIL import Image
B='out/err-'
for t in sys.argv[1:]:
    I=json.load(open(B+t+'/info.json'))['v']; W,H=I['ref@0']['w'],I['ref@0']['h']
    L=lambda n:np.asarray(Image.fromarray(np.fromfile(f'{B}{t}/{n}.rgb',np.uint8).reshape(I[n]['h'],I[n]['w'],3)).resize((W,H),Image.BILINEAR),float)
    r=L('ref@1')-L('ref@0'); print(t,'true change of the ideal picture %.2f'%np.abs(r).mean())
    for n in sorted({k.split('@')[0] for k in I}-{'ref'}):
        d=np.abs(L(n+'@1')-L(n+'@0')-r); m=d.max(2); print(f'   {n:8s} false change {d.mean():.2f} levels, pixels wrong by more than 16: {100*(m>16).mean():.2f} %, by more than 40: {100*(m>40).mean():.2f} %')

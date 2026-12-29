#!/usr/bin/env python3
"""Split the single published page into editable source files + a template. Usage: split.py page.html srcdir"""
import re,sys,os
page,out=sys.argv[1],sys.argv[2]; os.makedirs(out,exist_ok=True)
t=open(page,encoding='utf-8',newline='').read()
names=['00_core','10_geo','20_gl','30_verbs','40_game','50_set','51_guests','52_food','53_chef','54_fx','60_r_egg','61_r_onion','62_r_shrimp','63_r_steak','64_r_rice','65_r_quick','66_r_dessert','70_tricks','72_career','74_train','76_events','80_audio','85_ui','90_bot','99_main']
body=t.index('<body>')
parts=[];pos=body;i=0
tpl=t[:body]
# styles
m=re.search(r'<style>\n(.*?)</style>',tpl,re.S)
open(os.path.join(out,'style.css'),'w',encoding='utf-8',newline='').write(m.group(1))
tpl=tpl[:m.start(1)]+'@@style.css@@'+tpl[m.end(1):]
rest=t[body:]
res=[];last=0;n=0
for m in re.finditer(r'<script>\n(.*?)</script>',rest,re.S):
    s=m.group(1)
    print(n, len(s), s[:110].replace('\n',' | '))
    res.append(rest[last:m.start(1)]); res.append(s); last=m.end(1); n+=1
res.append(rest[last:])
print('scripts',n)
if n==len(names):
    o=tpl
    for k in range(n):
        o+=res[2*k]+'@@%s.js@@'%names[k]
        open(os.path.join(out,names[k]+'.js'),'w',encoding='utf-8',newline='').write(res[2*k+1])
    o+=res[-1]
    open(os.path.join(out,'page.html'),'w',encoding='utf-8',newline='').write(o)

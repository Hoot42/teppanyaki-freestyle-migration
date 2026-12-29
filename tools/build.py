#!/usr/bin/env python3
"""Join src/ into one page and check it (syntax, unknown names). Usage: build.py [out.html]   default: index.html in the project folder"""
import re,sys,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=os.path.join(root,'src'); out=sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'index.html')
rd=lambda f:open(os.path.join(src,f),encoding='utf-8',newline='').read()
t=re.sub(r'@@([\w.]+)@@',lambda m:rd(m.group(1)),rd('page.html'))
open(out,'w',encoding='utf-8',newline='').write(t); print(out,len(t.encode()))
import subprocess,tempfile,shutil
if not shutil.which('node'): print('no Node here: the page is written, but not checked'); sys.exit(0)
bad=0
for i,js in enumerate(re.findall(r'<script(?![^>]*\bsrc=)(?![^>]*type="(?:application|text)/(?:json|plain|x-)[^"]*")[^>]*>(.*?)</script>',t,re.S)):
    f=tempfile.NamedTemporaryFile('w',suffix='.js',delete=False,encoding='utf-8'); f.write(js); f.close()
    r=subprocess.run(['node','--check',f.name],capture_output=True,text=True); os.unlink(f.name)
    if r.returncode: bad=1; print('SYNTAX ERROR in script',i,r.stderr[:600])
r=subprocess.run(['node',os.path.join(root,'tools','lint.js'),src],capture_output=True,text=True); print(r.stdout.strip()[:1500]); bad=bad or r.returncode
print('scripts parse' if not bad else 'BROKEN PAGE'); sys.exit(bad)

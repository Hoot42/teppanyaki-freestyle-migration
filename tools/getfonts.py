#!/usr/bin/env python3
"""A local copy of the two web fonts the page uses, so that the checks measure words at their real width.
Usage: getfonts.py   -> tools/fonts/ (about 200 small files, not saved in git). Fetches only the parts whose characters occur in src/, and only what is missing.
Without the copy the checks still run, with the system's fonts."""
import os,re,subprocess,sys
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out=os.path.join(root,'tools','fonts'); css=os.path.join(out,'css2.css')
SHEET='https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700;900&display=swap'
BROWSER='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'   # the style sheet is cut into parts only for a browser that knows woff2
os.makedirs(os.path.join(out,'files'),exist_ok=True)
if not os.path.exists(css): subprocess.run(['curl','-fsS','-m','60','-A',BROWSER,'-o',css,SHEET],check=True)
chars={ord(c) for f in os.listdir(os.path.join(root,'src')) for c in open(os.path.join(root,'src',f),encoding='utf-8').read() if ord(c)>31}
name=lambda u:os.path.join(out,'files',u.replace('https://fonts.gstatic.com/','').replace('/','_')); need=[]
for face in re.findall(r'@font-face \{(.*?)\}',open(css,encoding='utf-8').read(),re.S):
    url=re.search(r'url\(([^)]+)\)',face).group(1); r=re.search(r'unicode-range: ([^;]+)',face); hit=not r
    for part in r.group(1).split(',') if r else []:
        a,_,b=part.strip()[2:].partition('-'); hit=hit or any(int(a,16)<=c<=int(b or a,16) for c in chars)
    if hit: need.append(url)
miss=[u for u in need if not os.path.exists(name(u)) or not os.path.getsize(name(u))]
print(len(need),'font files needed,',len(miss),'to fetch')
if miss: sys.exit(subprocess.run(['curl','-fsS','-m','300','--parallel','--parallel-max','8','-K','-'],input=''.join(f'url = "{u}"\noutput = "{name(u)}"\n' for u in miss),text=True).returncode)

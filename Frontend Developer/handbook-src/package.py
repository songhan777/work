from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from pypdf import PdfReader
import re, json
out=Path('output')
stem='前端算法技术手册'
files=[out/(stem+'.html'),out/'pdf'/(stem+'.pdf'),out/(stem+'.md'),out/'algorithms.mts',out/'lookup-bench.mjs']
doc=files[2].read_text(encoding='utf8')
data=[list(map(int,r.split())) for r in re.findall(r'^\d+(?: \d+){4}$',doc,re.M)]
assert len(data)==21
for col,d in zip(zip(*data),[1e6,256e3,256e3,256*8192,256*8192]):
 print([sorted(col)[idx]/d for idx in [10,19]])
 for idx in [10,19]:
  assert ('%.4f' if d==1e6 else '%.3f')%(sorted(col)[idx]/d) in doc
pdf=PdfReader(files[1])
for i in range(11):
 assert ('/ch-%02d'%i) in pdf.named_destinations
assert len(pdf.pages)==50
html=files[0].read_text(encoding='utf8')
assert not re.search('(?:<script[^>]+src=|<link[^>]*stylesheet|<img[^>]+src=)',html)
names=re.findall(r'<h[23] id="([^"]+)"',html)
assert len(names)==len(set(names))==65
assert len(re.findall(r'(?m)^\x60\x60\x60ts$',doc))==38
assert all('E:\\work' not in f.read_text(encoding='utf8') for f in files if f.suffix!='.pdf')
outfile=out/(stem+'-完整资料包.zip')
with ZipFile(outfile,'w',compression=ZIP_DEFLATED) as z:
 for f in files:z.write(f,arcname=f.name)
with ZipFile(outfile) as z:
 assert z.testzip() is None
 for f in files:assert f.read_bytes()==z.read(f.name)
 print(z.namelist(),outfile.stat().st_size)


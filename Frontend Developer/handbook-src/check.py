from pathlib import Path
from pypdf import PdfReader
import json,sys,subprocess
from PIL import Image,ImageDraw
t=Path('tmp/pdfs')
f=next(Path('output/pdf').glob('*.pdf')) if 'final' in sys.argv else t/'pass.pdf'
pdf=PdfReader(str(f))
dest=[pdf.get_destination_page_number(pdf.named_destinations['/ch-%02d'%i])+1 for i in range(11)]
print(dest,len(pdf.pages))
if 'first' in sys.argv:
 (t/'pg.txt').write_text(json.dumps(dest,separators=(',',':')))
else:
 assert dest==json.loads((t/'pg.txt').read_text())
urls=set()
for i,p in enumerate(pdf.pages):
 for a in p.get('/Annots',[]):
  x=a.get_object().get('/A',{})
  if '/URI' in x: urls.add(x['/URI'])
 text=p.extract_text().split('前端算法技术手册 FRONTEND')[0].strip()
 if len(text)<300 or '图解 0' in text or '�' in text or '□' in text:print(i+1,len(text),text[:48])
print('urls',len(urls))
subprocess.run(['pdftoppm','-scale-to','480','-png',str(f),str(t/'page')],check=True)
for k in range(0,len(pdf.pages),16):
 full=Image.new('RGB',(4*352,4*508),'#d5dedf')
 d=ImageDraw.Draw(full)
 for i in range(k,min(k+16,len(pdf.pages))):
  im=Image.open(t/('page-%02d.png'%(i+1)))
  x,y=(i%4)*352,((i-k)//4)*508
  full.paste(im,(x+6,y+5));d.text((x+10,y+486),'P'+str(i+1),fill='black')
 full.save(t/('view'+str(k//16)+'.png'))


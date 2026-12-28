import ast,sys,zipfile,re,json,base64,subprocess,tempfile,html.parser,collections
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here/'vendor'))
import yaml
from lxml import html as h
from pypdf import PdfReader
root=here.parent/'FDE'
app=root/'example-project'
page=(root/'fde-production-guide.html').read_text(encoding='utf8')
doc=h.fromstring(page)
class Strict(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack=[]
    def handle_starttag(self,tag,attrs):
        assert len(dict(attrs))==len(attrs),(tag,attrs[:2])
        if tag not in {'hr','meta','link','img','br','input','source','col','wbr'}:
            self.stack.append(tag)
    def handle_endtag(self,tag):
        assert self.stack.pop()==tag, (tag,self.stack[-3:])
for text in (page,(app/'app/console.html').read_text(encoding='utf8')):
    check=Strict();check.feed(text);check.close();assert not check.stack
for tag in ['life','swim','gate','arch','agent','rag','sequence','access','deploy','cicd','recover']:
    assert '{{'+tag+'}}' not in page
assert all(not doc.xpath(s) for s in ['//script[@src]','//img[@src]','//link[@rel="stylesheet"]','//iframe','//a[@href=""]'])
assert not re.search(r'(?i)sk-[a-zA-Z0-9_]{28}|-----BEGIN (?:RSA )?PRIVATE KEY-----|eyJ[a-zA-Z0-9]{10,}\.',page)
for table in doc.xpath('//table'):
    cols=len(table.xpath('.//th'))
    assert all(len(row.xpath('./td'))==cols for row in table.xpath('.//tbody/tr'))
assert len(doc.xpath('//div[@class="ops-template"]'))==14
assert len(doc.xpath('//div[@class="ops-step"]'))==15
for p in app.rglob('*.py'):ast.parse(p.read_text(encoding='utf8'))
for p in [app/'compose.yaml',app/'.github/workflows/ci.yml',app/'infra/k8s.yaml']:
    docs=list(yaml.load_all(p.read_text(encoding='utf-8'),Loader=yaml.BaseLoader))
    if p.name=='k8s.yaml':
        assert [r['kind'] for r in docs]==['PersistentVolumeClaim','Deployment','Service']
        pod=docs[1]['spec']['template']
        assert docs[2]['spec']['selector']==pod['metadata']['labels']==docs[1]['spec']['selector']['matchLabels']
        c=pod['spec']['containers'][0]
        assert c['ports'][0]['name']==docs[2]['spec']['ports'][0]['targetPort']
        assert pod['spec']['volumes'][0]['persistentVolumeClaim']['claimName']==docs[0]['metadata']['name']
        assert c['image']==yaml.safe_load((app/'compose.yaml').read_text(encoding='utf-8'))['services']['api']['image']
    if p.name=='ci.yml':assert docs[0]['jobs']['lab']['needs']=='test'
source={p.relative_to(root).as_posix():p.read_bytes() for p in app.rglob('*') if p.is_file()}
print('files',len(source),'py',len(list(app.rglob("*.py"))))
with zipfile.ZipFile(here/'from-html.zip') as z:
    assert not z.testzip()
    assert source=={x:z.read(x) for x in z.namelist()}
    with tempfile.TemporaryDirectory(dir=here) as t:
        z.extractall(t)
        cwd=Path(t)/'example-project'
        for args in [['demo.py'],['evaluate.py'],['-m','app.agent'],['-m','unittest','discover','-s','tests']]:
            r=subprocess.run([sys.executable,'-B','-S',*args],cwd=cwd,capture_output=True,check=True,encoding='utf8')
            if args[0]=='evaluate.py': print(r.stdout)
            if args[-1]=='tests':print(r.stderr)
assert (here/'from-html.zip').read_bytes()==base64.b64decode(doc.xpath('//a[@id="download"]/@href')[0].split(',',1)[1])
for el in doc.xpath('//details[@class="source"]'):
    n=el.xpath('summary')[0].text_content().split('　')[0]
    value=el.xpath('.//pre/code')[0].text_content()
    assert value==source['example-project/'+n].decode().replace('\r\n','\n'),n
for el in doc.xpath('//section[@id="ch8"]//pre/code[@class="language-python"]'):
    text=el.text_content();ast.parse(text)
    assert subprocess.check_output([sys.executable,'-B','-c',text],encoding='utf8').strip()=='Recall@5 = 75.0%, n = 2'
v=json.loads((here/'results.json').read_text())
assert not any(v[k] for k in ['errors','overflows','svg','downloads'])
assert len(v['checks'])==10
c=json.loads((here/'console-test.json').read_text());assert c['ok'] and c['cleanExit'] and len(c['passed'])==11
pdf=PdfReader(here/'print-check.pdf')
pages=[p.extract_text() for p in pdf.pages]
assert all(s.strip() for s in pages)
full=''.join(''.join(pages).split())
assert all(s in full for s in ('CHAPTER01','CHAPTER10','ticket_status','classDesk','defpropose_with_model','参考资料与使用说明'))
print('pdf pages',len(pages),'shortest',min(map(len,pages)))
print('All checks passed.')

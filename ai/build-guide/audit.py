"""V3 本地复核。先生成页面、运行浏览器检查和工作台联调，再核对两个版本的下载文件。"""
import ast
import base64
import html.parser
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from textwrap import dedent
from urllib.parse import quote

from package import here, root, app, workspace, sample_files, check_embedded, check_zip, smoke, verify_v1
import field
import practices
import prod

sys.path.insert(0, str(workspace/'.fde-qa'/'vendor'))
sys.path.insert(1, str(here/'vendor'))
import yaml
import html5lib
from lxml import html as h
from pypdf import PdfReader

verify_v1()
legacy = root / 'legacy-v2'
page = (root/'fde-production-guide.html').read_text(encoding='utf8')
doc = h.fromstring(page)
class Strict(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack=[]
    def handle_starttag(self,tag,attrs):
        assert len(dict(attrs))==len(attrs),(tag,attrs[:2])
        if tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}:
            self.stack.append(tag)
    def handle_endtag(self,tag):
        assert self.stack.pop()==tag, (tag,self.stack[-3:])
frontend = (app/'frontend/index.html').read_text(encoding='utf8')
for text in (page,(legacy/'app/console.html').read_text(encoding='utf8'),frontend):
    check=Strict();check.feed(text);check.close();assert not check.stack
    parser=html5lib.HTMLParser()
    parser.parse(text)
    assert not parser.errors, str(parser.errors[:3])[:400]
ui = h.fromstring(frontend)
ui_ids = ui.xpath('//@id')
assert len(ui_ids) == len(set(ui_ids)), '工作台有重复 id'
assert all(x[1:] in ui_ids for x in ui.xpath('//use[starts-with(@href,"#")]/@href'))
for filename in ui.xpath('//img/@src | //script/@src | //link/@href'):
    item = app/'frontend'/filename
    assert item.is_file() and item.resolve().is_relative_to((app/'frontend').resolve()), filename
for tag in ['life','swim','gate','arch','agent','rag','sequence','access','deploy','cicd','recover']:
    assert '{{'+tag+'}}' not in page
assert all(not doc.xpath(s) for s in ['//script[@src]','//img[@src and not(starts-with(@src,"data:image/png;base64,"))]','//link[@rel="stylesheet"]','//iframe','//a[@href=""]'])
assert not re.search(r'(?i)sk-[a-zA-Z0-9_]{28}|-----BEGIN (?:RSA )?PRIVATE KEY-----|eyJ[a-zA-Z0-9]{10,}\.',page)

def read_json(p):
    return json.loads(p.read_text('utf8'))


for table in doc.xpath('//table'):
    rows = table.xpath('./thead/tr')
    if rows:
        cols = sum(int(k.get('colspan', 1)) for k in rows[0].xpath('./th|./td'))
        for row in table.xpath('./tbody/tr'):
            assert sum(int(k.get('colspan', 1)) for k in row.xpath('./th|./td')) == cols, row.text_content()[:55]

ids = doc.xpath('//@id')
assert len(set(ids)) == len(ids), '重复的 HTML id'
assert all(x[1:] in ids for x in doc.xpath('//a[starts-with(@href, "#")]/@href'))
assert all(len(doc.xpath(f'//section[@id="ch{n}"]/h2')) == 1 for n in range(1,35))
assert len(doc.xpath('//section[starts-with(@id,"ch")]/h2')) == 34
assert len(doc.xpath('//div[@class="ops-template"]')) >= 18
assert len(doc.xpath('//div[@class="ops-step"]')) >= 15
tasks = doc.xpath('//section[@id="ch16"]//input[@data-task]/@data-task')
assert len(tasks) == len(set(tasks)) >= 24
assert all(sum(x.startswith(f'route{n}-') for x in tasks) >= 8 for n in (30,60,90))

# 核对静态仓库数据、评分计算、精读链接和浏览器展示对象。
snapshot = read_json(here/'snapshot.json')
research = read_json(root/'github-projects.json')
projects, weights = research['projects'], research['weights']
assert len(projects) == len(snapshot) >= 36
assert len({p['name'].casefold() for p in projects}) == len(projects)
assert sum(weights.values()) == 100
assert sorted(p['rank'] for p in projects) == list(range(1, len(projects)+1))
for original, p in zip(snapshot, projects, strict=True):
    assert all(p[k] == v for k,v in original.items()), p['name']
    assert re.fullmatch('[0-9a-f]{40}', p['sha'])
    assert p['criteria'].keys() == weights.keys()
    assert all(1 <= x <= 5 for x in p['criteria'].values())
    assert p['score'] == sum(p['criteria'][k]*w for k,w in weights.items())//5
    for ref in p['evidence']:
        start,end = map(int,re.fullmatch('L([0-9]+)-L([0-9]+)',ref['lines']).groups())
        assert 1 <= start <= end <= p['files_read'][ref['path']]
        url = f"{p['url']}/blob/{p['sha']}/{quote(ref['path'])}#{ref['lines']}"
        assert ref['url'] == url and url in page, url
cards = doc.xpath('//section[@id="ch11"]//article[@data-id]/@data-id')
assert sorted(map(int,cards)) == sorted(p['id'] for p in projects)
studies = doc.xpath('//section[@id="ch12"]//article[starts-with(@id, "study-")]/@id')
assert len(studies) >= 15
assert set(studies) == {'study-'+str(p['id']) for p in projects if p['evidence']}
print('projects',len(projects),'studies',len(studies),'tasks',len(tasks))

source = sample_files()
old = sample_files(legacy=True)
assert len(old) == 33
for files in (source,old):
    for name, path in files.items():
        if name.endswith('.py'): ast.parse(path.read_text(encoding='utf8'), filename=name)
        if name.endswith('.json'): read_json(path)
        if name.endswith(('.yaml','.yml')):
            assert all(yaml.safe_load_all(path.read_text(encoding='utf8'))), name
for p in [legacy/'compose.yaml',legacy/'.github/workflows/ci.yml',legacy/'infra/k8s.yaml']:
    docs=list(yaml.load_all(p.read_text(encoding='utf-8'),Loader=yaml.BaseLoader))
    if p.name=='k8s.yaml':
        assert [r['kind'] for r in docs]==['PersistentVolumeClaim','Deployment','Service']
        pod=docs[1]['spec']['template']
        assert docs[2]['spec']['selector']==pod['metadata']['labels']==docs[1]['spec']['selector']['matchLabels']
        c=pod['spec']['containers'][0]
        assert c['ports'][0]['name']==docs[2]['spec']['ports'][0]['targetPort']
        assert pod['spec']['volumes'][0]['persistentVolumeClaim']['claimName']==docs[0]['metadata']['name']
        assert c['image']==yaml.safe_load((legacy/'compose.yaml').read_text(encoding='utf-8'))['services']['api']['image']
    if p.name=='ci.yml':assert docs[0]['jobs']['lab']['needs']=='test'


# 默认离线检查只展开 YAML，不依赖运行中的 Docker。CLI 验证由 scripts/check_ops.py 独立进行。
services = yaml.safe_load((app/'compose.yaml').read_text('utf-8'))['services']
assert {'db','redis','migrate','api','worker','web','ollama','prometheus','grafana'} <= set(services)
for name in ('api','worker'):
    service = services[name]
    config = service['environment']
    assert config['PGUSER'] == 'beichen_app' and config['PGHOST'] == 'db'
    assert config['REDIS_HOST'] == 'redis'
    assert not {'POSTGRES_PASSWORD','ADMIN_PASSWORD'} & config.keys()
    assert service['depends_on']['migrate']['condition'] == 'service_completed_successfully'
    assert service['read_only'] is True
assert 'JWT_SECRET' not in services['worker']['environment']
assert 'WEBHOOK_TOKEN' not in services['api']['environment']
assert services['migrate']['restart'] == 'no'
for name,service in services.items():
    if 'image' in service:
        assert re.search(r'@sha256:[0-9a-f]{64}$',service['image']), name
    for port in service.get('ports', []):
        assert name in ('web','grafana') and port.startswith('127.0.0.1:'), name
    for mount in service.get('volumes', []):
        if mount.startswith('./'):
            local=mount.split(':')[0]
            assert (app/local).exists() and mount.endswith(':ro'), local
ci=yaml.safe_load((app/'.github/workflows/ci.yml').read_text('utf8'))
assert ci['jobs']['publish']['needs']=='test'
assert len(read_json(app/'monitoring/dashboard.json')['panels']) == 8
guide=(root/'configuration-guide.md').read_text('utf8')
for name, value in re.findall(r'^([A-Z][A-Z0-9_]*)=(.*)$',(app/'.env.example').read_text('utf8'),re.M):
    assert name in guide, '配置项没有说明 '+name
    if name.endswith(('_KEY','_PASSWORD','_TOKEN','_SECRET')):
        assert not value.strip(), '模板不得提供凭据 '+name
print('V3 files',len(source),'py',sum(k.endswith('.py') for k in source),'V2 files',len(old))
assert (here/'from-html.zip').read_bytes() == check_embedded(source)
assert (here/'from-legacy.zip').read_bytes() == check_embedded(old, legacy=True)
assert doc.xpath('//a[@id="download" and @download="legacy-v2.zip"]')
assert doc.xpath('//a[@id="download-v3" and @download="example-project.zip"]')
assert (here/'from-html.md').read_bytes() == (root/'templates.md').read_bytes()
for link in doc.xpath('//a[@download]'):
    name = link.get('download')
    if name in ('legacy-v2.zip','example-project.zip'):
        continue
    assert Path(name).name == name and name.endswith(('.json','.md')), name
    assert base64.b64decode(link.get('href').split(',',1)[1],validate=True) == (root/name).read_bytes(), name
for chapter, cls, paths in [(5,'source',old),(18,'v3-source',source)]:
    seen = set()
    elements = doc.xpath(f'//section[@id="ch{chapter}"]//details[contains(concat(" ",normalize-space(@class)," ")," {cls} ")]')
    for el in elements:
        if chapter == 5:
            filename = el.xpath('summary')[0].text_content().split('　')[0]
        else:
            assert el.get('id','').startswith('v3src-')
            filename = el.get('id').removeprefix('v3src-')
        n = 'example-project/'+filename
        assert n in paths and n not in seen, n
        seen.add(n)
        code = el.xpath('.//pre/code')
        assert len(code) == 1 and code[0].text_content() == paths[n].read_text('utf8'), n
    assert seen == set(paths), ('源码遗漏',sorted(set(paths)-seen))
with zipfile.ZipFile(here/'from-html.zip') as z:
    check_zip(z, source)
with zipfile.ZipFile(here/'from-legacy.zip') as z, tempfile.TemporaryDirectory(dir=here) as t:
    check_zip(z, old)
    z.extractall(t)
    smoke(Path(t)/'example-project')

# 先比对可信构建源码，再执行经核对的教学示例。禁止执行从 HTML 或上游仓库任意抽出的代码。
expected = {
    8: [(html.unescape(re.search(r'<pre><code class="language-python">(.*?)</code></pre>',
                                 prod.chapters[8],re.S)[1]), 'Recall@5 = 75.0%, n = 2')],
    14: [(code,result) for _,code,result in practices.examples],
    15: [(dedent(c['code']).strip(), c['key']+' ok') for c in field.cases],
}
assert len(expected[14]) >= 18 and len(expected[15]) >= 6
with tempfile.TemporaryDirectory(dir=here) as tmp:
    for chapter, cases in expected.items():
        examples = doc.xpath(f'//section[@id="ch{chapter}"]//pre/code[@class="language-python"]')
        for i,(tag,(code,answer)) in enumerate(zip(examples,cases,strict=True),1):
            assert tag.text_content() == code, (chapter,i)
            ast.parse(code)
            run = subprocess.run([sys.executable,'-I','-B','-S','-X','utf8','-c',code],cwd=tmp,
                                 capture_output=True,check=True,timeout=15,encoding='utf8')
            assert run.stdout.strip() == answer, (chapter,i,run.stdout)
        print('chapter',chapter,'examples',len(cases))

v = read_json(here/'results.json')
assert not any(v[k] for k in ['errors','overflows','svg','downloads'])
assert len(v['checks']) >= 10, v['checks']
c = read_json(here/'console-test.json')
assert c['ok'] is True and int(c['checks']) >= 12 and c['browser']
print('browser checks',len(v['checks']),'console checks',c['checks'])
pdf = PdfReader(here/'print-check.pdf')
pages = [p.extract_text() or '' for p in pdf.pages]
assert pages
empty = [i for i,s in enumerate(pages,1) if not s.strip()]
assert not empty, ('无可提取正文的打印页', empty)
full = ''.join(''.join(pages).split())
assert all(s in full for s in ('ticket_status','classDesk','defpropose_with_model'))
for n in (1,10,11,14,15,16,17,18,22,26,27,31,33,34):
    title = doc.xpath(f'//section[@id="ch{n}"]/h2')[0].text_content()
    assert ''.join(title.split()) in full, ('打印内容缺少章节标题',title)
print('pdf pages',len(pages),'nonempty',len(pages)-len(empty))
verify_v1()
print('All checks passed.')

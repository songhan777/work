"""Compare an optional independent 3.0 archive or baseline section fingerprints."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
from lxml import html
import json,sys
if not __debug__:raise RuntimeError("请关闭 -O 再开始检查")
repo=Path(__file__).resolve().parents[2]
edition=repo/'FDE'/'fde-production-guide.html'
manifest=repo/'build-guide'/'v30-reference.json'
baseline=repo/'fde-production-guide-v3.zip'
def check(raw):
    tree=html.fromstring(raw.decode('utf-8'))
    chapters=tree.xpath('//main//section[@id]')
    assert len(chapters)==34
    def digest(tag):return sha256(html.tostring(tag,encoding='utf-8',with_tail=False)).hexdigest()
    result={c.get('id'):digest(c) for c in chapters}
    result['dept-art']=digest(tree.xpath('//svg[@class="coverart"]')[0])
    result['downloads']={tag.get('download'):digest(tag) for tag in tree.xpath('//a[@download]')}
    assert len(result['downloads'])==20
    return result
if baseline.exists():
    assert sha256(baseline.read_bytes()).hexdigest()=='f220ced58d57b79e2be0353b99963fea4839c5ccd1085e7df1e59a6e27959da5'
    with ZipFile(baseline) as z:
        ref=check(z.read('FDE/fde-production-guide.html'))
        source=[k for k in z.namelist() if k.startswith(('FDE/example-project/','FDE/legacy-v2/'))]
        assert len(source)==78
        assert all(z.read(k)==(repo/k).read_bytes() for k in source)
    if '--record' in sys.argv:
        manifest.write_text(json.dumps(ref,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    assert ref==json.loads(manifest.read_text(encoding='utf8'))
else:ref=json.loads(manifest.read_text(encoding='utf8'))
now=check(edition.read_bytes())
assert now==ref,[k for k,v in ref.items() if now.get(k)!=v]
print("3.0 and 3.1 match for 34 section trees, original cover drawing and all 20 downloads")

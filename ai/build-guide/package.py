"""确认发货内容与离线 HTML 的下载文件一致。"""
import zipfile,hashlib,base64,subprocess,tempfile,sys,os,re
from pathlib import Path

workspace=Path(__file__).resolve().parents[1]
out=workspace/'FDE'
package=workspace/'fde-production-guide.zip'
files={p.relative_to(out).as_posix():p for p in out.rglob('*') if p.is_file()}
assert len(files)==30
assert all(f in files for f in ['README.md','quality-report.md','templates.md','fde-production-guide.html','example-project/.env.example','example-project/.github/workflows/ci.yml'])
assert not any(re.search(r'__pycache__|\.db$|(^|/)\.env$|\.venv|\.pyc$',name) for name in files)
page=files['fde-production-guide.html'].read_text('utf-8')
with tempfile.TemporaryDirectory(dir=workspace/'build-guide') as d:
    tmp=Path(d)/'inner.zip'
    tmp.write_bytes(base64.b64decode(re.search('data:application/zip;base64,([^"]+)',page).group(1)))
    with zipfile.ZipFile(tmp) as z:
        assert z.testzip() is None
        assert {n:z.read(n) for n in z.namelist()}=={n:p.read_bytes() for n,p in files.items() if n.startswith('example-project/')}
    assert base64.b64decode(re.search('data:text/markdown;charset=utf-8;base64,([^"]+)',page).group(1))==files['templates.md'].read_bytes()
    temp=Path(d)/'archive.zip'
    with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,p in sorted(files.items()):z.write(p,name)
    with zipfile.ZipFile(temp) as z:
        assert z.testzip() is None and len(z.namelist())==len(files)
        for name,p in files.items():assert z.read(name)==p.read_bytes()
        z.extractall(d)
    folder=Path(d)/'example-project'
    for cmd in (['demo.py'],['-m','app.agent'],['evaluate.py'],['-m','unittest','discover','-s','tests','-v']):
        result=subprocess.run([sys.executable,'-BS',*cmd],cwd=folder,capture_output=True,check=True)
        print('ok',cmd)
    temp.replace(package)
print(len(files),package,package.stat().st_size,hashlib.sha256(package.read_bytes()).hexdigest())

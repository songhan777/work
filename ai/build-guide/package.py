"""V3 release manifest. No external services are started by packaging."""
import base64,hashlib,io,os,re,json,sys,tempfile,zipfile,subprocess
from pathlib import Path
if not __debug__:raise RuntimeError('请关闭 -O 再检查')
here=Path(__file__).resolve().parent
workspace=here.parent
root=workspace/'FDE'
app=root/'example-project'
target=workspace/'fde-production-guide-v3.zip'
module=workspace/'beichen-v3.zip'
DOCS="""
README.md quality-report.md templates.md fde-production-guide.html github-research.md
github-projects.json project-comparison.md gap-analysis.md learning-roadmap.md references.md CHANGELOG.md
api-reference.md architecture.md configuration-guide.md deployment-guide.md frontend-guide.md
industry-v3.md model-guide.md performance.md production-checklist.md security-checklist.md troubleshooting.md
upgrade-v2-to-v3.md
""".split()
BUILD="""
README.md build.py package.py audit.py cover.py figs.py lab.py ops.py prod.py
curation.py deep.py library.py field.py practices.py roadmap.py snapshot.json diagrams3.py v3.py
desk-v3.png app.js ui.css v2.js v2.css v3.css verify.cjs view.cjs results.json console-test.json console-test.cjs
""".split()
V3="""
.dockerignore .env.example .gitignore compose.release.yaml compose.yaml Dockerfile Makefile requirements-v3.txt
.github/workflows/ci.yml README.md
backend/__init__.py backend/001_initial.sql backend/002_audit_trace.sql backend/api.py backend/auth.py
backend/business.py backend/chat.py backend/db.py backend/extract.py backend/import_v2.py backend/migrate.py
backend/models.py backend/rag.py backend/user_admin.py backend/vector_index.py backend/worker.py
deploy/nginx.conf frontend/blueprint.svg frontend/desk.css frontend/desk.js frontend/index.html frontend/north.svg
monitoring/alerts.yml monitoring/dashboard.json monitoring/grafana-dashboard.yaml monitoring/grafana-datasource.yaml
monitoring/prometheus.yml scripts/check_ops.py scripts/manage.py
tests_v3/__init__.py tests_v3/console.cjs tests_v3/evaluate.py tests_v3/live.py tests_v3/test_rag.py tests_v3/test_service.py
""".split()
def verify_v1():
    for path,sha in [('fde-production-guide.zip','5f9b815d26658e8787d6afc464362d2b745d35d29f51c0fc0104518fecd3d748'),
                     ('fde-production-guide-v2.zip','86352eb4b628ea9d70b5bd8a4bc662ed4efe42a7ea33113f8231e2b86f4fa3a8')]:
        z=workspace/path
        if z.is_file():assert hashlib.sha256(z.read_bytes()).hexdigest()==sha
def sample_files(legacy=False):
    from lab import INCLUDED
    directory=root/'legacy-v2' if legacy else app
    paths=INCLUDED if legacy else V3
    files={}
    for name in sorted(paths):
        p=directory/name
        assert p.is_file() and p.resolve().is_relative_to(directory.resolve()) and not p.is_symlink(),name
        assert p.name not in ('.env','runconfig.json') and p.suffix not in ('.db','.log','.key','.pem')
        files['example-project/'+name]=p
    assert len(files)==len(paths)
    return files
def pack(files):
    payload=io.BytesIO()
    with zipfile.ZipFile(payload,'w') as archive:
        for name,path in sorted(files.items()):
            assert path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(workspace)
            record=zipfile.ZipInfo(name,(2026,12,29,0,0,0))
            archive.writestr(record,path.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    return payload.getvalue()
def check_zip(z,files):
    assert z.testzip() is None and len(z.namelist())==len(files) and set(z.namelist())==set(files)
    for name,path in files.items():assert z.read(name)==path.read_bytes(),name
def check_embedded(files,legacy=False):
    name='legacy-v2.zip' if legacy else 'example-project.zip'
    page=(root/'fde-production-guide.html').read_text('utf8')
    tag=re.search(r'<a\b[^>]*\bdownload="'+re.escape(name)+r'"[^>]*>',page)
    raw=base64.b64decode(re.search(r'href="data:[^"]+?;base64,([^"]+)"',tag.group())[1],validate=True)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:check_zip(z,files)
    return raw
def smoke(cwd):
    env = dict(os.environ, PYTHONUTF8='1', PYTHONOPTIMIZE='0', PYTHONPATH='')
    for name in ('FDE_EMBED_MODEL', 'FDE_CHAT_MODEL', 'OPENAI_API_KEY', 'JWT_SECRET', 'DB_PATH'):
        env.pop(name, None)
    for args in (['demo.py'], ['-m','app.agent'], ['-m','app.workflow'], ['evaluate.py'],
                 ['evaluate_v2.py'], ['-m','unittest','discover','-s','tests','-v']):
        result = subprocess.run([sys.executable,'-B','-S',*args], cwd=cwd, env=env,
                                capture_output=True, encoding='utf8', timeout=120)
        if result.returncode:
            raise RuntimeError(f'{args} {result.stderr[-3000:]} {result.stdout[:600]}')
        if args[0] == 'evaluate_v2.py':
            report = json.loads(result.stdout)
            assert report['passed'] and not report['scope_or_version_errors']
        if args[-1] == '-v':
            print(result.stderr[-125:])
        print("ok", *args)



def main():
    verify_v1()
    old=sample_files(True)
    check_embedded(old,True)
    project=sample_files()
    raw=check_embedded(project)
    files={'FDE/'+n:root/n for n in DOCS}
    files.update({'FDE/'+n:path for n,path in project.items()})
    files.update({'FDE/legacy-v2/'+n.split('/',1)[1]:path for n,path in old.items()})
    files.update({'build-guide/'+n:here/n for n in BUILD})
    output=pack(files)
    with tempfile.TemporaryDirectory(dir=here) as d,zipfile.ZipFile(io.BytesIO(output)) as z:
        check_zip(z,files)
        z.extractall(d)
        t=Path(d)/'FDE'/'example-project'
        subprocess.run([sys.executable,'-B','-X','utf8','-m','unittest','discover','-s','tests_v3'],cwd=t,check=True)
        subprocess.run([sys.executable,'-B','-X','utf8','scripts/manage.py','init','--mode','test'],cwd=t,check=True)
        subprocess.run([sys.executable,'-B','-X','utf8','-c','from backend.api import app; assert len(app.openapi()["paths"])>=19'],cwd=t,check=True)
    for dest,payload in ((target,output),(module,raw)):
        assert dest.parent==workspace and not dest.is_symlink()
        with tempfile.NamedTemporaryFile(dir=workspace,delete=False) as f:f.write(payload)
        Path(f.name).replace(dest)
        print(dest,len(payload),hashlib.sha256(payload).hexdigest())
    print('Verified',len(files),'files')
    verify_v1()
if __name__=='__main__':main()

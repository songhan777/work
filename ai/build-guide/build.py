from pathlib import Path
import sys,re,html
base=Path(__file__).resolve().parent
root=base.parent/'FDE'
sys.path.insert(0,str(base/'vendor'))
import pygments
from pygments.lexers import get_lexer_by_name
from pygments.formatters import HtmlFormatter
from pygments.util import ClassNotFound
import ops,prod,figs,lab,cover
def ic(k):
    return '<svg class="ic" aria-hidden="true"><use href="#i-'+k+'"/></svg>'
def ib(k,name,ident='',cls='',attr=''):
    return f'<button class="iconbtn {cls}" aria-label="{name}" title="{name}" '+(f'id="{ident}" ' if ident else '')+attr+'>'+ic(k)+'</button>'
ico=dict(search='<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',arrow='<path d="m9 6 6 6-6 6"/>',home='<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3Z"/>',up='<path d="M12 20V4m-7 7 7-7 7 7"/>',menu='<path d="M4 6h16M4 12h16M4 18h16"/>',close='<path d="M5 5l14 14M5 19 19 5"/>',book='<path d="M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0Zm9 1v14"/>',zoom='<path d="M15 4h5v5M9 4H4v5m0 6v5h5m6 0h5v-5M4 4l5 5m11-5-5 5M4 20l5-5m11 5-5-5"/>',moon='<path d="M20.9 13.6A9 9 0 0 1 10.4 3.1 9 9 0 1 0 20.9 13.6Z"/>',sun='<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',print='<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6Zm11-3h1"/>',copy='<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 8V3H3v12h5"/>')
defs='<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>'+''.join(f'<symbol viewBox="0 0 24 24" id="i-{k}">{v}</symbol>' for k,v in ico.items())+'</defs></svg>'
chapters={**ops.chapters,**prod.chapters,4:lab.lab4,5:lab.chapter5(root/'example-project')}
templates=re.findall(r'<div class="ops-template"><h4>(.*?)</h4><p>(.*?)</p><pre><code>(.*?)</code></pre>',chapters[10],re.S)
assert len(templates)==14
kit='# FDE 项目交付工作模板\n\n以下案例均为虚构。请在使用时按项目替换示例，并仅记录已受控的证据编号。\n'
for title,tip,raw in templates:
    kit+='\n## '+title+'\n\n'+tip+'\n\n```text\n'+html.unescape(raw)+'\n```\n'
kit=kit.encode('utf-8')
(root/'templates.md').write_bytes(kit)
chapters[10]='<div class="introtools"><a class="btn primary" download="templates.md" href="data:text/markdown;charset=utf-8;base64,'+lab.base64.b64encode(kit).decode()+'">下载全部 14 份工作模板 ↓</a></div>'+chapters[10]
chapters[11]="""
<h3>项目接口与技术依据</h3>
<p>资料核对日期为 2026 年 12 月 28 日。手册和图表离线可读，访问下列原始资料需要网络。示例锁定直接依赖版本，实际使用前结合项目测试重新评估升级。其他架构和选型资料列在相应章节。</p>
<ul>
<li><a href="https://docs.python.org/3.12/library/sqlite3.html">Python 3.12 · sqlite3</a>　连接生命周期、事务和参数化查询。</li>
<li><a href="https://fastapi.tiangolo.com/tutorial/testing/">FastAPI 测试</a> 与 <a href="https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/">JWT 身份验证</a>　核对请求测试和凭证依赖。项目使用 HTTPX ASGI 传输，签发器仅用于本机。</li>
<li><a href="https://pyjwt.readthedocs.io/en/stable/api.html">PyJWT 解码选项</a>　允许的算法必须由服务端配置，并验证受众、签发方及有效期。</li>
<li><a href="https://github.com/pgvector/pgvector">pgvector 查询运算符</a> 与 <a href="https://www.postgresql.org/docs/current/ddl-rowsecurity.html">PostgreSQL 行级安全策略</a>　SQL 示例以余弦距离排序。应用角色不能拥有超级用户或 BYPASSRLS 权限。</li>
<li><a href="https://redis.readthedocs.io/en/stable/examples/asyncio_examples.html">Redis 异步用法</a>　显式管理客户端生命周期。示例仅将编码向量短期放入缓存。</li>
<li><a href="https://developers.openai.com/api/reference/resources/embeddings/methods/create/">Embedding 接口</a> 和 <a href="https://developers.openai.com/api/docs/guides/streaming-responses">Responses 流式事件</a>　选择支持指定维度的编码模型，区分文本增量与响应完成。</li>
<li><a href="https://github.com/modelcontextprotocol/python-sdk/tree/v1.x">MCP Python SDK 1.x</a>　工具注册、stdio 客户端与结构化结果。实验仅在本地运行只读工具。</li></ul>
<h3>如何把手册用进项目</h3>
<p>项目启动时复制第 10 章调研表，为关键需求分配编号。设计评审时保存第 3 章相应架构图和第 6 章范围假设。上线前按第 7 章准备回退清单，项目验收时附上第 8 章的独立评测结果。</p>
<p>按 Ctrl + K 或 ⌘ + K 搜索所有章节与源码。宽表和图可左右滚动。页顶打印按钮会展开源码，浏览器中选择“另存为 PDF”即可导出。下载示例项目请到<a href="#ch5">第 5 章</a>。交付压缩包还附有质量检查记录。</p>"""
def package_links(group):
    lines=(root/'example-project'/group).read_text(encoding='utf-8').splitlines()
    pairs=[ln.split('==') for ln in lines if '==' in ln]
    return '、'.join(f'<a href="https://pypi.org/project/{n.split("[")[0]}/{v}/">{n} {v}</a>' for n,v in pairs)
chapters[11]=chapters[11].replace('<h3>如何把手册用进项目</h3>','<h3>本次测试的直接依赖</h3><p>以下链接指向本次安装的具体版本，未声明它们均为最新版本。纯标准库模式不依赖这些包。</p><p><strong>本机 API 与测试</strong>　'+package_links('requirements.txt')+'。</p><p><strong>可选的服务适配器</strong>　'+package_links('requirements-extra.txt')+'。</p><h3>如何把手册用进项目</h3>')
names=['导读','FDE 角色与能力','交付全流程','生产技术架构','企业助手实战','代码与运行指南','项目规划与预算','部署与运维','质量评估与安全','技术选型','模板与常见问题','参考资料']
titles=['','FDE 的职责与能力模型','项目交付的 15 个阶段','生产环境技术架构','北辰制造的知识与工单助手','运行示例项目与阅读源码','十周实施计划与预算','生产部署与运维手册','AI 质量评估与安全治理','工具对比与选型建议','交付模板、术语与常见问题','参考资料与使用说明']
en=['','ROLE & SKILLS','DELIVERY','ARCHITECTURE','CASE STUDY','SOURCE CODE','PLANNING','OPERATIONS','QUALITY & SECURITY','TECH STACK','TEMPLATES','REFERENCES']
def snippet(m):
    lang=m.group(1) or 'text'
    orig=html.unescape(m.group(2))
    try:lex=get_lexer_by_name(lang,stripnl=False,ensurenl=False)
    except ClassNotFound:lex=None
    raw=pygments.highlight(orig,lex,HtmlFormatter(nowrap=True)) if lex else html.escape(orig)
    if not orig.endswith('\n'):raw=raw.removesuffix('\n')
    assert html.unescape(re.sub(r'<[^>]*>','',raw))==orig,lang
    labname=lang.upper() if m.group(1) else '工作模板'
    wrap=' wraptext' if lang in ['markdown'] else ''
    return f'<div class="snippet{wrap}"><div class="codebar">{labname}<button class="copy">{ic("copy")}<span>复制</span></button></div><pre><code class="language-{lang}">{raw}</code></pre></div>'
nav=f'<div class="nrow active"><a href="#start">{ic("home")}<span class="ntitle">导读</span></a></div>'
content=cover.cover()
for n in range(1,12):
    body=chapters[n]
    for key,code in figs.figs.items():
        body=body.replace('{{'+key+'}}',code)
    body=re.sub(r'<pre><code(?: class="language-([\w-]+)")?>(.*?)</code></pre>',snippet,body,flags=re.S)
    body=body.replace('<table>','<div class="tablewrap" tabindex="0"><table>').replace('</table>','</table></div>')
    body=body.replace('<a href="https://','<a target="_blank" rel="noopener noreferrer" href="https://').replace('" target="_blank" rel="noopener noreferrer">','">')
    sub=[]
    def toc(m):
        name=m.group(1)
        ident=f'c{n}s{len(sub)+1}'
        sub.append(f'<a href="#{ident}">{name}</a>')
        return f'<h3 id="{ident}">{name}</h3>'
    body=re.sub('<h3>(.*?)</h3>',toc,body)
    label=f'<span class="num">{n:02d}</span>' if n<=10 else ic('book')
    nav+=f'''<div class="nrow"><a href="#ch{n}">{label}<span class="ntitle">{names[n]}</span></a><button aria-label="切换{names[n]}的目录" aria-controls="sub{n}" aria-expanded="false">{ic('arrow')}</button></div><div class="navsub" hidden id="sub{n}">{''.join(sub)}</div>'''
    prefix=f'CHAPTER {n:02d}　/　' if n<=10 else ''
    content+=f'<section id="ch{n}"><div class="eyebrow"><i></i>{prefix}{en[n]}</div><h2>{titles[n]}</h2>{body}</section>'
logo='''<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#007a67"/><path fill="white" d="M8 12L21 6L33 12L20 18Z"/><path d="M8 18L20 24L32 18M8 25L20 31L32 25" fill="none" stroke="#adf6db" stroke-width="3.2" stroke-linejoin="round"/></svg>'''
css=ops.ops_css+'\n'+(base/'ui.css').read_text(encoding='utf-8')
script=(base/'app.js').read_text(encoding='utf-8')
out=f'''<!DOCTYPE html>
<html lang="zh-CN" data-mode="day"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="FDE 生产环境全流程技术架构与项目实战指南。包含架构、交付、评测、预算、源码和工作模板。">
<meta name="referrer" content="no-referrer">
<title>FDE 生产环境实战指南 · 从客户调研到生产运维</title>
<link rel="icon" href="data:image/svg+xml;base64,{lab.base64.b64encode(logo.encode()).decode()}">
<style>{css}</style></head><body>{defs}
<div id="shade"></div><aside id="toc">
<a href="#start" class="brand">{logo}<span>FDE 工程手册<small>FIELD GUIDE</small></span></a>
<button class="searchbtn" data-search>{ic('search')}搜索全文<kbd>Ctrl K</kbd></button>
<div class="navtitle">目录<button id="expand">展开全部</button></div>
<nav aria-label="章节导航">{nav}</nav>
<div class="footnav"><span><i class="dot"></i>离线可用</span><span class="stamp">2026.12</span></div></aside>
<div class="mast"><div>{ib('menu','打开导航','menu','mobile','aria-controls="toc" aria-expanded="false"')}<a class="desktop" href="#start">工程手册</a><span class="desktop">{ic('arrow')}</span><span id="crumb">导读</span></div>
<div><span id="pct">0%</span>{ib('search','搜索全文','','mobile','data-search')}{ib('moon','切换深色','theme')}{ib('print','打印或导出 PDF','print')}</div><span id="progress"></span></div>
<main><div class="read">{content}<footer>FDE 工程手册　·　2026.12　/　<a href="#start">返回导读 ↑</a></footer></div></main>
<dialog id="search" aria-label="搜索手册"><div class="subbar">{ic('search')}<input id="q" aria-label="搜索关键词" type="search" placeholder="搜索流程、指标、接口或代码" autocomplete="off">{ib('close','关闭搜索','','close')}</div><div id="found" aria-live="polite"></div><div id="list"></div></dialog>
<dialog id="zoom" aria-labelledby="zcaption"><div class="modalbar"><b id="zcaption"></b><button id="zout" aria-label="缩小">－</button><button id="fit">适应</button><button id="zin" aria-label="放大">＋</button>{ib('close','关闭图表','','close')}</div><div id="plane"></div></dialog>
<div id="toast" hidden role="status"></div><a id="back" aria-label="返回顶部" class="iconbtn" href="#start" hidden>{ic("up")}</a>
<script>{script}</script></body></html>'''
(root/'fde-production-guide.html').write_text(out,encoding='utf-8')
print(len(out),len(figs.figs),len(re.findall('<h3 ',out)),out.count('<table>'),out.count('<pre>'))

"""V3.1 presentation layer. Chapters, downloads and source excerpts stay in build.py."""
from pathlib import Path
from src.assets import engine
import hashlib
import cover

base=Path(__file__).resolve().parent
logo='''<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M3 9.5 20 1l17 8.5L20 18z" fill="#11c8ab"/><path d="M3 12.5 18.5 20v18L3 30z" fill="#087769"/><path fill="#0aab96" d="M21.5 20 37 12.5V20l-15.5 7.5z"/><path fill="#158876" d="M21.5 30.5 33 25v7l-11.5 6z"/></svg>'''
shapes={
'arrow':'M4 12h16m-7-7 7 7-7 7','external':'M5 19 19 5M6 5h13v13','play':'M6 3.8v16.4L20 12Z','pause':'M8 5v14M16 5v14',
'book':'M3 5q4-2 9 1 5-3 9-1v15q-5-2-9 0-5-2-9 0ZM12 6v14',
'architecture':'M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6zM5 16v-4h14v4M12 8v4',
'code':'m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
'launch':'M9 15C12 4 19 3 21 3c0 3-1 9-12 12Zm0 0H3l3-5h5m3 3v5l-5 3v-6M4 18l-1 3 3-1M15.5 8.5h.1',
'case':'M3 7h18v14H3zM9 7V3h6v4M3 11q9 6 18 0M12 12v4',
'panel':'M4 3h16q1 0 1 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 1-2ZM9 4v16',
'mark':'M6 3h12v18l-6-4-6 4z','marks':'M4 6h11v15l-5.5-4L4 21zM8 3h11v14',
'controls':'M5 4h14M12 4v16M9 20h6M3 7V4h18v3',
'outline':'M8 6h13M8 12h9M8 18h13M3 6h.3M3 12h.3M3 18h.3',
'lab':'M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1 2h14a1.5 1.5 0 0 0 1-2L14 9V3M8 14h8',
'git':'M6 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4Zm0 14a2 2 0 1 0 0 4 2 2 0 1 0 0-4ZM6 7v10m12-14a2 2 0 1 0 0 4 2 2 0 1 0 0-4Zm0 4v1q0 5-6 5t-6 4',
'home':'M3 10 12 3l9 7v10h-6v-6H9v6H3z','expand':'M8 3H3v5m18 0V3h-5M3 16v5h5m8 0h5v-5',
'close':'M5 5l14 14M5 19 19 5',
'read':'M4 5h16M4 12h10M4 19h16',
'box':'M12 2 2 7l10 5 10-5zM2 7v10l10 5 10-5V7M12 12v10',
'steps':'M4 3v18M4 6h6M4 12h12M4 18h17',
'time':'M12 2a10 10 0 1 0 .01 0M12 7v5l4 2',
'check':'m5 12 5 5 9-10',
}
def ico(name):
    return f'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="{shapes[name]}"/></svg>'
def button(id,icon,title,extra=''):
    return f'<button type="button" id="{id}" class="iconbtn {extra}" aria-label="{title}" title="{title}">{ico(icon)}</button>'
def mast():
    return button('read31','controls','阅读设置')+button('save31','mark','收藏本节')+button('index31','outline','本章大纲')
def dock():
    return '<div class="v3dock">'+''.join(f'<a href="#ch{n}">{ico(icon)}{name}</a>' for n,icon,name in [(17,'architecture','架构'),(18,'code','源码'),(26,'launch','部署'),(31,'case','实战')])+'</div>'
def quick():
    tiles=[(2,'steps','交付流程','15 个现场交付阶段'),(18,'code','项目源码','45 个项目文件'),(26,'box','部署指南','Docker Compose'),(11,'git','GitHub 项目库','36 个开源项目')]
    return ''.join(f'<a href="#ch{n}" class="entry31"><span class="tileIcon">{ico(icon)}</span><span class="entryLabel"><b>{t}</b><small>{s}</small></span>{ico("external")}</a>' for n,icon,t,s in tiles)
def opening():
    stats=''.join(f'<span><b data-count="{n}">{n}</b>{name}</span>' for n,name in [(33,'章实战指南'),(38,'张架构与流程图'),(8,'个交互实验')])
    return f'''<header id="start" class="intro opening31">
    <div class="hero31">
    <div class="heroText"><div class="super31"><i></i>FORWARD DEPLOYED ENGINEERING</div>
    <h1><span class="latin31">FDE</span><span class="edition31" aria-label="版本 3.1">V3.1</span> <span class="heroTitle">生产环境实战指南</span></h1>
    <p>跟随北辰制造的知识与工单系统，从客户访谈、模型接入与权限验证，一路走到生产部署。</p>
    <div class="heroActions"><a href="#ch1" id="start31">开始阅读 {ico("arrow")}</a><button type="button" data-lab31="rag">{ico('play')}交互实验</button></div>
    <div class="heroStats">{stats}</div></div>
    <div class="scene31">{engine.render()}</div>
    <button id="anim31" class="iconbtn" type="button" aria-label="暂停首屏动画" title="暂停首屏动画">{ico('pause')}</button>
    </div></header>
    <div class="shelf31"><div class="shelfTop"><b>快速入口</b><button id="my31">{ico('marks')}我的书签<span id="saved31">0</span></button></div>
    <div class="buttons entries31">{quick()}</div></div>
    <div class="lab31row"><div class="shelfTop"><b>交互实验室</b><small>本地模拟</small></div>
    <div class="experiments31"><div class="dept31">
    <div class="trytop"><div class="tiny">北辰制造 · 权限演示</div><div class="switch" aria-label="切换演示身份" role="group"><button data-dept="fin" aria-pressed="true">财务部</button><button data-dept="sales" aria-pressed="false">销售部</button></div></div>
    <strong>差旅报销需要哪些材料？</strong>
    <div aria-live="polite" id="demoans"><span>差旅报销需要发票、行程单和审批单。</span><small>《差旅报销办法》v1 · 片段 1</small></div>
    <div class="introfoot">切换部门，对比同一问题的可见证据。<a href="#ch4">查看权限设计 →</a></div>
    </div><div class="labShort31">{''.join(f'<button type="button" data-lab31="{k}">{ico(ic)}<span>{n}</span>{ico("arrow")}</button>' for k,ic,n in [('rag','lab','RAG 全流程'),('vector','architecture','向量相似度'),('compose','box','容器启动与恢复'),('plan','case','项目排期与预算')])}</div></div></div>
    <details class="classic31"><summary>图解北辰制造的四个业务步骤</summary>{cover.make_cover()}</details>
    <div class="quicklinks"><a href="#ch17"><b>17</b>技术架构</a><a href="#ch22"><b>22</b>模型接入</a><a href="#ch25"><b>25</b>工作台</a><a href="#ch31"><b>31</b>客户实战</a></div>'''
def extras():
    return f'''<div id="rail31" hidden aria-label="本章大纲"></div>
    <dialog id="drawer31" aria-labelledby="drawerTitle"><div class="drawerhead"><b id="drawerTitle">阅读设置</b>{button('drawerClose','close','关闭面板','close')}</div><div id="drawerBody"></div></dialog>'''
SCRIPTS=['animations/motion','components/reader','interactions/labs','diagrams/diagrams','components/code']
STYLES=['styles/edition','interactions/labs','diagrams/diagrams','components/code']
def source(files,ext):
    return '\n'.join((base/'src'/(name+'.'+ext)).read_text('utf8') for name in files)
def scripts():
    parts=[]
    for name,digest in [('gsap','96c01b81f44a3290e2b4532f55e2c9534b2adc43273a19f3756b2cb41f0fd0b6'),('ScrollTrigger','308219390e5e3b84cda0c481e70caa9820883ae10bda44e6e9a149a81aac4b3f')]:
        data=(base/'vendor'/(name+'.min.js')).read_bytes()
        assert hashlib.sha256(data).hexdigest()==digest
        parts.append('<script data-vendor="'+name+'">'+data.decode()+'</script>')
    return ''.join(parts)+'<script>'+source(SCRIPTS,'js')+'</script>'

from html import escape as e
from pathlib import Path
from datetime import date
from urllib.parse import quote
from deep import focus
from curation import rows,rights,weights,groups
import json,re
folder=Path(__file__).resolve().parent
target=folder.parent/'FDE'
projects=json.loads((folder/'snapshot.json').read_text('utf8'))
def blob(p,filename):
    return p['url']+'/blob/'+p['sha']+'/'+quote(filename)
def commits(p):return p['url']+'/commit/'+p['sha']
def link(url,label):
    return f'<a href="{e(url,quote=True)}">{e(label)}</a>'
def md(name,text):
    (target/name).write_text(text.strip()+'\n',encoding='utf-8')
def strip(v):return re.sub(r'\s+',' ',v)
def ingest():
    assert len(projects)==len(rows.splitlines())==36
    assert len(focus)==15
    for i,(p,s) in enumerate(zip(projects,rows.splitlines())):
        cat,level,stage,ratings,title,desc,stack,lesson,caution=s.split('|')
        assert i==p['id'] and len(ratings)==5
        days=(date.fromisoformat(p['sampled_at'])-date.fromisoformat(p['pushed_at'][:10])).days
        recency=1 if p['archived'] else 5 if days<=30 else 4 if days<=90 else 3 if days<=180 else 2 if days<=365 else 1
        comm=1+sum(1 for a,b in [(50,10),(300,50),(2000,200),(10000,1000)] if p['stars']>=a and p['forks']>=b)
        spdx=p['spdx']
        license,grade=rights.get(i,(spdx,5) if spdx and spdx!='NOASSERTION' else ('未确认许可，按阅读处理',1))
        points=list(map(int,ratings))+[recency,comm,grade]
        score=sum(v*w for v,w in zip(points,weights))//5
        kind='岗位与交付' if i<13 else '关联工程'
        role='社区资料' if i<13 or i in [15,17,34] else '项目方资料'
        depth='导读'
        refs=[]
        if i in focus:
            depth='方法精读' if i in [0,1,4,8] else '源码精读'
            for path,a,b,label in focus[i]['links']:
                assert 0<a<=b<=p['files_read'][path],(path,a,b,p['files_read'][path])
                refs.append(dict(path=path,lines=f'L{a}-L{b}',symbol=label,url=blob(p,path)+f'#L{a}-L{b}'))
            p.update({k:v for k,v in focus[i].items() if k!='links'})
        tier=1 if i in (0,1,4,8,10) else 2 if i in focus else 4 if p['archived'] or score<46 else 3
        p.update(group=kind,kind=role,category=cat,difficulty=int(level),stage=stage,topic=title,description=desc,stack=stack,lesson=lesson,limitation=caution,depth=depth,license=license,criteria=dict(zip(groups,points)),score=score,priority=tier,readme_url=blob(p,p['readme']),evidence=refs,commit_url=commits(p),license_url=blob(p,'LICENSE') if 'LICENSE' in p['files_read'] else blob(p,p['readme']),api_url='https://api.github.com/repos/'+p['name'])
    assert len(set(p['name'].lower() for p in projects))==36
    ordered=sorted(projects,key=lambda p:(-p['score'],p['id']))
    for idx,p in enumerate(ordered,1):p['rank']=idx
    return ordered
ranked=ingest()
difficulty=['','入门','进阶','深入']
priority=['','先读','精研','按需','对照']
method=[
'2026 年 12 月 29 日以 GitHub 搜索、公开 REST API、Git 远端 HEAD 和固定提交文件交叉核对。检索词包括 forward deployed engineer、forward deployed engineering、FDE 前线部署工程师，另按组织和技术方向回查关联仓库。去掉同名转向和无关缩写，保留 13 个岗位与交付仓库、23 个工程项目，抽读 92 份文件。对其中 4 个方法型仓库和 11 个具备代码的仓库做重点分析。没有把第三方代码下载运行，也没有把外部样例的结果当成本项目实测。',
'维护主体采用仓库 owner。星标和分叉是采集时点快照。最近活动取 API 的 pushed_at（UTC），可能包括非主分支。源文件另以 HEAD 的完整提交号固定。内容型仓库重在任务、示例和证据，框架型仓库重在实际调用和异常路径。许可一栏保留 API 标识并结合已读原文标出例外，缺失许可不推定可复用。',
'相关性、生产适用、技术完整、可操作性、文档、维护、社区和许可依次占 20%、20%、15%、15%、10%、10%、5%、5%。每项 1～5 级，按权重乘以等级除以 5 求和。前五项由本手册评定，1 表示仅有线索，3 表示有可理解的方法或局部示例，5 表示能直接支撑该项任务并给出清楚边界，2 与 4 用于相邻档之间。文档项目的操作性看练习和复核步骤。',
'维护按近 30、90、180、365 日和更久依次记 5、4、3、2、1，归档统一记 1。社区从 1 起，每同时达到一组 Stars / Forks 加 1，四组为 50/10、300/50、2,000/200、10,000/1,000。许可明确记 5，原创与收录分离记 4，多种目录条款记 3，非商业限制记 2，未确认记 1。单项分值可在卡片或对比表复算。总分相同按清单编号排序。',
'推荐次序另看当前任务。先读用于建立岗位判断，精研用于复核具体实现，按需用于补工具短板，对照用于历史材料或证据较弱的入口。评分不构成供应商背书、安全认证或客户生产验收。每个深读的流程节点是编辑对证据的归纳，实操步骤按上游说明或本手册设计，运行前请检查依赖、数据权限和费用。']
signals=[
('Qdrant · Discussion 322','https://github.com/orgs/qdrant/discussions/322','维护者就载荷过滤与检索计划解释了不同策略。该讨论是历史线索，试点要用本部门可见比例、索引配置和目标版本重新测试。'),
('OpenAI 团队公开文章','https://openai.com/index/forward-deployed-engineering-means/','从实际工作成果出发，交付后把重复问题反馈给产品和研究团队。把这一点落实为复盘会上的复用清单。不能据此推断其他公司的内部流程。'),
('MCP Python SDK · v1.30.0','https://github.com/modelcontextprotocol/python-sdk/releases/tag/v1.30.0','示例项目固定这一发行版。将其与当前主线的迁移文件对照，防止只看默认分支就更换旧接口。'),
('pgvector · v0.8.0','https://github.com/pgvector/pgvector/releases/tag/v0.8.0','按目标数据库实际安装版本核查迭代扫描，旧版设置和新主线行为分开验证。'),
('Azure 样例 · Issue 2278','https://github.com/Azure-Samples/azure-search-openai-demo/issues/2278','有使用者报告文档访问范围与预期不一致。把跨账号查询和原件访问列入回归，不据此断定某个版本存在相同问题。'),
('LangGraph · Issue 10177','https://github.com/langchain-ai/langgraph/issues/10177','用户报告子图在特定父图配置下的恢复问题。自行测试父图与子图的检查点组合，重启后逐步核对状态。'),
('Ollama · Issue 20028','https://github.com/ollama/ollama/issues/20028','来自特定后端和输入的截断反馈。用接近窗口边界的中文样本对比长度和召回，不能外推到全部后端。')]
def spec(p):
    return ' · '.join(f'{k} {v}' for k,v in p['criteria'].items())
def report():
    md('github-projects.json',json.dumps(dict(version='2.0',sampled_at='2026-12-29',weights=dict(zip(groups,weights)),method=method,signals=[dict(title=t,url=u,observation=o) for t,u,o in signals],projects=projects),ensure_ascii=False,indent=2))
    a=['# GitHub 调研与源码分析 · FDE V2','## 阅读顺序','先选一个客户任务，用范冰、许良两份中文手册找出用户行为和移交责任，再用 yeasy 的合成订单复算基线。需要动手时优先看 ERP 样例和 FDEOps。技术选型从权限、证据、审批和回执这些失败点出发。第 11 章可以离线筛选、对照，完整量表见 [项目对比](project-comparison.md)。','## 样本与评分']+method
    a+=['## 发布与现场反馈']+['['+t+']('+u+')　'+o for t,u,o in signals]
    a+=['## 深读记录']
    for n,i in enumerate(focus,1):
        p=projects[i]
        a+=[f"### {n:02d}　[{p['name']}]({p['url']}) · {p['topic']}",f"作者或维护组织 {p['owner']}　|　{p['stack']}　|　{p['license']}　|　{p['score']} 分　|　[提交 {p['sha'][:10]}]({commits(p)})",p['description'],' → '.join(p['chain']),p['analysis'],'\n'.join(f"- [{r['path']} · {r['lines']}]({r['url']})　{r['symbol']}" for r in p['evidence']),'**阅读与运行**　'+p['trial'],'**部署边界**　'+p['deployment'],'**北辰练习**　'+p['exercise'],'**局限**　'+p['limitation']]
    a+=['## 其余仓库的筛选结论']
    for p in projects:
        if not p['evidence']:a+=[f"- [{p['name']}]({p['readme_url']})　{p['description']}。可借鉴之处为{p['lesson']}。{p['limitation']}。"]
    md('github-research.md','\n\n'.join(a))
    b=['# 36 个仓库的适用性对比','\n\n'.join(method),'## 先按任务比较','需要中文现场方法时，范冰侧重激活，许良侧重责任交接，VanGong1999 便于组织评审。需要可复算练习时，yeasy 的输入和门槛更明确。需要故障实验时，Cookbook 26 更贴近丢失回执。','已有 PostgreSQL 时先量 pgvector，想独立扩缩容再对照 Qdrant。工作流有多轮人工等待时看 LangGraph，跨进程消息交错和重放时看 Temporal。单库原子操作可保留 SQLite。','## 全量评分（前八个数字列为各项原始等级）','| # | 仓库与快照 | '+' | '.join(groups)+' | 综合 | Stars / Forks | 最近推送 UTC | 许可提示 | 方向与难度 | 取舍 |\n|---|---|'+'---:|'*8+'---:|---|---|---|---|---|\n'+'\n'.join(f"| {p['rank']} | [{p['name']}]({p['readme_url']}) | "+' | '.join(map(str,p['criteria'].values()))+f" | {p['score']} | {p['stars']:,} / {p['forks']:,} | {p['pushed_at'][:10]} | {p['license']} | {p['category']} · {difficulty[p['difficulty']]} | {p['lesson']}。{p['limitation']} |" for p in ranked)]
    md('project-comparison.md','\n\n'.join(b))
def card(p):
    i=p['id']
    anchor=f'<a href="#study-{i}">看拆解 →</a>' if p['evidence'] else ''
    attrs=f'data-id="{i}" data-group="{p["group"]}" data-rank="{p["rank"]}" data-level="{p["difficulty"]}" data-tier="{p["priority"]}" data-category="{p["category"]}" data-stars="{p["stars"]}"'
    notes=f'<span class="flag">{p["depth"]}</span>' if p['evidence'] else ''
    return f'''<article class="repo" {attrs}><div class="meta"><span>#{p['rank']:02d}　{p['category']}　·　{p['stage']}</span><b>{p['score']} 分</b></div>
    <h4>{p['topic']}</h4><div class="rname">{link(p['url'],p['name'])}</div>
    <p>{p['description']}。</p><div class="stack">{p['stack']}</div>
    <div class="rnums"><span>★ {p['stars']:,}</span>　<span>Forks {p['forks']:,}</span>　{difficulty[p['difficulty']]} · {priority[p['priority']]} {notes}</div>
    <details><summary>依据与边界</summary>
    <p><b>适用</b>　{p['lesson']}。</p><p><b>注意</b>　{p['limitation']}。</p>
    <p>{p['kind']} · {p['language']}<br>维护方 {e(p['owner'])} · 最近推送 {p['pushed_at'][:10]} UTC<br>{link(p['license_url'],p['license'])} · {link(commits(p),p['sha'][:9])}</p><p class="muted">{spec(p)}</p></details>
    <div class="repofoot"><label><input type="checkbox" data-compare="{i}"> 加入对比</label>{link(p['readme_url'],'原文')}{anchor}</div></article>'''
work={
0:('跟岗时分别记录原路径、卡点和再次使用的证据。','15','01'),
1:('记录假设、三组样本和验证负责人。','03','05'),
4:('把通过条件、失效时间和回退动作写入决议。','16','10'),
8:('用未参与开发的同事独立操作来检验移交质量。','18','14'),
10:('对照冻结题库，缺少应拒样本时不能给出通过结论。','evaluate_v2.py','datasets/retrieval-v2.json'),
3:('按负责人和到期日清点未关闭项，再由值班同事复核。','14','12'),
5:('沿 dispatch_one 阅读租约、发送、回执，再定位 test_timeout_and_replay。','app/workflow.py','tests/test_workflow.py'),
14:('在 preview 中找出三次读取授权范围的位置，再查 test_revocation_before_generation。','app/retrieval.py','tests/test_enhanced.py'),
31:('从受限角色的行级策略追到查询的过滤条件。本实验未建 HNSW 索引。','infra/postgres.sql','app/integrations.py'),
16:('从 score 到 test_rrf_and_metrics，比较缺证据和无依据两种分母。','evaluate_v2.py','tests/test_enhanced.py'),
26:('对照模型请求和 test_simulated_ollama_loopback，找出哪些分支仍能显示原文。','app/local_model.py','tests/test_enhanced.py'),
28:('跟踪确认后的申请，再看 test_agent_only_submits_confirmed_proposals。','app/agent.py','tests/test_core.py'),
24:('从 stdio 客户端跟到服务端身份，确认工具只接受申请号。','app/mcp_demo.py','app/mcp_server.py'),
20:('本包用数据库保存审批状态。对照决定与 test_reject_cannot_be_reversed，理解重复恢复的风险。','app/core.py','tests/test_core.py'),
34:('对照两个并发审批和失效租约的测试，辨认业务唯一键与临时租约。','tests/test_core.py','tests/test_workflow.py')}
assert set(work)==set(focus)
def jump(target):
    if target.isdigit():
        return f'<a href="#template-{target}">模板 {target}</a>'
    return f'<a href="#src-{target}">{target}</a>'
def digest(p,n):
    paths=''.join(f'<li>{link(r["url"],r["path"]+" · "+r["lines"])}<br><span>{e(r["symbol"])}</span></li>' for r in p['evidence'])
    tree={}
    for r in p['evidence']:
        file=r['path'];d=tree
        for seg in file.split('/'):d=d.setdefault(seg,{})
    def outline(t,prefix=''):
        result=[]
        for n,kids in t.items():
            if kids:result.append(f'<li><details><summary>{e(n)}/</summary>{outline(kids,prefix+n+"/")}</details></li>')
            else:result.append('<li>'+link(blob(p,prefix+n),n)+'</li>')
        return '<ul>'+''.join(result)+'</ul>'
    flow=''.join(f'<li>{e(s)}</li>' for s in p['chain'])
    task,a,b=work[p['id']]
    return f'''<article class="study" id="study-{p['id']}"><div class="eyebrow">READING　{n:02}　/　{p['depth']}</div>
    <h4>{p['topic']}</h4><div class="rname">{link(p['readme_url'],p['name'])}　·　{link(commits(p),p['sha'][:10])}</div>
    <p>{p['description']}。</p>
    <div class="p14-flows"><ol class="p14-path">{flow}</ol></div>
    <p>{p['analysis']}</p><ul class="pointers">{paths}</ul>
    <details class="tree"><summary>展开阅读目录树 · 节选</summary>{outline(tree)}</details>
    <p><b>阅读与运行</b>　{p['trial']}</p><p><b>部署边界</b>　{p['deployment']}</p>
    <div class="note"><strong>带回北辰项目</strong>　{p['exercise']}<p>{task}</p>
    <div class="rname">{jump(a)}　→　{jump(b)}</div></div></article>'''
def chapters():
    report()
    choices=''.join(f'<option>{x}</option>' for x in sorted({p['category'] for p in projects}))
    labels=''.join(f'<p>{s}</p>' for s in method)
    s=f'''<p>同一份交付工作，需要三种不同的材料。岗位手册帮你问清问题，可执行教程帮你复现实验，框架源码则用来解释为什么一次调用会失败。这里保留 36 个仓库，其中 13 个直接面向 FDE，23 个用于补齐实际工程能力。</p>
    <div class="note"><b>先从真实任务进入</b>　<a href="#study-0">选择值得做的试点</a>　·　<a href="#study-10">计算业务基线</a>　·　<a href="#study-5">处理丢失的回执</a>　·　<a href="#study-14">核对权限</a>　·　<a href="#study-8">确认移交责任</a></div>
    <details><summary>36 个仓库如何筛选与计分</summary>{labels}</details>
    <h3>按任务筛选仓库</h3>
    <p class="muted">2026-12-29 静态快照。默认按阅读次序，优先展示 FDE 工作方法。卡片编号为综合评分名次。官方工程仓库只能说明公开技术实践，不能推导其内部岗位分工。对比时可跨筛选条件选择 2～4 个项目。</p>
    <div class="filters">
    <label>查找项目<input id="repoquery" type="search" placeholder="交接、RAG、作者名…"></label>
    <label>资料类型<select id="repogroup"><option value="">全部资料</option><option>岗位与交付</option><option>关联工程</option></select></label>
    <label>技术方向<select id="repocat"><option value="">全部方向</option>{choices}</select></label>
    <label>排序<select id="reposort"><option value="tier">推荐次序</option><option value="rank">综合评分</option><option value="level">由浅入深</option><option value="stars">Stars 数量</option></select></label>
    </div>
    <div class="repotools"><strong id="rcount" aria-live="polite">36 / 36</strong><button id="resetrepos">清除筛选</button><button class="btn primary" id="compare">对比已选（0）</button><button id="resetcomp">清空选择</button></div>
    <div id="ctable" hidden></div>
    <div id="repos">{''.join(map(card,ranked))}</div><p id="nohits" hidden>没有符合条件的仓库，请更换关键词或清除筛选。</p>
    <h3>选型不能只看排名</h3><p>现场团队要决定“谁能签字”，先看 VanGong1999 的试点评审和许良的移交章节。要解释“怎么做到不重复写入”，先读 Cookbook 的旧 ERP 案例和 Temporal 的消息处理。面对同一个问题，优先选择能在客户环境中复现失败、并且有人负责维护的最小方案。</p>
    <h4>从问题到工程组件</h4><div class="relmap">'''
    for chain in [('证据够不够','现场调研','验收题集','Recall@5','评测报告'),('员工能否读','企业身份','分区查询','授权复核','引用原文'),('操作能否做','工具提议','人工审批','事务发件箱','下游回执'),('出错谁处理','请求标识','追踪与指标','分级告警','回退复验')]:
        s+='<div class="p14-flows"><strong>'+chain[0]+'</strong><ol class="p14-path">'+''.join(f'<li>{x}</li>' for x in chain[1:])+'</ol></div>'
    s+='</div><p>接入数据库之前先决定检索的可见范围。向量服务只负责相关性，授权层决定可见性。编排器管理等待和恢复，业务数据库保存有权签字的人与有效结论。运行监控记录动作结果，不能替代业务凭据。</p>'
    t='''<p>先沿一项业务任务阅读文档，再沿关键函数核查输入、状态变化和失败出口。以下 15 份精读含 4 份工作方法与 11 个源码案例。流程图表示本手册归纳的工作或调用路径。点击文件名可打开固定提交的行段，目录树只展示本次分析相关的文件。</p>
    <div class="warn">第三方仓库采用静态阅读。文中上游运行方法供隔离环境复现，未执行第三方仓库脚本。对外服务、模型和云资源可能计费，先核对许可证、依赖与成本。实际测试对象为随包示例。</div>'''
    for n,i in enumerate(focus,1):
        if n in (1,5,8,12):t+='<h3>'+{1:'现场发现与交付方法',5:'试点度量、交接和 ERP 写入',8:'权限、检索、评测与本地模型',12:'工具审批、协议与工作流恢复'}[n]+'</h3>'
        t+=digest(projects[i],n)
    t+='<h3>从上游反馈设计回归用例</h3><p>使用者提出的问题只是复查线索，需结合目标版本重新验证。下面将项目发布记录和公开讨论转成可做的检查。</p><ul>'+''.join('<li>'+link(u,k)+'　'+o+'</li>' for k,u,o in signals)+'</ul>'
    return {11:s,12:t}
if __name__=='__main__':print([len(s) for s in chapters().values()])

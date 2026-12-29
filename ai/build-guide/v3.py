"""V3 live service manual. Embed only allowlisted project assets."""
from pathlib import Path
from html import escape
import base64,re,markdown
import diagrams3,package
root=package.root
items=[
('总体架构','企业知识服务的总体架构','ARCHITECTURE','architecture.md','backend/api.py compose.yaml'),
('项目与源码','下载、运行与阅读 V3 源码','SOURCE EXPLORER',None,'README.md Dockerfile compose.yaml'),
('FastAPI 服务','FastAPI 接口与调用契约','API SERVICE','api-reference.md','backend/api.py backend/auth.py backend/business.py backend/chat.py'),
('数据库与向量','PostgreSQL、pgvector 与旧库升级','DATABASE','upgrade-v2-to-v3.md','backend/db.py backend/001_initial.sql backend/002_audit_trace.sql backend/migrate.py backend/import_v2.py backend/user_admin.py'),
('Redis 与任务','Redis 缓存与异步任务','CACHE & JOBS',None,'backend/auth.py backend/models.py backend/worker.py'),
('真实模型接入','接入真实大模型与向量服务','MODEL ADAPTERS','model-guide.md','backend/models.py backend/extract.py'),
('企业级 RAG','从原始文件到可追溯回答','RETRIEVAL',None,'backend/rag.py backend/vector_index.py backend/chat.py tests_v3/evaluate.py'),
('工具与审批','Agent、MCP 和可恢复的业务写入','APPROVALS',None,'backend/business.py backend/worker.py'),
('企业工作台','从成员登录到工单审批','WORKSPACE','frontend-guide.md','frontend/index.html frontend/desk.js frontend/desk.css tests_v3/console.cjs'),
('部署与恢复','用 Docker Compose 部署北辰服务','DEPLOYMENT','deployment-guide.md','compose.yaml Dockerfile scripts/manage.py deploy/nginx.conf'),
('配置字典','生产配置、模型切换与换密','CONFIGURATION','configuration-guide.md','.env.example compose.release.yaml'),
('权限与安全','多租户隔离与安全复核','SECURITY','security-checklist.md','backend/auth.py backend/extract.py deploy/nginx.conf'),
('监控与排障','运行指标与故障恢复','OPERATIONS','troubleshooting.md','monitoring/alerts.yml monitoring/prometheus.yml monitoring/dashboard.json'),
('测试与发布','自动化测试与持续交付','VERIFICATION',None,'tests_v3/test_service.py tests_v3/live.py tests_v3/console.cjs .github/workflows/ci.yml'),
('端到端交付','北辰试点与五个行业迁移案例','DELIVERY LAB','industry-v3.md','tests_v3/evaluate.py backend/chat.py backend/worker.py'),
('性能与扩展','容量评估、索引与性能优化','PERFORMANCE','performance.md','backend/vector_index.py backend/rag.py'),
('上线与接管','生产放行与运维交接','HANDOVER','production-checklist.md','scripts/manage.py compose.release.yaml')]
def src(name):
    assert name in package.V3,name
    return '<a href="#v3src-'+name+'">'+name+'</a>'
def content(file):
    return (root/file).read_text('utf8').split('\n',1)[1].strip()
def render_md(text):
    out=markdown.markdown(text.strip(),extensions=['fenced_code','tables','sane_lists'],output_format='html')
    out=re.sub(r'<(/?)h([2-5])>',lambda m:'<'+m[1]+'h'+str(int(m[2])+1)+'>',out)
    for i,(_,_,_,file,_) in enumerate(items,17):
        if file:out=out.replace('href="'+file+'"','href="#ch'+str(i)+'"')
    out=re.sub(r'<li>\[ \] (.*?)</li>',r'<li><span aria-hidden="true">□</span> \1</li>',out)
    return out
def project():
    files=package.sample_files()
    data=base64.b64encode(package.pack(files)).decode()
    out=f'''<div class="introtools"><a id="download-v3" class="btn primary" download="example-project.zip" href="data:application/zip;base64,{data}">下载 V3 项目 · {len(files)} 个文件 ↓</a><a class="btn" href="#v3files">浏览源码</a><a class="btn" href="#ch26">部署指南 →</a></div>'''
    out+=render_md((package.app/'README.md').read_text('utf8').split('\n',1)[1])
    out+='<h3>按一次请求读源码</h3><p>在 '+src('frontend/desk.js')+' 搜索 /chat，找到增量展示与结束事件。进入 '+src('backend/chat.py')+' 看证据复核，追到 '+src('backend/rag.py')+' 检查每一路的分区条件。最后比较 '+src('tests_v3/live.py')+' 中的反例。当模型服务断开，读者应该能指出哪条路径不会留下完整回答。</p>'
    out+='<div id="v3files"></div>'
    areas=[('入口、容器和配置',''),('后端与迁移','backend'),('浏览器工作台','frontend'),('网关和可观测性','deploy monitoring'),('运维与流水线','scripts .github'),('单元与联调测试','tests_v3')]
    seen=set()
    for title,paths in areas:
        out+='<h3>'+title+'</h3>'
        for key,file in files.items():
            n=key.split('/',1)[1]
            if (n.split('/')[0] if '/' in n else '') not in paths.split(' '):continue
            seen.add(n)
            lang={'.py':'python','.js':'javascript','.cjs':'javascript','.json':'json','.sql':'sql','.html':'html','.md':'markdown','.css':'css','.svg':'xml','.yaml':'yaml','.yml':'yaml','.conf':'nginx'}.get(file.suffix,'docker' if n=='Dockerfile' else 'text')
            code=escape(file.read_text('utf8'))
            out+=f'<details class="v3-source" id="v3src-{n}"><summary>{n}　·　{len(code.splitlines())} 行</summary><pre><code class="language-{lang}">{code}</code></pre></details>'
    assert seen==set(package.V3)
    return out

internal={
20: """
## 用事务守住资料版本

V3 以 PostgreSQL 为持久存储。一个企业可共享管理员和审计视图，底层文档、问答和审核都按部门隔离。文档表的唯一约束为租户、部门、标题、版本。部分唯一索引保证同一标题至多只有一个 ready。第一版仍可用时上传第二版，失败的编码不会提前撤下旧制度。

步骤一，`enqueue` 用事务级 advisory lock 串行化同一标题的版本号分配。步骤二，Worker 在短事务领取任务，事务外执行文档解析与模型调用。步骤三，重新上锁并校验任务租约，写入新片段、退役旧版本并发布新版本。新版本尚未成功时，不能把上传返回的 202 当作发布成功。

### 两个角色和一条授权查询

容器 migrate 持有建表权限。运行角色 beichen_app 不具备建库、建角色或绕过行策略的权限。PostgreSQL 根据事务局部变量限制 chunks，其他业务表由参数化 SQL 显式约束。受控角色和连接池要配套使用，能够直接操作数据库的用户也能设置自定义变量，必须隔离数据库入口和凭据。

在测试环境以运行角色发起只读事务。第一条查询应为零；绑定范围后再查已发布文档。演练时用已有的合成租户与部门。

```sql
BEGIN READ ONLY;
SELECT count(*) FROM chunks;
SELECT set_config('app.tenant','beichen',true), set_config('app.department','finance',true);
SELECT d.id, d.title, d.version, count(*) AS segments
FROM chunks c JOIN documents d ON d.id=c.document_id
WHERE d.status='ready' AND d.tenant_id='beichen' AND d.department_id='finance'
GROUP BY d.id ORDER BY d.id DESC LIMIT 10;
ROLLBACK;
```

### 什么时候建立近似索引

默认用 pgvector 精确计算授权范围内的余弦距离。多个编码空间可以共存，但必须核对 embedding_model 与向量维度。看第 23、32 章对比 HNSW 和精确检索。召回不足时先确认可见记录与索引版本。行级策略与连接角色详见 [PostgreSQL 行安全策略](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) 和 [pgvector 过滤说明](https://github.com/pgvector/pgvector#filtering)。
""",
21: """
## 先区分短时状态与持久记录

一份制度上传后即写入 PostgreSQL 的 documents 表。提交完成再向 Redis 发唤醒信号。服务不依赖 Redis 中的通知数量判断是否还有工作。清空缓存会使用户掉线，未完成的索引和工单仍能从数据库恢复。

| 用途 | 键或字段 | 生命周期和失效行为 |
|---|---|---|
| 登录 | bc:v3:login: + jti | 3600 秒，退出即删除。停用账号后即使键存在也无法通过数据库复核 |
| 限流 | bc:v3:rate: + 用途与主体 | Lua 在同一次执行中自增并设置首个过期时间。登录 12 次，提问 30 次，上传 20 次，用户总请求 240 次，均按 60 秒固定窗口 |
| 编码 | fde:v3:embedding: + 摘要 | 键含租户、部门、编码空间、内容的摘要。向量有效期 300 秒，命中后再核验维度 |
| 唤醒 | bc:v3:wake | 不含正文的信号，最多保留 100 条，60 秒到期。无消息时消费者仍会轮询 |
| 心跳 | bc:v3:worker | 每 8 秒刷新，40 秒到期。一个实例活跃只能证明有消费者存活 |
| 防并发覆盖 | PG 中的 lease、唯一约束与行锁 | 数据库负责互斥和持久化。回执必须与当前租约匹配 |

## 为什么选择数据库任务队列

审批状态和 outbox 插入要原子提交。Worker 使用 FOR UPDATE SKIP LOCKED 从可处理记录中领取一条，在本地事务提交后调用外部系统。文档租约为 30 分钟，下游投递租约为 60 秒。Worker 中止后由后继进程在租约过期时接管。若模型经常超过租期，应限制作业规模并设计续约，不能单纯提高重试次数。

```sh
docker compose exec -T worker python -m backend.worker --check
docker compose exec -T redis sh -ec 'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli TTL bc:v3:worker'
docker compose logs --tail 30 worker
```

心跳 TTL 正常应为正数。返回 -2 表示键不存在。先检查 worker 是否启动、Redis 凭据及网络。再按第 29 章检查积压，不要用全库清空命令修复单个任务。限流原理参阅 [Redis INCR](https://redis.io/docs/latest/commands/incr/)，行锁语义参阅 [PostgreSQL SELECT](https://www.postgresql.org/docs/current/sql-select.html)。

### 可复现实验

在隔离实例先完成一次问答，然后暂停 Worker，上传一份新文档并检查 queued。恢复 Worker 后观察 processing 到 ready。若 Redis 在提交后丢失了信号，数据库仍有任务。Redis 不可用期间，受保护 API 会关闭入口。可用性策略应根据业务对继续提供服务与访问隔离的要求决定。
""",
24: """
## 工具调用由谁批准

第 5 章保留 V2 的 Agent 提议和只读 MCP 实验。V3 让模型仅生成回答，工作台的“申请”按钮把经过用户编辑的摘要交给服务端。用户身份由认证依赖决定。审批接口独立校验部门、角色及申请人，任何模型文本都不能成为签字凭据。主服务没有把 MCP 暴露为公网站点。

| 触发动作 | 本地数据变化 | 恢复时核对 |
|---|---|---|
| 成员提交 | 同一 owner 和 idem 只生成一份申请 | 同键不同摘要返回 409 |
| 审核员通过 | 锁申请行，在同一事务提交批准结果、唯一 outbox 事件和审计 | 重复同意返回原决定，不能反向改判 |
| Worker 投递 | 请求头 Idempotency-Key 传递稳定事件号 | 下游按唯一键返回同一 receipt |
| 外部系统不可用 | 重试间隔 2、4、8、16 秒，第五次失败转入 parked | 先按事件号确认下游是否已落账 |

## 一条对外事件包含什么

将 WEBHOOK_URL 和 WEBHOOK_TOKEN 配置到获准的接收端。调用使用 HTTPS、Bearer 令牌和 JSON，事件体只传租户、部门、申请号及事件号。下游对相同 event_id 应持久化去重并重复返回原回执，不能依赖发送者永不重试。下列为合成协议样例。

```json
{"tenant_id":"beichen","department_id":"finance","request_id":42,"event_id":"00000000-0000-4000-8000-000000000042"}
```

成功响应必须是 2xx 及带有非空 receipt 的 JSON，例如 `{"receipt":"ERP-42"}`。没有配置端点时写 disabled。迁移的历史审批写 legacy。两者都不会因为之后开启回调而自动补发。服务没有自动写入第三方 ERP 的通用账号。

### 现场验收

用两名同部门成员依次提交和批准。令测试接收器先保存事件号再返回 503，第二次返回同一编号的回执。期望发送两次、下游业务记录一条、申请一份、回执一份。再停用审批账号确认旧令牌失效。若需要模型辅助创建申请，可单独运行 V2 实验观察提议和确认之间的边界。接入正式 MCP 之前另做主体绑定、服务端工具白名单和审批快照比对。
""",
30: """
## 三层测试各自证明什么

第一层使用单元测试验证边界，包含无效文件、跨编码空间缓存、异常流、编号检查、登录失效、限流与缺少模型配置。第二层通过真实 HTTP 和数据库核对权限、历史、工单和并发。第三层用浏览器重现不同身份的操作。在隔离目录、测试租户和本机入口运行。真实模型可能计费。

```sh
python -m pip install -r requirements-v3.txt
python -m pip check
python -B -m unittest discover -s tests_v3 -v
python scripts/check_ops.py
```

以下示例适用于新建的测试副本。使用默认 init 生成的随机十六进制密码，不要对已有生产配置直接运行。测试会新建账号和业务数据。浏览器脚本默认查找本机 Chrome。前端自动化与接口回归都要求显式开启合成写入。

```bash
python scripts/manage.py init --mode test
python scripts/manage.py start
python scripts/manage.py smoke-test
npm install --no-save --no-package-lock playwright@1.62.1
export FDE_TEST_WRITE=1
export API_URL=http://127.0.0.1:18080
export FDE_TEST_URL="$API_URL"
export ADMIN_PASSWORD="$(sed -n 's/^ADMIN_PASSWORD=//p' .env)"
node tests_v3/console.cjs
python -B -m tests_v3.live
python -B -m tests_v3.evaluate
unset ADMIN_PASSWORD FDE_TEST_WRITE
```

## 发布时如何保存证据

工作流位于 .github/workflows/ci.yml。将 example-project 作为仓库根目录，推送或 PR 后运行依赖、配置、隔离部署、浏览器、接口、评测和备份恢复。默认用 extractive 保护成本。实际模型应在另一个获准的预发布环境复测，不能拿摘录模式的结果替代。

默认分支手动触发并选择 publish 后才允许归档和发布通过测试的 amd64 后端镜像。release 环境需要在仓库另行设置审批规则。Nginx 配置、静态前端、监控和部署文件需同时锁定到同一份代码版本。镜像推送成功仍要单独核对客户侧部署与可回退性。

### 失败排查

若 API 能启动而浏览器测试失败，先检查入口前缀、CSP、代理缓冲和登录限流。若上传后一直 queued，检查 Worker 心跳和任务租约。若召回通过而业务复核失败，为问题补充逐条事实与来源的人工标注，并保留失败样本。
""",
31: """
## 北辰制造 · 一张报销单走完整个系统

财务被反复询问材料和期限，销售岗位有不同的制度。试点目标是减少返工，同时保留员工提交例外和审核员复核的通道。设业务负责人为财务经理，FDE 负责流程与数据接入，平台工程师负责部署及恢复，质检人员独立维护题集。以下计划和预算均是合成假设。

| 时间 | 操作 | 可复验的交付物 |
|---|---|---|
| 第 1 周 | 跟岗，明确哪些回答必须逐字引用，收集退回原因 | 冻结旧流程基线、部门权限矩阵及盲测样本 |
| 第 2 周 | 在隔离网络起栈，设置模型、编码维度与访问控制 | 健康检查记录、运行版本、模型连接与限额 |
| 第 3 周 | 发布虚构制度，演练问答、撤权、换版及工单重试 | 引用清单、失败样本、单一回执与操作日志 |
| 第 4 周 | 小范围试点、恢复演练和交接 | 对照数据、签收决议、故障负责人和停止条件 |

### 实际操作

1. 按第 26 章启动，进入成员管理。建立 finance 部门成员 lin、审核员 mei 和 sales 部门成员 sales_bo。为各账号使用独立口令。
2. 以 mei 登录，上传标题为“差旅报销办法”的 UTF-8 文件。正文写“差旅报销需要发票、行程单和审批单。请在返程后十个工作日内提交。” 等待可用状态。
3. 以 lin 提问“差旅报销需要哪些材料？”，核对引用、版本、片段和原文。追问“那返程后几天提交？”并核对时限。以 sales_bo 发起同题，销售部无资料时不得显示财务片段。
4. 从 lin 的会话提交“电子行程单能否替代纸质原件”的人工申请。让 mei 审批。未配置回调时应看到本地批准和投递未启用两个不同状态。
5. 用同标题新文件改为五个工作日。待新版 ready，旧会话应遮蔽失效引用。新问答必须以新版本为准，禁止自动补发历史工单。
6. 用第 30 章的脚本复核，再让未参与开发的同事独立恢复旁库。签收时附上本轮文档版本和验收样本，不使用开发题代替客户盲测。

### 成本与放行

示例按 30 人日 × 1600 元、资源 4000 元、风险预留 5200 元计算，共 57,200 元，覆盖四周单部门验证。它是第 6 章十周计划的缩小试点，不能与完整项目预算相加。若每月 3000 次咨询中有 40% 确实各节约 4 分钟，释放时间为 80 小时。按每小时 100 元、月增量成本 3000 元计算，月净收益 5000 元，静态回收期约 11.4 个月。应另外检验人工复核成本和释放时间能否真正转为产出。

试点建议门槛为关键权限组全部执行、发现的越权为零、有效证据宏召回至少 90%、重要金额和期限逐条人工核验、接收端重复业务单为零。若出现一次错误授权或重复写入，暂停相应入口，按第 29 章对账后复测。
"""}
def assemble(download):
    bodies={}
    for n,(label,title,eng,file,files) in enumerate(items,17):
        links='　·　'.join(src(x) for x in files.split())
        top='<div class="jumpfiles"><b>项目源码</b>　'+links+'</div>'
        if file:top+='<div class="introtools">'+download(file,label+' · Markdown')+'</div>'
        body=internal.get(n,'')
        if file:
            doc=content(file)
            if n==22:doc=doc.split('## 企业级 RAG 与回归')[0]
            body+='\n\n'+doc
        if n==23:body='## 企业级 RAG 与回归'+content('model-guide.md').split('## 企业级 RAG 与回归')[1]
        if n==18:parts=project()
        else:parts=render_md(body)
        figs=diagrams3.refs.get(n,[])
        if figs:
            pivot=parts.find('</p>')
            pivot=pivot+4 if pivot>=0 else 0
            parts=parts[:pivot]+figs[0]+parts[pivot:]
            if len(figs)>1:
                k=parts.find('<h3>',len(parts)//3)
                if k<0:k=len(parts)
                parts=parts[:k]+''.join(figs[1:])+parts[k:]
        if n==25:
            data=base64.b64encode((package.here/'desk-v3.png').read_bytes()).decode()
            top+='<figure class="screen"><img alt="北辰工作台中已展开原文引用的中文问答" width="1430" height="910" src="data:image/png;base64,'+data+'"><figcaption>本机联调截图 · 合成资料，已展开引用原文。模型生成内容仍应与适用制度核对。</figcaption></figure>'
        bodies[n]=top+parts
    return bodies

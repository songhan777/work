from html import escape
from pathlib import Path
import figs as f
from ops import table
import io,zipfile,base64

def er():
    f.begin('er','本地数据库 · 九张业务表与一张发件箱表',625,'箭头由父表指向子表。N 表示多条，0..1 表示可选的单条关联。turns 的引用允许为空，events 通过动作名解释 target_id。橙色技术表新增于 V2，兼容没有出站事件的历史工单。')
    for x,y,name,sub,c in [
        (132,62,'documents','id · tenant · dept · version',1),(470,62,'chunks','document_id + chunk',1),(808,62,'feedback','turn_id · helpful',0),
        (132,225,'users','id · tenant · dept · role',2),(470,225,'turns','id · session_id · 引用',0),(808,225,'sessions','id · owner · tenant · dept',2),
        (132,432,'events','id · actor · action · trace',0),(470,432,'requests','id · owner · reviewer · idem',2),(808,432,'tickets','id · request_id 唯一',0)]:
        f.box(x,y,name,sub,c,230,84)
    f.wire(248,62,354,62);f.lab(301,44,'1 → N')
    f.wire(470,105,470,182);f.lab(528,143,'0..1 → N')
    f.path([(585,205),(648,205),(648,142),(808,142),(808,105)])
    f.lab(724,126,'1 → 0..1')
    f.wire(692,225,586,225);f.lab(639,248,'1 → N')
    f.path([(247,245),(300,245),(300,310),(808,310),(808,268)])
    f.lab(583,292,'1 → N  会话归属')
    f.wire(132,268,132,389);f.lab(94,324,'1 → N')
    f.path([(187,268),(187,351),(470,351),(470,389)])
    f.lab(337,337,'申请人 / 审核人 → N')
    f.wire(586,432,692,432);f.lab(639,413,'1 → 0..1')
    f.box(808,564,'outbox','event_id · ticket_id · state',3,230,84)
    f.wire(808,475,808,521);f.lab(855,497,'1 → 0..1')
    f.rect(17,522,630,84,'panel','line')
    f.text(39,549,'批准事务一次提交四类变更',16,'ink',True,'start')
    f.text(39,580,'决定、工单、出站事件、审计。远端接收器使用独立存储，按 event_id 去重。',14,'sub',False,'start')
    f.end()
    return f.figs['er']

def retrieval_figure():
    f.begin('lab2rank','增强检索 · 从候选片段到可核查的原文',398,
            '绿色两路默认启用，蓝色语义路需显式配置。RRF 只使用各路名次。生成模型不可用时仍可返回授权原文，授权或版本发生变化则整次预览作废。')
    f.box(118,153,'授权快照','租户、部门、现行版本',0,184)
    f.box(598,153,'RRF 排序','同一片段合并，取前五',0,176)
    f.box(823,153,'复核证据','无证据不生成',0,178)
    for y,name,desc,c in [(54,'BM25','标题与正文',1),(153,'稀疏余弦','正文双字计数',1),(252,'语义余弦','本机模型，最多 32 段',2)]:
        f.box(360,y,name,desc,c,188)
        f.path([(211,153),(237,153),(237,y),(265,y)],c==2)
        f.path([(455,y),(482,y),(482,153),(509,153)],c==2)
    f.wire(687,153,733,153)
    f.box(823,336,'本机草稿','按需生成，须人工核实',2,178)
    f.box(598,336,'返回前复核','作用域及可见片段',0,176)
    f.box(360,336,'原文与引用','草稿独立展示',1,188)
    f.wire(823,187,823,302,True)
    f.lab(861,251,'已启用')
    f.wire(733,336,687,336,True)
    f.path([(765,187),(765,225),(598,225),(598,302)])
    f.lab(673,207,'无草稿')
    f.wire(509,336,455,336)
    f.end()
    return f.figs['lab2rank']

def delivery_figure():
    f.tracks('lab2ack','发件箱 · 回执丢失后的重试路径',
             '示例按上行从左到右、下行从右到左阅读。接收端已有记录时返回原回执。虚线通向多次失败后暂停投递的分支，须先核对下游状态。',
             [[('本地批准','生成工单和事件',1),('ready → leased','领取 30 秒租约',2),('接收端保存','event_id 唯一',1),('回执丢失','发送端不知道结果',3)],
              [('delivered','保存下游回执',1),('返回原编号','接收端去重',1),('进程重启','同一事件再次投递',2),('ready','首次退避 2 秒',2)],
              [('', '',0),('','',0),('parked','停止重试，人工对账',3),('','',0)]],
             [(662,249,'尝试耗尽')],[(0,1,''),(1,2,''),(2,3,''),(3,7,'超时'),(7,6,''),(6,5,''),(5,4,''),(6,10,'~')])
    return f.figs['lab2ack']

lab4="""
<h3>项目简报与需求基线</h3>
<p>北辰制造是一家虚构的 500 人企业。财务每月会收到大量关于发票、行程单和提交时限的重复咨询。员工从旧群消息转发的截图看不出制度是否过期。业务负责人希望把查资料和发起人工核实放在同一入口，同时保留审批职责。</p>
<p><strong>第一轮现场访谈</strong>　请财务人员现场演示最近三次咨询，分别记录找文件、确认版本和解释例外的时间。让销售人员重复同一操作，确认能否看见财务专用文件。再请 IT 用一名刚转岗的测试员工验证撤权时点。把这三段记录带到需求会，先签制度归属表和工单写入规则。</p>
<div class="note">整个案例、组织、预算、工作量和目标均为教学假设。模拟项目盘点 3,000 篇资料，选择 100 人试点，10 周后分批覆盖 500 人。本地演示只预置两份短文和三个用户，不包含真实员工信息。</div>
"""+table("需求编号|用户要完成的任务|交付判据与验证入口",[
('F01 · 资料管理员','以 UTF-8 纯文本发布财务制度，同名更新','mei 上传后得到文档号、片段数与版本。再提问只能引用新版本。'),
('F02 · 普通员工','询问差旅材料并追问截止时间','lin 首次收到三种材料和来源。带原会话追问“那返程后何时提交？”应命中十个工作日。'),
('F03 · 信息隔离','不能从答案、引用或会话推断其他部门内容','bo 问同一问题没有财务引用。借用 lin 的会话号返回 404。'),
('F04 · 工单确认','先申请，审批后只建一单','相同摘要与键重试得到原申请号。mei 批准两次仍只有一张本地工单。拒绝后不能反向批准。'),
('F05 · 运营','员工评价回答，审核员观察部门统计','同一轮次覆盖原反馈。部门统计呈现事件量，重复反馈会增加操作次数。'),
('F06 · 证据复核','同一问题能查到多条现行资料','lin 在增强预览中核对原文和版本。bo 看不到财务证据。预览不会改变反馈指向或写入会话。'),
('F07 · 工单交付','接收端已保存工单事件，回执却没到','模拟重启并用原事件号重试，接收端仍只有一条记录。多次失败的事件暂停并交人工对账。'),
('N01 · 质量与容量','在线响应可测，负载升高时可降级','生产目标为 Recall@5 ≥ 90%、边界集泄露 0、客户端首字 p95 ≤ 2.5 秒、整月可用性 ≥ 99.9%。按第 7、8 章复验。'),
('N02 · 恢复与审计','重建服务并定位关键操作','生产目标为 RTO ≤ 60 分、RPO ≤ 15 分。恢复演练复核授权、版本与工单数，追踪号可串起调用。')
])+"""
<h3>身份与操作权限矩阵</h3>
<p>验证成功的 JWT 只提供主体标识。后端按用户表查询当前租户、部门与角色。每次复用会话都重新检查归属和范围。试点租户代号为 <code>beichen</code>，接口不接受调用方传入的角色字段。</p>
"""+table("操作|lin · 财务员工|bo · 销售员工|mei · 财务审核员",[
('知识范围','财务现行版','销售现行版','财务现行版'),
('增强预览','财务最多五段','销售最多五段','财务最多五段'),
('会话和反馈','仅本人','仅本人','仅本人'),
('发布文档','禁止','禁止','仅财务'),
('提交申请','允许','允许','允许，不能自审'),
('查询申请','本人本部门','本人本部门','财务部门'),
('审批与统计','禁止','禁止','审批他人，读部门计数')
])+"""
<div class="warn"><strong>演练边界</strong>　销售部没有预置审核员。因此 bo 只能演练隔离和提交，不能在三人样例内走完销售审批。上线前须给每个范围配置替补审核员，并处理转岗、离职、超时和升级转派。</div>
<h3>模块拆分与数据设计</h3>
<p>选择 Python 和 FastAPI 便于在同一进程演示 HTTP 校验与业务代码。核心只依赖 Python 标准库，可独立测试。SQLite 负责小规模事务和持久化。对共享数据库、多副本、后台任务及语义检索的需求，按照第 3 章逐项替换。</p>
"""+er()+"""
<ul><li><b>资料域</b>　同租户、同部门、同标题、同版本禁止重复。每个片段有独立序号。标题改名在样例中算新文档，原文不会自动撤回。生产应使用稳定文档 ID 和生效区间。</li>
<li><b>会话域</b>　只存片段引用，不保存整段聊天。历史问题省略主语时，代码通过前缀识别追问，只从上一次命中的文档再查。上一版已失效时应创建新会话重新提问。</li>
<li><b>动作域</b>　申请人的幂等键只在其租户与部门内有效。批准后，工单表的唯一约束防止重复建单。一个工单对应至多一条出站事件，重复投递沿用同一个事件号。</li>
<li><b>交付域</b>　V2 的 <code>outbox</code> 保存租约、尝试次数、下一次可投递时刻和回执。工作台的 approved 表示本地批准。远端交付须另查回执。第 5 章的独立演练以第二个 SQLite 文件中的 received 表模拟接收端。</li>
<li><b>审计域</b>　事件行记录操作者、范围、目标与追踪号。普通操作日志不写问题和令牌。审计日志不能替代权限策略，线上还需独立受控存储、留存策略和告警。</li></ul>
<h3>接口契约与异常处理</h3>
<p>本地基址为 <code>http://127.0.0.1:8000</code>。根路径提供浏览器控制台，<code>GET /openapi.json</code> 给出机器可读契约。除控制台、契约及健康探针外，业务请求都带 <code>Authorization: Bearer &lt;实验令牌&gt;</code>。有请求体时采用 JSON。成功返回 HTTP 200，响应头的 <code>X-Trace-Id</code> 用于排查。</p>
"""+table("方法与路径|请求约束|响应与注意事项",[
("GET /health","不传请求体","读取用户表成功时 status=ok。探针不验证外部模型。"),
("GET /me","有效令牌","读回当前 id、tenant、dept、role。工作台据此选择可用菜单。"),
("POST /documents","title 1～100 字，text 1～20,000 字","document_id、title、version、chunks。主体必须是审核员。"),
("POST /ask","question 1～500 字，session_id 首次省略","answer、sources、session_id、turn_id。无可用证据时 sources 为空。"),
("POST /assist","仅 question 1～500 字，使用服务端模型配置","answer 是首段原文或拒答。sources 最多五段，含 quote。draft 是未核草稿或 null，另有 mode、elapsed_ms。"),
("POST /feedback","turn_id 正整数，helpful 布尔值","返回轮次和更新后的评价，不能评价他人。"),
("POST /requests","summary 1～200 字、key 1～64 字","id、status。不得复用相同键提交不同摘要。"),
("GET /requests","无参数","按编号倒序返回可见的最近 100 条，含 reviewer 和 ticket_id。"),
("POST /requests/{id}/approve","正整数编号，无需请求体","approved 及 ticket_id。只能处理本部门他人的申请。"),
("POST /requests/{id}/reject","正整数编号，无需请求体","rejected，ticket_id 为空。"),
("GET /metrics","本部门审核员","按活动名称聚合累计次数。该接口是 JSON，未接入 Prometheus。")
])+"""
<p>例如 <code>POST /ask</code> 发送 <code>{"question":"差旅报销需要哪些材料？"}</code>。当用户为 lin 且种子资料未变，预期 <code>sources[0]</code> 指向《差旅报销办法》v1 第 1 段。客户端应保存返回的会话号，不能拿别人的会话号续问。</p>
<p>同样的 JSON 发给 <code>POST /assist</code>，可在 <code>sources[0].quote</code> 直接看到原文。该接口独立处理单题，传入 session_id 会收到 422。elapsed_ms 只包括后端预览处理，不能作为客户端首字延迟。</p>
<p>401 时重新取得合法凭证，403 时检查角色，404 时不对外区分资源不存在和无权访问。工单路径的 409 需核对幂等键和历史决定，预览路径的 409 需检查授权、资料变更及片段上限。422 需更正输入。503 时检查数据库可用性，避免盲目重试版本发布。</p>
<div class="warn"><strong>超时后先核对事实。</strong>　回执没到时，接收端可能尚未写入，也可能已经提交。申请超时先查询原申请，必要时以相同摘要和幂等键重试。工作台的键只保存在当前身份的页面内存里，刷新或退出后不要直接再次点击提交。出站投递按事件号对账，不能换个编号再发。</div>
<h3>从验收到收益复盘</h3>
<p>试点中给同部门相近岗位分组，交叉执行旧流程和新流程。随机打乱任务顺序，分别记录人工查找、复核和纠错用时。独立抽查正确率和越权，不将点击次数计作解决件数。先确认质量下限，再估计节省的工时中有多少能够实际用于其他任务。</p>
<div class="planner"><h4>试算每月能回收多少投入</h4>
<p class="muted">按第 6 章预算上限 374,000 元计算。修改任一输入即可复算。每问技术变动费 0.016 元，固定资源每月 5,200 元。</p>
<div class="grid">
<label>月提问数<input id="volume" type="number" min="0" max="10000000" step="1" value="50000"></label>
<label>可计收益占比 %<input id="solve" type="number" min="0" max="100" step="0.1" value="40"></label>
<label>每次净省分钟<input id="minutes" type="number" min="0" max="1440" step="0.1" value="2"></label>
<label>人时价值（元）<input id="wage" type="number" min="0" max="100000" step="0.01" value="90"></label>
<label>月运维人力（元）<input id="maint" type="number" min="0" max="10000000" step="0.01" value="8000"></label>
</div><output id="result" aria-live="polite"></output><button class="btn" id="restore">恢复示例值</button>
<p class="muted">月收益 = 问数 × 可计收益比例 × 节省分钟 ÷ 60 × 人时价值。月净收益再扣技术费和运维人力。静态回收期自稳定运行开始算。首年 ROI =（12 × 月净收益 − 项目投入）÷ 项目投入。</p></div>
<p>默认示例每月释放约 667 小时，折合 60,000 元。扣掉 6,000 元技术费用和 8,000 元运维人力后，静态回收期约 8.1 个月。该算法未折现，未计客户内部改造、迁移和培训时间。释放的工时未必转化为现金节省，签约时应与财务另核。</p>
"""

how={
'app/agent.py':('单步工具提议、校验与人工确认','python -B -m app.agent','先得到回答，再依次显示 confirmation_required、pending 和 approved。工具不在允许列表或带额外参数时拒绝。'),
'demo.py':('从一次临时数据库走完流程','python -B demo.py','财务命中、追问命中、销售拒答、审批后出现 ticket_id。请从项目根目录运行。'),
'evaluate.py':('合成固定题集回归','python -B evaluate.py','核对命中、拒答、越权与延时。样本少，不能推断生产召回。若分数改变，检查题库版本和分段规则。'),
'evaluate_v2.py':('冻结语料与多证据评测','python -B evaluate_v2.py','检查前五命中、首条对照、拒答和授权。加 --local 前先配置本机模型，任何降级都会令本机验收失败。'),
'datasets/retrieval-v2.json':('22 道合成题与冻结资料','python -B evaluate_v2.py','R10～R12 各有两条标准证据。变更资料后须一起更新标注及版本。'),
'app/retrieval.py':('受限检索、RRF 和范围复核','python -B -m app.local_model','离线时输出原文及引用。遇到 409 检查可见片段数量和版本，不能绕过授权。'),
'app/local_model.py':('可选本机编码与生成','python -B -m app.local_model','未设置模型时返回 offline，启用后核查 mode 和 draft。服务端口、模型属性或输出不符时会降级。'),
'app/workflow.py':('发件箱与回执恢复演练','python -B -m app.workflow','使用两份临时库，模拟回执丢失后重启。预期下游仅一条记录，真实部署需另设消费者。'),
'tests/test_enhanced.py':('权限、版本、排序与模型契约','python -B -m unittest discover -s tests -p test_enhanced.py -v','用环回端口模拟三类 Ollama 请求，不需要模型权重。若绑定失败请检查本机端口策略。'),
'tests/test_workflow.py':('故障、租约、重复投递和对账','python -B -m unittest discover -s tests -p test_workflow.py -v','注入写入失败、网络超时及租约接管，检查最终状态和去重。'),
'app/core.py':('Desk 业务逻辑、分段、授权和匹配','python -B demo.py','一次写事务内完成查权与写入。遇到锁超时先检查并发写入量，不要增加 SQLite 副本数。'),
'app/schema.sql':('建表与引用约束','python -B demo.py','Desk.setup 按需新建 outbox，不重放 V1 历史工单。其他结构变更需备份并另做迁移。'),
'app/api.py':('输入校验、鉴权、追踪和路由','python -m uvicorn app.api:app --host 127.0.0.1 --port 8000 --no-access-log','设置 JWT_SECRET 后运行，/health 返回 ok。401 先核对密钥和时钟。'),
'app/console.html':('同源控制台与审核工作台','启动 API 后打开 http://127.0.0.1:8000/','浏览器提交 JWT 后显示可见申请。不能将 HTML 单独双击当作服务端。'),
'app/issue.py':('本地签发 15 分钟实验凭证','python -m app.issue mei','输出一枚短时令牌。密钥长度不足将停止运行。生产改接企业身份源。'),
'app/mcp_demo.py':('隔离子进程内的 MCP 客户端','python -B -m app.mcp_demo','预期 approved 和工单号 1。若找不到 mcp，确认子进程使用同一虚拟环境。'),
'app/mcp_server.py':('白名单只读工具 ticket_status','python -B -m app.mcp_demo','客户端传入受控环境，读回授权范围内的状态。不要通过标准输出调试工具进程。'),
'app/integrations.py':('外部向量、缓存与模型流','python -m app.integrations','完成第 5 章外部依赖后运行。预期输出授权来源和草稿。检查维度、密钥、RLS 和服务配额，真实调用可能计费。'),
'infra/postgres.sql':('向量表与行级策略初始化','psql -v ON_ERROR_STOP=1 -f infra/postgres.sql','以迁移角色连接隔离空库，需预装 pgvector、预建 beichen_app。成功提交事务，不能直接重复建表。'),
'Dockerfile':('非 root 容器构建','docker build -t beichen-api:lab .','产生本地镜像。拉取失败检查仓库与代理。实际投产请锁定基础镜像摘要。'),
'compose.yaml':('本地端口与数据卷','docker compose up --build -d --wait','设置密钥后检查健康状态和数据卷权限。仅绑定回环地址。'),
'infra/k8s.yaml':('单节点实验部署','kubectl apply --dry-run=client --validate=false -f infra/k8s.yaml','检查 PVC、Deployment、Service。实际运行需镜像、存储类和 Secret。先核实实验上下文，客户端检查可能仍需 API 发现。'),
'.github/workflows/ci.yml':('持续集成与手动交付','以 example-project 为仓库根目录，在隔离分支发起代码审查','普通运行做测试和容器检查。默认分支手动运行才进入 lab 发布，需配置环境审批、镜像拉取和受限凭证。'),
'.env.example':('配置项清单','按 README 在本机设置环境变量','空值有意保留。Python 不会自动读 .env。切勿把真实值写入代码或镜像。')
}

INCLUDED=set(how)|{'.dockerignore','.gitignore','README.md','requirements-extra.txt','requirements.txt','app/__init__.py','tests/test_adapters.py','tests/test_api.py','tests/test_core.py'}
def chapter5(root):
    paths=[root/n for n in INCLUDED]
    if not all(p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(root.resolve()) for p in paths):
        raise ValueError('示例文件缺失或超出项目目录，请复查 lab.how')
    files={p.relative_to(root).as_posix():p.read_bytes() for p in paths}
    archive=io.BytesIO()
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
        for n,b in sorted(files.items()):
            info=zipfile.ZipInfo('example-project/'+n,(2026,12,29,0,0,0))
            z.writestr(info,b,compress_type=zipfile.ZIP_DEFLATED)
    data=base64.b64encode(archive.getvalue()).decode()
    s='''<h3>先在本机复现三条业务路径</h3>
    <p>使用 Python 3.12。下载源码后解压，在含 <code>demo.py</code> 的目录打开终端。随交付包已有同名文件夹的读者直接进入即可。所有命令默认在项目根目录执行。</p>
    <div class="introtools"><a id="download" class="btn primary" download="example-project.zip" href="data:application/zip;base64,'''+data+'''">下载完整示例项目 ↓</a><a href="#sources" class="btn">查看全部源码</a></div>
    <pre><code class="language-bash">python -B demo.py
python -B evaluate.py
python -B -m unittest discover -s tests -v</code></pre>
    <p>第一条命令使用临时库，打印 7 组记录，再自动清理。第二条对原有 12 道合成题计分。第三条运行测试，纯标准库模式应通过 19 项，另有 5 项按依赖跳过。安装完整依赖后应通过 24 项。若 Windows 上只有 Python 启动器，可用 <code>py -3.12</code> 替换 <code>python</code>。</p>
    <div class="grid"><div class="card"><h4>读资料</h4>lin 命中财务原文，追问“那返程后何时提交？”返回“请在返程后十个工作日内提交。”</div>
    <div class="card"><h4>拒绝越权</h4>bo 看不到财务文档的标题和正文。结果应为通用拒答，来源列表为空。</div>
    <div class="card"><h4>写入工单</h4>lin 用 case-01 申请，mei 复核。只有 approved 后才出现本地工单编号。</div></div>
    <h4>选择适合当前环境的实验</h4>
    <p>离线版用 Python 标准库和内置 SQLite。增强版可使用本机 Ollama 编码与生成，工作台本身只需安装 API 依赖。生产参考版单独提供数据库、缓存、外部模型与发布配置。基础版和增强版都不需要外部模型密钥。</p>
    <pre><code class="language-bash">python -B -m app.local_model
python -B evaluate_v2.py
python -B -m app.workflow</code></pre>
    <p>未配置本机模型时，这三条命令分别展示离线双路检索、22 道冻结题的指标和回执丢失后的恢复。均使用临时库。后文解释每项输出，并给出本机语义模型的可选配置。</p>
    <h3>搭建 API 和浏览器工作台</h3>
    <p>以下为 Windows PowerShell 进行本地演练的命令。使用虚拟环境中的解释器，不需要改脚本执行策略。首次安装依赖需要联网。执行前请确认本机 8000 端口空闲。</p>
    <pre><code class="language-powershell">python -m venv .venv
.\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt
$env:JWT_SECRET = .\\.venv\\Scripts\\python.exe -c "import secrets; print(secrets.token_hex(32))"
.\\.venv\\Scripts\\python.exe -m app.issue lin
.\\.venv\\Scripts\\python.exe -m app.issue bo
.\\.venv\\Scripts\\python.exe -m app.issue mei
.\\.venv\\Scripts\\python.exe -m uvicorn app.api:app --host 127.0.0.1 --port 8000 --no-access-log</code></pre>
    <ol><li>浏览器访问 <code>http://127.0.0.1:8000/</code>。按打印顺序使用第一枚令牌登录 lin。点“发送”建立会话，再用同一问题点“增强检索预览”，核对原文、版本和耗时。预览不占会话轮次，“有帮助”仍评价最近一次会话回答。</li>
    <li>追问“那返程后何时提交？”并点“发送”。核实十个工作日，提交反馈并申请人工协助。“新会话”会清空原会话视图与增强预览。</li>
    <li>清空身份，使用第二枚令牌以 bo 登录。复用默认问题，检查两种查询都没有财务来源，申请列表看不到 lin 的申请。</li>
    <li>以第三枚令牌登录 mei，核对摘要后批准申请。刷新部门统计。离线模式可看到 preview_offline 次数。以同一个新标题分别上传两个版本的测试制度，再用 lin 检查增强预览只命中现行版。</li>
    <li>按 Ctrl+C 关闭服务。默认库 <code>beichen.db</code> 会保留动作。过期后在原终端使用同一密钥重新签发，换终端不会自动继承密钥。</li></ol>
    <div class="warn"><strong>仅限本地</strong>　持有共享密钥就能签发三个账户的令牌。不要在共享屏幕、CI 日志或群聊中展示它们。连接企业环境前应替换签发器、启用 HTTPS 并删除种子数据。</div>
    <h3>从一段原文追到一行数据库记录</h3>
    <p>先打开 <code>app/core.py</code>，按 <code>publish → split_text → embed → Desk.ask</code> 追踪一遍。文本按中文句末和换行切分，长句继续按 240 字拆分。删除标点后，“差旅报销”得到“差旅、旅报、报销”三个相邻字符对。计数向量的点积除以两个向量的长度乘积，就是余弦相似度。</p>
    <p>查询先在 SQL 内限定部门、租户和现行版本，再给候选逐条打分。得分至少 0.16，且需命中至少两个不同字符对，只有一个字符对的短查询允许命中一个。仅返回得分最高的原句。该阈值为教学参数，无法处理所有同义词、否定词和间接指代。生产上线前需使用第 8 章方法校准。</p>
    <p>再看 <code>Desk.decide</code>。数据库写锁覆盖查申请、查审核人、更新状态、写工单、登记发件箱和审计这一段。相同决定重复提交读回同一工单，反向决定报冲突。外部请求不占用这段写锁。</p>
    <h3>增强预览怎样选出五段证据</h3>
    <p>进入 <code>app/retrieval.py</code>，从 <code>preview</code> 跟到 <code>visible</code>。数据权限由服务器确认，IDF 统计也只在当前授权范围内计算。最新版超过 500 个可见片段时直接返回 409，避免悄悄截掉某一组数据。</p>
    '''+retrieval_figure()+'''
    <ol><li><b>两路稀疏检索。</b>　两路共享前面的正文重叠数和 0.16 余弦门槛。BM25 对标题加正文计算词频与长度惩罚，参数 k1 为 1.2，b 为 0.75。另一路只按正文的双字向量余弦排序。</li>
    <li><b>第三路语义检索。</b>　显式配置本机模型后，最多对 32 段可见原文与问题一起编码。归一化后取相似度至少 0.72 的片段。这个示例门槛需按模型再校准。超过 32 段时直接走两路稀疏检索。</li>
    <li><b>排名融合。</b>　每一路按名次从 1 开始计分，片段贡献为 1 / (60 + 名次)。同一路重复出现只算一次，未入选贡献为零。两路都排第二的片段得 2/62，高于只在一路排名第一的 1/61。按总分取前五，同分按文档号降序和段号升序处理。</li>
    <li><b>复核再展示。</b>　本机生成前以及返回前重新核对身份范围与可见片段。数据变更则丢弃旧结果。没有命中时给出拒答，任何生成草稿都不能直接执行工具。</li></ol>
    <p class="note"><strong>对照源码</strong>　阅读 <a href="https://github.com/pgvector/pgvector-python/blob/b6eb8e0138d095741fd708b0113f2d68697d3651/examples/hybrid_search/rrf.py#L25-L49">pgvector-python 的 RRF 查询</a>，跟踪两个候选集如何通过 ID 联合。再看 <a href="https://github.com/apache/lucene/blob/c99f0440fcd04d042fa9980f6fe64cbb8d3594a4/lucene/core/src/java/org/apache/lucene/search/similarities/BM25Similarity.java#L139-L141">Lucene 的逆文档频率</a>。本项目以中文双字和标准库重新实现适合小语料的版本。</p>
    <h3>本机模型与降级路径</h3>
    <p>仅使用虚构数据。先按 <a href="https://docs.ollama.com/faq">Ollama 本地模式说明</a> 在服务进程设置 <code>OLLAMA_NO_CLOUD=1</code> 并重启。确认同一主机的 127.0.0.1:11434 由可信服务提供。模型下载需联网，请先核对许可、存储与内存条件。已安装其他模型可按实际名称替换。</p>
    <pre><code class="language-powershell">ollama pull embeddinggemma
ollama pull qwen2.5:1.5b
ollama list
$env:FDE_EMBED_MODEL = "embeddinggemma"
$env:FDE_CHAT_MODEL = "qwen2.5:1.5b"
python -B -m app.local_model
python -B evaluate_v2.py --local</code></pre>
    <p>在已设置变量的同一终端重启 Uvicorn 后，工作台的预览也会走本机模型。两项都留空恢复离线，只设一项会提示补全。容器回环地址指容器自身，示例适用于在宿主机直接启动的服务。</p>
    <p><code>app/local_model.py</code> 发文本前先访问 <code>/api/show</code> 排除远端模型标记，然后请求 <code>/api/embed</code> 和必要的 <code>/api/generate</code>。网络操作超时为 10 秒。参看 Ollama 的 <a href="https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L945-L960">模型属性</a> 与 <a href="https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L1148-L1172">响应终止字段</a>。只有完整终止的文本才显示为未核草稿。</p>
    '''+table('mode|当前路径|下一步',[
        ('offline','未配置模型或没有可见资料','检查资料范围和词面重叠。'),
        ('local','本机编码成功，有命中才生成','人工核实草稿和原文，检查语义阈值。'),
        ('capacity_fallback','超过本机编码片段上限','仍有稀疏检索。按数据分区规划独立索引。'),
        ('embedding_fallback','编码失败，只用稀疏结果','检查模型属性、维度、数值或冷启动耗时。'),
        ('generation_fallback','语义检索可用，草稿被丢弃','检查生成服务和结束原因。先展示证据。')
    ])+'''
    <h3>复算一次多证据题的结果</h3>
    <p><code>python -B evaluate_v2.py</code> 读取 <code>datasets/retrieval-v2.json</code> 的 bc-2026.12-v2 版本。14 道有依据题中，11 道只需一个片段，3 道各需两个。另有 4 道部门隔离、1 道退役条款和 3 道资料不足题。以下为固定合成题的离线实测，未使用真实模型。</p>
    '''+table('指标|离线结果|按题复算',[
        ('首条宏平均召回率','原版与双路均为 89.29%','(11 × 1 + 3 × 0.5) ÷ 14。第一条即使完全正确，双证据题也只能覆盖一半。'),
        ('Recall@5','100%','对有依据题分别计算前五中正确证据占标准证据的比例，再对 14 题取平均。'),
        ('MRR@5','1.0000','第一个正确片段排名的倒数取平均。五条都不对时该题为零。'),
        ('平均返回精确率','90.48%','各题命中数除以实际返回条数，再对可回答题平均。空结果按零计。'),
        ('应拒题正确率','8/8','必须同时满足通用拒答、无引用和无草稿。所有返回片段另查是否授权且现行。')
    ])+'''
    <p>R01 找到报销材料，同时带回培训费和预付款两个干扰片段。单题召回为 1，返回精确率却只有 1/3。R10 同时需要材料清单和返程时限，查看前五后才覆盖两条。因此不能从不同 K 的召回率直接推断排序算法更好。</p>
    <p>CI 要求前五召回率至少 90%、应拒题全部通过、没有越权或过期证据。使用 <code>--local</code> 时任何一次降级都会使本机验收失败。独立的客户盲测仍须另做，也要人工审查草稿忠实度。</p>
    <h3>回执丢失后如何恢复</h3>
    <p>运行 <code>python -B -m app.workflow</code>。上游和接收端各用一个临时库。接收端保存事件后，演练主动制造超时。调用者此刻只知道没有收到回执，不能据此判断业务失败。</p>
    '''+delivery_figure()+'''
    <p>第一次投递后状态回到 ready，重启后使用同一个 event_id 再投递，接收端命中唯一键并返回原编号。最后应看到 delivered 和下游唯一记录数 1。接收端只接收事件号、工单号、租户和部门。</p>
    <p>消费者在短事务中领取 30 秒租约，离开写锁再发送。旧租约迟到时不得覆盖后继进程的回执。最多投递五次，失败后分别等待 2、4、8、16 秒。耗尽后进入 parked，先向接收方查证，再由有权人员决定是否补发。参见 <a href="https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html">AWS 事务发件箱设计</a>。</p>
    <div class="warn"><strong>迁移与运行边界</strong>　升级前停服并备份。V2 启动时按需创建 outbox，V1 的历史工单不会自动补发。工作台批准时只登记事件，独立演练使用自己的临时库。接入真实工单平台还需部署常驻消费者、配置下游鉴权、设置积压告警与人工对账。</div>
    <h3>接入 MCP、模型与向量存储</h3>
    <p><b>先验证 Agent 能做什么。</b> 运行 <code>python -B -m app.agent</code>。这个独立的离线练习让模型提议和用户点击使用固定数据，真正执行资料查询和数据库事务。工具只有 <code>lookup_policy</code> 和 <code>propose_ticket</code>，没有批准工具。修改待审摘要后，旧的用户确认失效。即使确认通过，仍需另一名审核员批准。</p>
    <p>接入真实模型时，使用 <code>propose_with_model</code> 获取单个结构化调用，业务层核对工具、参数、用户身份和确认内容后再调用 <code>dispatch</code>。不接受并行提议或未完成的响应。由本地代码直接返回引用或申请状态，无需把原文再发送给模型。参见 <a href="https://developers.openai.com/api/docs/guides/function-calling">OpenAI 工具调用与严格模式说明</a>。</p>
    <p>在激活的虚拟环境执行下列命令。Windows 也可直接把每个 <code>python</code> 换成 <code>.\\.venv\\Scripts\\python.exe</code>。这三条命令只安装包、跑测试和使用本地标准输入输出，不会调用计费模型。</p>
    <pre><code class="language-bash">python -m pip install -r requirements-extra.txt
python -B -m unittest discover -s tests -v
python -B -m app.mcp_demo</code></pre>
    <p><b>MCP</b>　演示进程先准备已审批的本地工单，子进程只暴露 <code>ticket_status</code>。主体由进程环境固定，工具参数只有申请编号。返回 approved 和编号 1。不要允许模型改动子进程的命令、身份或数据库路径。</p>
    <p><b>外部适配器</b>　这是独立实验，不会自动替换控制台后端。请先阅读源码包 README。在隔离 PostgreSQL 空库预装 pgvector、创建受限角色后执行迁移，给应用配置相应连接。为 Redis 设置受控访问。按 <code>.env.example</code> 设置进程环境变量，确认数据可以发送给所选模型供应商且费用获准后才运行 <code>python -m app.integrations</code>。</p>
    <ul><li>编码模型须支持 1,536 维。写入前先完成所有异步编码，同时最多执行四项。缓存按租户、部门、模型、维度、内容分隔，保留 180 秒。连接或限流异常时最多尝试三次，等待 0.25 秒和 0.5 秒。</li>
    <li>在数据库事务内设置权限范围。查询按余弦距离从小到大排序，实验筛选距离小于 0.50 的前三条。与离线字符打分和生产 Recall@5 的 K 值分别校准。</li>
    <li>生成走 Responses 事件流，提示词版本保存在 <code>PROMPT_VERSION</code>。收到结束事件前的文本仅是草稿，失败后应作废。接入用户界面之前要补充分句核验、引用映射和最终授权。当前 CLI 输出仅适合合成数据。</li></ul>
    <h3>测试、容器与部署前检查</h3>
    <p>先执行单元与集成测试，再按 README 验证 Compose 的 <code>/health</code> 和数据卷。单节点 Kubernetes 清单采用 Recreate 与单副本，以免把 SQLite 作为多写共享库。生产发布前将状态外置，并完成第 7 章演练。</p>
    <pre><code class="language-bash">docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
docker compose down</code></pre>
    <p>这些命令要求已安装 Docker Compose、环境中已有实验密钥。成功时 api 容器显示 healthy，最后一行停止实验并保留命名卷。构建失败先查镜像来源和依赖下载。GitHub Actions 工作流仅在把项目目录作为仓库根目录后生效。</p>
    <h3>按文件查看完整源码</h3>
    <div id="sources"><p>下列文件与内嵌 ZIP 对应。点文件名展开，可整段复制。搜索会覆盖折叠内容。每个文件所属的运行入口、依赖与常见问题可在上文及项目 README 交叉查阅。</p>'''
    tree=['example-project/']
    def walk(pre,pad):
        children=sorted(set(a[len(pre):].split('/')[0] for a in files if a.startswith(pre)),key=lambda n:(pre+n in files,n))
        for i,n in enumerate(children):
            last=i==len(children)-1
            sub=pre+n not in files
            tree.append(pad+('└── ' if last else '├── ')+n+('/' if sub else ''))
            if sub:walk(pre+n+'/',pad+('    ' if last else '│   '))
    walk('','')
    s+='<pre><code class="language-text">'+escape('\n'.join(tree))+'</code></pre></div>'
    for n,b in sorted(files.items(),key=lambda i: (['README.md','demo.py','app/core.py','app/schema.sql','app/api.py','app/console.html'].index(i[0]) if i[0] in ['README.md','demo.py','app/core.py','app/schema.sql','app/api.py','app/console.html'] else 6,i[0])):
        lang={'.py':'python','.html':'html','.sql':'sql','.yaml':'yaml','.yml':'yaml','.md':'markdown','.json':'json'}.get(Path(n).suffix,'docker' if n=='Dockerfile' else 'text')
        title,cmd,desc=how.get(n,('测试用例','python -B -m unittest discover -s tests -v','安装扩展依赖后应无跳过。失败时用临时库单独复测该组。') if n.startswith('tests/') else ('项目说明与配置','按照项目 README 使用','配置或说明文件随项目生效。依赖版本以对应清单为准。'))
        s+=f'<details class="source" id="src-{n}"><summary>{n}　·　{title}</summary><p><code>{escape(cmd)}</code>　{desc}</p><pre><code class="language-{lang}">'+escape(b.decode().replace('\r\n','\n'))+'</code></pre></details>'
    return s

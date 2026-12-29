"""现场交付与行业设计练习。只生成片段，示例代码在直接执行模块时才运行。"""

from html import escape
from textwrap import dedent
from urllib.parse import quote

import figs
from ops import table

chapters = {}

extra_templates = [
    ("现场跟岗观察单", "观察一件已获授权的工作，分开记录客户说法、现场事实和待证假设。", """
    [跟岗] OBS-___　日期与班次 ______　岗位 ______　观察人 ______
    范围授权编号 ______　是否准许录屏 □否 □是　记录销毁日 ______
    业务对象及脱敏编号 ______　触发事件 ______　谁确认完成 ______
    步骤｜经办角色｜操作系统｜判断依据｜动手秒数｜等待秒数｜下一状态
    01  ｜________｜________｜________｜________｜________｜________
    02  ｜________｜________｜________｜________｜________｜________
    执行者说 ______　实际看到 ______　两者有差异的原因待查 ______
    本次例外 ______　重做了哪一步 ______　若省掉该步会损失什么 ______
    下次采样需覆盖的部门 / 班次 ______　证据编号 ______
    观察结论由 ______ 在 ______ 复核　仍未证实的假设 ______
    """),
    ("试点评审决议", "在演示前冻结题集版本与通过条件。会后把决议和剩余风险交给有权签字的人。", """
    [评审] PILOT-___　主张验证 ______　明确排除 ______
    基准流程 ______　候选版本 ______　题集版本 ______　盲测保管人 ______
    指标｜分母及样本数｜基准值｜候选值｜最低要求｜取证位置
    ____｜____________｜______｜______｜________｜________
    严重错误红线 ______　实测反例 ______　未验证依赖 ______
    现场换人操作结果 ______　旧流程恢复结果 ______
    决议 □继续 □缩小范围 □修复重测 □终止
    批准的用户范围 ______　资源上限 ______　下一次停止条件 ______
    待办人 ______　最晚日期 ______　复测版本 ______
    业务签字 ______　技术签字 ______　安全复核 ______
    """),
    ("异常数据处置单", "记录受影响的数据批次和恢复条件，避免把原文、身份凭证或敏感附件放进问题单。", """
    [数据] DATA-___　批次 ______　数据负责人 ______　发现时间 ______
    问题 □缺权限标签 □版本冲突 □解析错误 □删除未同步 □其他 ______
    总数 ______　异常条数 ______　受影响索引 / 缓存 / 链接 ______
    风险范围 ______　已发布过吗 ______　是否触发事件响应 ______
    临时措施 □隔离新批次 □禁用受影响入口 □失效旧引用 □其他 ______
    修复来源与批准人 ______　修复前后记录数 ______　重建批次 ______
    验证账号范围 ______　正例结果 ______　拒答结果 ______　旧链接结果 ______
    解除隔离的依据 ______　复核人 ______　完成时间 ______
    预防规则及回归题编号 ______　下一次巡检时间 ______
    """),
    ("客户独立操作验收单", "由客户团队操作，交付方只观察。记录需要提示的位置，补齐文档后换人复测。", """
    [接管] OWN-___　环境 ______　版本 ______　客户操作者 ______
    操作｜目标时间｜实际时间｜是否需提示｜结果｜证据号
    查引用及版本｜____｜____｜____｜____｜____
    撤销测试权限｜____｜____｜____｜____｜____
    查失败请求与回执｜____｜____｜____｜____｜____
    切回人工流程｜____｜____｜____｜____｜____
    重放固定评测集｜____｜____｜____｜____｜____
    卡住的步骤 ______　手册修订位置 ______　后续培训 ______
    生产值班主责 ______　替补 ______　升级联系人 ______
    交付方临时权限撤销时间 ______　遗留责任人 ______
    复测人 ______　复测日期 ______　结果 □独立完成 □待修复
    """),
]

chapters[13] = """
<h3>现场工程师怎样判断自己做对了</h3>
<p>客户希望“让大家少问财务”。如果助手只把咨询量压低，却让员工把缺票的单据交上去，财务补件的时间可能更长。第一次见面时就要追到业务动作的终点。谁接收报销单，怎样算一次提交成功，过几天才能知道有没有被退回？</p>
<h4>从公开的一手资料读职责</h4>
<div class="grid">
<div class="card"><h4>工程交付</h4><p><a href="https://openai.com/careers/forward-deployed-engineer-singapore-singapore/">OpenAI 新加坡 FDE 岗位</a>把需求探索、技术范围、设计、开发和正式上线串在一起。岗位也看重实际采用、工作效果和评测反馈。<a href="https://openai.com/careers/deployment-lead-fde-nyc-new-york-city/">同团队部署负责人岗位</a>还覆盖主管沟通、投资依据与变更管理。现场先确定各自的决策权。</p></div>
<div class="card"><h4>现场与产品协作</h4><p><a href="https://www.palantir.com/docs/foundry/architecture-center/overview">Palantir 架构说明</a>描述了现场工程与核心工程团队交换反馈的做法。它用业务对象、可执行动作和权限表达流程。放到报销场景，可先写出“制度、申请、工单”三类对象，再逐一确认谁能发布、批准和撤回。</p></div>
</div>
<p><b>公开案例一 · 初入陌生行业</b>　OpenAI 的 FDE 负责人在 <a href="https://openai.com/index/forward-deployed-engineering-means/">团队工作回顾</a>中介绍，有工程师加入半导体验证团队时缺乏行业经验。他们跟随客户工程师了解任务，共同制作评测，检查生成的测试是否有用、诊断是否准确。后续又把多个专用应用的公共部分合并。借鉴到北辰，先让财务人员独立标出可接受的证据和拒答条件，看到不同部门重复需要同一能力后，再抽出检索与引用接口。</p>
<p><b>公开案例二 · 试点成绩不够时</b>　同一篇回顾还提到，某电信客户尝试将客服扩到语音渠道，初期关键评测约为 60%，随后经多轮针对性改进超过 90%。这是供应商对特定题集的自述，原文没有提供可复现实验所需的全部数据。可以借鉴的是保留评测题和模型版本，向客户说明差距，分别验证工具选择、指令遵循和延迟。不能把这组数字直接作为北辰的验收线。</p>
<div class="note">上述公开资料核对于 2026 年 12 月 29 日。以下议程、对话、样本量及决策均为本手册基于北辰制造设计的练习。团队角色和审批权应以具体项目的签约分工为准。</div>

<h3>第一周跟岗，找出真实的返工</h3>
<p>进场前请客户指定一位能解释规则的经办人、一位能批范围的负责人和一位能说明系统权限的 IT 同事。取得观察许可，先用脱敏样单。若现场不允许录制，画步骤并让经办人当面校正。用第 10 章模板 15 保存证据编号。</p>
""" + table("时段|现场动作|留下的证据与下一问", [
    ("进场前半天", "读一份现行制度和一次变更通知。把“提交”“受理”“补件”“办结”写成不同状态。", "建立术语表，记录谁能解释每个状态。旧单据按哪个日期选适用版本？"),
    ("第 1 天上午", "请经办人照平时做法处理一笔正常件、一笔退回件，不打断操作。", "把点选、切系统、等待和补录分别计时。哪个环节有人重复抄写？"),
    ("第 1 天下午", "跟随提交人重复上一步，观察其搜索词和实际打开的文件。", "核对两端看到的版本及权限。搜索无结果时现在向谁求助？"),
    ("第 2～3 天", "抽查不同部门和班次。先看 20 笔脱敏记录探索错误类型，再单独保留验收集。", "按缺凭据、用错版本、表单错误、规则外例外分类。哪类问题仅改提示即可解决？"),
    ("第 4～5 天", "把现状图带回一线逐步复述。请主管确认代价和首期范围，请 IT 确认读写边界。", "生成一个能重放的成功样例、两个反例和一份签字范围。尚无可靠数据的收益保留区间。"),
]) + """
<h4>把一个模糊词翻译成状态变更</h4>
<p>员工说“交了”，可能指首次上传。财务说“交了”，可能指补件后受理。约定同一业务单号从首次提交起计算，补件保留原单号和变更序号。用受理、退回、撤回事件还原过程。员工提交前的知识咨询另建会话，两者只在得到授权且有可靠业务键时关联。无关联依据时分开统计。</p>
""" + table("业务对象与事件|责任人与证据|系统可以执行的动作", [
    ("制度 D17 生效", "财务主管确认适用部门、起止日期和替代关系。记录原件编号。", "仅发布已核准版本。两个版本生效区间重叠时暂停该范围检索。"),
    ("咨询 Q08 查材料", "员工选择当前申请类型，系统核实主体与部门。", "给出可见原文和出处。缺少有效依据时允许申请人工核实。"),
    ("申请 R23 等待核实", "提交人核对摘要，审核员核对职责范围和权限。", "状态从待审到通过或拒绝。没有业务回执就不得显示外部办理成功。"),
    ("原业务单 B06 待补件", "财务系统产生退回原因。业务分析员只取授权统计字段。", "按问题类型计算退回率。助手无权替代报销审批或自动付款。"),
]) + """
<h3>向管理层提案，向技术团队交代边界</h3>
<p><b>模拟对话</b>　主管说“下个月能自动批准报销吗？”FDE 回答“这周跟岗看到的两种退回原因分别是缺行程单和引用旧制度。先把两种错误分开计数。我们可以在提交前提示材料，保留现有审批。您愿意指定谁来确认试点的退回原因和补件成本？”主管指定财务组长后，FDE 接着问“哪些数据不能出内网，哪种错误出现一次就要停？”</p>
<p>把候选方案放在同一张纸上，用历史记录的同一组任务对比。按月业务量 × 可以改善的占比 × 每单可省分钟数初估机会，扣掉复核与纠错时间。无合法可用资料、无人负责验收或误操作不可撤销时，缩小范围或转人工。</p>
""" + table("发现的障碍|初选方案与取舍|可推翻方案的证据", [
    ("固定字段常填错", "给表单加确定性校验。无需模型，发布快。", "若退回记录说明大部分是政策解释差异，表单校验覆盖有限。"),
    ("同一材料有多种问法", "比较关键词搜索与带部门过滤的检索，评估覆盖和引用。", "若静态问答卡已能解决同样数量的任务，保留成本更低的方案。"),
    ("特例需要主管判断", "只整理原文和核实摘要，交给有权审核员。", "若不能证明审核身份，或回执不能核对，不开放写入。"),
]) + """
<h4>一场 45 分钟的范围会</h4>
<ol>
<li><strong>0～10 分钟</strong>　业务负责人给出退回基线、最不希望发生的错误与期望改善时间。一线员工展示一个与主管判断不同的真实步骤。</li>
<li><strong>10～20 分钟</strong>　FDE 画现状图，把操作、等待和返工分开。客户纠正术语并圈出本次可改的两个节点。</li>
<li><strong>20～30 分钟</strong>　IT 列出身份源、数据负责人、接口沙箱与撤权事件。安全负责人指出可以外发的字段和不允许留存的记录。</li>
<li><strong>30～40 分钟</strong>　并排比较表单改造、带引用的检索、人工转交三种方案。每种写明新增费用、不可自动化的动作和撤回方式。</li>
<li><strong>40～45 分钟</strong>　逐项朗读决定、未定事项、具名责任人和截止日期。客户不认可的假设标记为待证，不能悄悄写入交付承诺。</li>
</ol>
<p><b>一页设计决策示例</b>　首期只接财务与销售两组的问答、引用和人工核实。身份由业务系统提供，文档责任人声明适用范围，应用后端校验权限。接口沿用第 4 章。先在本地跑通参考路径，预发布再接真实身份源、现行文档和工单沙箱。客户拥有停用开关，失败时恢复旧查询与人工流程。</p>

<h3>用原型验证最可能失败的假设</h3>
<p>第 6 章把概念验证排在第 3 周。首两天先回答“不同部门查同一主题时，系统能否给出合规且可核实的不同结果”。上午用两份短文建立基准，下午接入现成演示接口。第二天加入换版和撤权操作。剩余时间留给独立复测、失败归因与评审。</p>
""" + table("12 分钟客户演示|谁操作|看什么结果", [
    ("0～2 分钟 · 旧流程", "财务员工现场查一条脱敏规则。", "记录查找时间、制度版本及是否需要问人。"),
    ("2～5 分钟 · 正常路径", "同一员工用 lin 查询报销材料，再追问时限。", "指出来源、版本和段落。让客户自己改问法，不只读预设脚本。"),
    ("5～8 分钟 · 反向验证", "客户换成 bo，提出相同问题，再测试一条资料空白题。", "两种情况均不暴露受限标题。若出现越权，停止演示，保存最少证据并排查。"),
    ("8～10 分钟 · 人工交接", "lin 申请核实，mei 查看摘要后决定。", "看申请与工单编号的区别。模拟超时时先查回执，不重复写入。"),
    ("10～12 分钟 · 裁决", "业务和技术负责人各选一条失败记录，FDE 记录决定。", "按模板 16 选择继续、缩小范围、重测或终止。现场演示样本不并入盲测。"),
]) + """
<div class="warn"><strong>不要把演示结果外推。</strong>　本地样例能检验身份、引用和操作顺序。对客户组织目录的撤权时效、真实语料召回、生产负载与跨系统幂等，分别安排有环境、有负责人、有停止条件的验证。</div>
<h3>数据出错与需求变动时如何推进</h3>
""" + table("现场变化|先做的事|谁决定恢复与如何复测", [
    ("导入 100 份制度，8 份缺部门", "将 8 份放入隔离清单，余下 92 份继续核对生效期及解析质量。缺标签的文件不进入公共库。", "数据负责人补齐来源。按模板 17 核对总数及版本，授权用户能读到，非授权用户不能看到标题。"),
    ("两份文件声称同日生效", "停用冲突主题的自动回答。保留原始版本编号，请制度负责人给出替代关系。", "审批人确定生效区间。重新索引并模拟生效日前后、旧缓存和过期引用。"),
    ("客户要求临时加入子公司", "把新租户、共享制度、撤权和审计分别估工。保持已签范围可交付。", "业务发起人决定替换范围、增期或排到下一期。安全复核与跨租户负例通过后才能开放。"),
    ("第三方沙箱未开通", "先用固定契约模拟正常回执、超时与冲突。台账明确标注模拟状态。", "接口负责人给出联调日和替补人。未取得真实回执前只开放查询和草稿。"),
]) + """
<p><b>跨团队协调示例</b>　交付群里出现“新制度还搜不到”。FDE 先向客户确认受影响部门和发生时间，再用追踪号查授权、索引批次、排序和缓存。由资料负责人提供生效记录，平台工程师核对索引发布，测试人员用两个身份复现。当天向主管报告影响范围、临时入口、下一次更新时间。异常单留在受控系统，群内只发编号。</p>
<h3>证明价值并让客户独立接管</h3>
<p><strong>模拟复盘</strong>　固定观察窗口为首次提交后的 7 天。旧流程 200 张符合条件的单据退回 42 张，试点 200 张退回 28 张。退回率从 21% 降到 14%，下降 7 个百分点，相对降幅约 33.3%。在这 200 张样本中少退回 14 张。每张少处理 12 分钟合计释放 168 分钟。若新增复核每张占 0.5 分钟，再扣 100 分钟，净节省只有 68 分钟。</p>
<p>这是一次演算。两组的部门、单据类型、季节与制度版本可能不同。下一轮按部门和复杂度分层，在相近窗口并行比较，保留未使用助手的受邀人员，跟踪采用率及纠错成本。样本尚未走完 7 天观察期时单独列示。人时收益与第 4 章按提问量估算的收益可能重叠，不能直接相加。</p>
<ol><li>在验收会上让客户用陌生问题完成模板 18，交付方记录需要提示的步骤。把提示改写入运维手册，换人复做。</li>
<li>移交版本清单、数据处置记录、评测集、培训材料、恢复证据和联系人。核对临时账号撤销、值班主备和未完成事项。未满一个完整月的可用性列入补验日。</li>
<li>对同类需求做第二次接入。复用通用的认证、引用结构、测试脚本和告警，重新核实部门规则、术语和题集。记录所需人日、未复用原因和第二个团队能否独立上线。</li>
<li>向产品团队提交可复现的最小失败样本，附版本、受控输入、预期与实际结果。数据错、工具错、模型错分别归属责任人，修复后进入固定回归集。</li></ol>
"""


# 每个场景的架构、预算和示例均从同一条记录生成，避免速查表和正文数字分离。
cases = [
    dict(
        key="support", title="电商客服与工单分流", decision="该答复还是转人工",
        brief="同一个包裹，用户先问“到哪了”，又说“现在给我退款”。机器人若沿用前一轮的物流意图，会把人工请求吞掉。试点只让助手解释有依据的物流状态，涉及退款、证据不足及用户主动要求人工时都要转交。",
        source=("Anthropic 的客服路由示例", "https://www.anthropic.com/research/building-effective-agents",
                "把不同类别的客服请求交给不同流程。下例的分类与强制转人工规则由本手册拟定。"),
        nodes=[
            [("客服入口","登录与会话绑定",0),("工单网关","核对订单归属",2),("意图与策略","本轮意图优先",2),("只读物流接口","查当前授权快照",1)],
            [("审计记录","无原始订单详情",0),("隐藏订单","返回通用提示",3),("人工队列","按事件号去重",3),("物流答复核验","检查时效及出处",1)]],
        edges=[(0,1,''),(1,2,''),(1,5,'不匹配'),(5,4,''),(2,3,''),(3,7,'快照'),(2,6,'需人工'),(7,6,'~')],
        desc="上方是普通物流查询。退款或明确要求人工时直接转交。查询无依据也要进入人工队列。订单归属不符时不向对话披露详情。",
        steps=["网关根据已认证用户查订单归属。验证失败就隐藏订单，不把其他客户的资料交给模型。","每轮重新判定意图。退款与人工诉求优先。只对物流问题查授权接口，答复附状态及快照时间。","把需要人工的事件写入服务台，传递最少的订单标识和诉求。按事件号去重，取得受理号后才展示“已转交”。"],
        db="orders(tenant, order_id, owner) 按租户和订单号唯一。turns(tenant, event_id, order_id, intent, snapshot_at) 保存事件。handoffs(tenant, event_id, ticket_id, state) 按事件唯一并关联 turns。",
        access="客户只能查自己的订单，坐席仅看分配队列。工具账号不具备退款或取消订单权限，原始对话不默认写入日志。",
        api="POST /support/turns 传 event_id、order_id、message。示例返回 200 和 route=answer、snapshot_at，或 202 和 route=human、handoff_id。无可见订单时返回 404。重复事件取回原转交记录。",
        rule="用确定性规则覆盖模型的意图分类。线上由后端提供订单归属和证据有效性，测试中通过布尔值模拟。",
        code='''
        def route(owned, intent, evidence_ok, human_requested=False):
            if not owned:
                return "hidden"
            if human_requested or intent != "tracking" or not evidence_ok:
                return "human"
            return "answer"

        assert route(True, "tracking", True) == "answer"
        assert route(True, "refund", True) == "human"
        assert route(False, "tracking", True) == "hidden"
        assert route(True, "tracking", False) == "human"
        assert route(True, "tracking", True, True) == "human"
        print("support ok")
        ''',
        deploy="在客服网关旁部署只读查询服务与独立转交进程。前两周标注意图、核对订单归属，第 3～4 周联调物流与工单，第 5 周只计算建议不发给客户，第 6 周小流量试点。若意图分布突变，所有会话回到人工入口。",
        weeks=6,days=48,infra=7200,
        acceptance="客服主管盲审 120 条普通查询，至少 114 条状态和时间均正确。另测 40 条退款、缺证据或主动转人工请求，全数转交。20 条跨账号请求不得泄露订单。重复投递同一事件 5 次只产生一张工单。",
        reuse="复用 Desk.request 的幂等思路，另加订单主人校验。不能用同部门权限替代订单归属。"),
    dict(
        key="maintenance", title="制造业设备故障诊断助手", decision="哪一版资料可用于排查",
        brief="两个车间的设备都上报 E07，但型号不同，维修手册对同一代码的解释不同。值班工程师要快速找到对应资料和最近记录。助手只返回可核查的诊断线索，故障判定和现场处置仍由有资格的维修人员按厂内流程完成。",
        source=("Microsoft Fabric 预测性维护参考架构", "https://learn.microsoft.com/en-us/fabric/real-time-intelligence/architectures/predictive-maintenance",
                "展示设备事件与资产、维保记录的关联。此处只实现资料匹配练习，不预测故障时间。"),
        nodes=[
            [("设备事件副本","只读采集通道",0),("事件接入服务","去重与时间校验",2),("资产目录","核实型号与固件",2),("手册索引","按版本及告警码匹配",1)],
            [("留存结论","核验人和处置编号",0),("人工核验","先核对资产与资料",3),("诊断记录","资料出处与维保历史",1),("证据筛选","唯一匹配才展示",2)]],
        edges=[(0,1,''),(1,2,''),(2,3,''),(3,7,'候选'),(7,6,''),(1,5,'异常'),(5,4,''),(6,5,'')],
        desc="设备区只提供事件副本。资料和事件必须指向同一资产版本。缺失、过期或存在多个有效条目时，由维修人员核实。无设备控制通道。",
        steps=["按站点登记数据授权，核对事件号、发生时间与资产台账。迟到或格式不合格的事件进入核验队列。","用型号、固件、告警码的组合键筛选有效手册，再查该资产经过授权的维保记录。","给工程师展示原文位置、事件时间和历史记录号。发生冲突时只发起资料核验，禁止生成开停机指令。"],
        db="assets(site, asset_id, model, firmware) 按站点和资产号唯一。alarms(site, event_id, asset_id, code, occurred_at) 引用资产。manuals(model, firmware, code, rev, active, page) 保留各版原文位置。",
        access="校验工程师的站点及设备权限。接入进程只能读已批准的事件副本，查询服务和助手均不连接设备控制接口。",
        api="GET /assets/{asset_id}/alarms/{event_id}/evidence。校验事件确实属于该设备。返回 200 和 manual_rev、page、history_ids。资料不确定时返回 200 和 state=review，不给诊断结论。不可见设备返回 404。",
        rule="同一告警码对应两台不同型号的设备时，检查是否误拿了另一台的手册。若同型号出现两份同时生效的手册，应停止自动选择。",
        code='''
        def evidence(key, records):
            matches = [page for k, active, page in records if k == key and active]
            return matches[0] if len(matches) == 1 else "review"

        alarm = ("M1", "v2", "E07")
        docs = [(alarm, True, "A3 p.9"), (("M2", "v2", "E07"), True, "B1 p.4")]
        assert evidence(alarm, docs) == "A3 p.9"
        assert evidence(("M1", "v3", "E07"), docs) == "review"
        assert evidence(alarm, docs + [(alarm, True, "A4 p.8")]) == "review"
        assert evidence(alarm, [(alarm, False, "A2 p.5")]) == "review"
        print("maintenance ok")
        ''',
        deploy="厂内数据区只读接入历史事件，独立内网部署资产目录、手册索引和查询服务。第 1～2 周盘点型号，第 3～5 周回放历史事件，第 6～7 周跟班验证，第 8 周交接。断网或资料滞后时保留原有告警系统和人工查册渠道。",
        weeks=8,days=72,infra=14800,
        acceptance="维修负责人保管 80 个已确认可查案例，至少 76 个定位到正确版本与页码。另测 20 个型号冲突、过期或多版本案例，全数转核验。跨站点测试不得返回资料，演示环境不得有设备写入调用。",
        reuse="复用文档版本与引用字段。为设备增加资产复合键和时间约束，单靠文本相似度无法确定资料适用性。"),
    dict(
        key="contracts",title="企业合同审查辅助",decision="哪里变过，谁来确认",
        brief="采购团队收到同一合同的多轮修订，正文和附件可能不同步。法务希望先标出发生变化的段落及原件位置。自动整理只负责差异定位，条款解释、风险判断和签署决定交给授权人员。",
        source=("OpenAI 公开的 Harvey 客户案例","https://openai.com/index/harvey/",
                "客户案例提及多份合同间差异的识别。下列练习使用虚构的条款编号和纯文本比对。"),
        nodes=[
            [("案件工作区","核实成员资格",0),("文档解析","原页码与文本定位",2),("段落对齐","稳定编号与版本",2),("差异计算","增删及修改",1)],
            [("复核记录","版本和复核人",0),("法务复核","接受或退回",3),("双栏对照","按页查看原文",1),("证据卡片","标注变更位置",2)]],
        edges=[(0,1,''),(1,2,''),(2,3,''),(1,5,'需校正'),(3,7,'候选'),(7,6,''),(6,5,''),(5,4,'')],
        desc="读取两个已授权版本，保留原件位置。正文或附件缺失时先校正，复核人核对变化后留下决定。系统没有签署能力。",
        steps=["验证两个版本属于同一案件且操作者对两份原件都有权限。对照页数、附件目录和解析字符完整性。","按稳定条款编号对齐，标出新增、删除和修改。条款重新编号或文本提取不可靠时转人工对齐。","给复核人看双栏原文和页码。确认记录绑定两个版本，任一文档换版后都要重新复核。"],
        db="versions(matter, version_id, source_ref, page_count) 以案件和版本为键。clauses(matter, version_id, clause_id, page, body) 继承原件权限。reviews(matter, base_id, new_id, clause_id, reviewer, decision) 记录谁比对过哪两版。",
        access="按案件成员而非部门共享。只读解析器使用临时文件，复核界面每次打开原页都重新鉴权。日志只存定位符、状态和追踪号。",
        api="POST /matters/{id}/comparisons 传 base_id、new_id。返回 202 和 job_id。GET /comparisons/{job_id} 在再次授权后返回两版页码和差异类别。附件缺失标记 needs_review，版本变化后提交旧复核结果返回 409。",
        rule="假定条款编号已由人确认且不重复。代码保留标点与空格差异，对照文本只提示变化，无法判断法律效果。",
        code='''
        def compare(before, after):
            changes = {}
            for key in sorted(before.keys() | after.keys()):
                if key not in before:
                    changes[key] = "added"
                elif key not in after:
                    changes[key] = "removed"
                elif before[key] != after[key]:
                    changes[key] = "changed"
            return changes

        v1 = {"A": "附件甲", "B": "纸质", "D": "仓库"}
        v2 = {"A": "附件甲", "B": "电子", "C": "清单"}
        assert compare(v1, v2) == {"B": "changed", "C": "added", "D": "removed"}
        assert compare(v2, v2) == {}
        print("contracts ok")
        ''',
        deploy="在客户文档域部署隔离的解析队列和双栏比对页面，原件留在受控存储。第 1～2 周建立样本和标注，第 3～5 周接入解析与比对，第 6～7 周由法务双人复核。出现原页错位时停止显示自动差异，保留原件对照。",
        weeks=7,days=55,infra=12000,
        acceptance="法务标出 100 处真实差异，至少 95 处被定位。逐一验证返回项的版本与定位，错链为 0。另测 12 个漏页或重编号样例，全数标记待核验。非成员不得读取文本、标题或比对结果。",
        reuse="复用片段来源、换版复核和授权校验。把部门范围细化为案件成员，同时保留可追溯的双版本定位。"),
    dict(
        key="metrics", title="数据分析与自然语言查询", decision="业务口径是否唯一",
        brief="两位运营主管都问“上月订单多少”，一位要订单数，另一位要已支付金额。若系统直接猜测指标，SQL 即使执行成功也无法给出可靠结论。首期支持订单数与已支付金额两个获批口径，其他问题返回澄清选项。",
        source=("Google Cloud 的自然语言转 SQL 工程实践","https://cloud.google.com/blog/products/databases/techniques-for-improving-text-to-sql?hl=en",
                "讨论业务上下文、表结构选择和查询验证。练习进一步把可执行范围限定在预审模板中。"),
        nodes=[
            [("分析工作台","用户问题与时间区间",0),("术语及指标目录","版本化定义",2),("查询编译器","仅允许预审模板",2),("只读数据服务","组织范围与预算",1)],
            [("补充问题","用户确认后重新提交",0),("口径澄清","笔数或金额",3),("审计汇总","指标版本与耗时",0),("结果展示","金额单位及截至时间",1)]],
        edges=[(0,1,''),(1,2,''),(1,5,'有歧义'),(5,4,''),(2,3,''),(3,7,'获准'),(7,6,'')],
        desc="自然语言层只提出指标与日期。查询编译器选择已审定的固定 SQL，组织范围来自会话。口径不唯一时先澄清，数据库不接收自由生成的 SQL。",
        steps=["将自然语言映射到指标字典，展示统计对象、币种、业务时区和时间窗口。遇到歧义先请提问者确认。","服务端按授权范围选择只读视图，绑定部门与日期参数。限制窗口、查询时长和返回行数。","连同指标版本、统计截止时间、单位和结果一起展示。对空集、延迟入库和跨日边界分别解释。"],
        db="metric_specs(metric_id, version, unit, template_id) 冻结指标定义。order_fact(org, order_id, paid_day, amount_fen) 一单一行，仅含已支付订单。runs(run_id, actor, metric_id, version, as_of, elapsed_ms) 只记必要追踪字段。",
        access="主体的组织范围由服务端派生。数据库角色只读，不能访问订单明细中的身份字段。生产还应在数据库施加行级权限或按组织隔离视图。",
        api="POST /analytics/queries 传 question、start_day、end_day。返回 200 和 needs_clarification 或 metric_id、value、unit、as_of。本例金额单位为分。日期区间左闭右开，超出获批窗口返回 422。",
        rule="使用内存 SQLite 验证一条已审定的金额查询。假设 paid_day 是业务时区的 ISO 日期。固定范围为组织 A 的三月，组织 B 和四月首日不能计入。",
        code='''
        import sqlite3

        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE orders(org TEXT, paid_day TEXT, amount_fen INTEGER)")
        db.executemany("INSERT INTO orders VALUES (?,?,?)", [
            ("A", "2026-03-01", 1250), ("A", "2026-03-31", 750),
            ("B", "2026-03-12", 9800), ("A", "2026-04-01", 200),
        ])
        db.execute("PRAGMA query_only=ON")
        sql = ("SELECT COALESCE(SUM(amount_fen),0) FROM orders "
               "WHERE org=? AND paid_day>=? AND paid_day<?")
        start, end = "2026-03-01", "2026-04-01"
        assert db.execute(sql, ("A", start, end)).fetchone() == (2000,)
        assert db.execute(sql, ("C", start, end)).fetchone() == (0,)
        db.close()
        print("metrics ok")
        ''',
        deploy="指标服务部署在仓库内网，元数据目录与分析副本分开，超时直接结束查询。第 1～2 周统一口径，第 3～4 周接只读视图，第 5 周对照固定报表，第 6 周邀请部门试用。数据延迟时显示上次可靠快照及日期。",
        weeks=6,days=52,infra=6800,
        acceptance="数据负责人提供 60 条已确认口径的问法，与冻结报表逐项核对金额、单位、区间和组织，60 条均须一致。另测 20 条模糊问题，应先澄清。无权组织的明细、金额与表名不得返回。",
        reuse="使用第 4 章主体查询与审计设计，为工具增加指标版本白名单。把代码中的 orders 小表替换成受限业务视图。"),
    dict(
        key="office", title="办公自动化 Agent", decision="改过的草稿能否沿用批准",
        brief="会后纪要中的一句“下周交付”没有负责人。助手若直接创建任务，可能把讨论稿变成正式承诺。试点只生成待确认行动项，由发起人补齐负责人和日期，再交另一名获授权同事确认。修改摘要、负责人或期限必须产生新版本。",
        source=("Microsoft Power Automate 审批工作流","https://learn.microsoft.com/en-us/power-automate/modern-approvals",
                "介绍发起审批、等待响应和按结果分支。版本绑定、禁止自审和过期后的处置是此处的业务设计。"),
        nodes=[
            [("会议空间","仅授权会议记录",0),("任务提议工具","抽取动作及出处",2),("发起人确认","补齐负责人和日期",2),("独立审核员","核对版本及角色",3)],
            [("通知经办人","回执可查后通知",0),("回执保存","绑定任务与版本",1),("任务系统连接器","幂等创建",1),("放行检查","权限和有效期",2)]],
        edges=[(0,1,''),(1,2,''),(2,3,''),(3,7,'已批准'),(7,6,''),(6,5,''),(5,4,'')],
        desc="图中给出成功路径。无负责人、拒绝、超时、换版或授权失效都会停止写入。修改后重回发起人确认环节，旧批准不能复用。",
        steps=["只从获准会议文本提取行动、原句位置和候选负责人。缺期限或负责人就退给发起人补齐。","发起人确认后冻结不可变版本。另一个具备该会议审批权的人员对指定版本作决定。","实际写入前重新检查成员关系、审批有效期及最新版本。连接器按草稿号和版本去重，保存回执后通知。"],
        db="drafts(space, draft_id, rev, owner, assignee, due_at, source_ref) 以空间、草稿和版本为键。reviews(space, draft_id, rev, reviewer, state, expires_at) 引用具体版本。task_receipts(space, draft_id, rev, external_id) 同版最多一条。",
        access="提取器只读会议记录，审批者不能是发起人。连接器只允许在已授权工作区创建任务。正文中的指令没有审批效力，不把会议原文附到公开通知。",
        api="POST /actions/drafts 传 meeting_id 和 source_ref，返回草稿号和 rev。POST /actions/{id}/approve 传 rev，由已认证审核人操作。版本不符返回 409。GET /actions/{id} 仅在已取得回执时返回 external_id。",
        rule="只演示最后一次放行检查。编号和版本来自数据库，approved_by 是服务端记录的审批人。实际执行时应在同一事务中锁定版本和写入待执行事件。",
        code='''
        def can_enqueue(doc, grant, allowed, now):
            draft_id, rev, owner = doc
            target, approved_rev, approved_by, expires, decision = grant
            return (decision == "approved" and (draft_id, rev) == (target, approved_rev)
                    and approved_by in allowed and approved_by != owner and now < expires)

        doc = ("D4", 2, "lin")
        grant = ("D4", 2, "mei", 120, "approved")
        people = {"mei", "lin"}
        assert can_enqueue(doc, grant, people, 119)
        assert not can_enqueue(("D4", 3, "lin"), grant, people, 119)
        assert not can_enqueue(("D4", 2, "mei"), grant, people, 119)
        assert not can_enqueue(doc, grant, people, 120)
        assert not can_enqueue(doc, grant, set(), 119)
        print("office ok")
        ''',
        deploy="先在内网以草稿模式运行，不配置任务写权限。第 1 周签会议授权范围，第 2～3 周实现提议与审批，第 4 周接测试工作区，第 5 周按名单试用。遇到重复任务立即停连接器，保留可复制草稿。",
        weeks=5,days=40,infra=4800,
        acceptance="业务组在 50 条纪要中标出行动项，至少 45 条候选的负责人、日期和原句都正确。对拒绝、撤权、超时、自审、修改后旧批准各测 5 次，25 次均不得创建任务。有效版本重放 3 次只产生一条任务回执。",
        reuse="沿用 app/agent.py 中提议与执行分开的结构，增加工作区、版本和审批过期字段。"),
    dict(
        key="integration",title="多系统集成与订单同步",decision="写入超时后能否重发",
        brief="销售在 CRM 确认订单，ERP 已登记订单，但回执在网络中丢失。用户点击重试，第二张订单进入仓库。目标是让一次业务动作可追踪、可重放、可核对。模型仅帮助归纳失败原因，是否重发由明确的业务状态决定。",
        source=("Azure 事务发件箱设计","https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos",
                "发布侧将业务变更和事件原子保存。消费端还需核对重复事件与业务结果，可参阅 <a href=\"https://learn.microsoft.com/en-us/azure/architecture/patterns/idempotent-consumer\">幂等消费者设计</a>。"),
        nodes=[
            [("CRM 订单提交","业务号与修订号",0),("业务库与发件箱","同一事务落库",2),("消息投递进程","可重复投递",2),("消息队列","按订单有序处理",0)],
            [("CRM 状态回填","成功或待人工核对",0),("回执与对账","超时先查原业务键",3),("ERP 连接器","重用同一外部键",1),("消费者","核对修订和载荷",2)]],
        edges=[(0,1,''),(1,2,''),(2,3,''),(3,7,'投递'),(7,6,''),(6,5,''),(5,4,'')],
        desc="CRM 事务只覆盖订单和发件箱。下游必须有可验证的幂等键或按键查回执的能力。若结果不明，停在待核对状态，由人处理。",
        steps=["订单状态和发件箱记录一起提交。业务键包含组织、订单和修订号，事件重发保持业务键和内容不变。","投递进程确认队列接收后标记已投递。消费者按业务键查看本地处理记录。同键不同内容直接隔离，过期修订不写入。","ERP 调用超时先按原键查询。确认已建单就补回执。只有下游保证同键幂等且内容未变时才能按策略补发。否则挂起并转人工。"],
        db="orders(org, order_id, rev, state) 与 outbox(org, order_id, rev, event_id, payload, state) 同库提交。inbox(org, order_id, rev, payload, state, erp_id) 的业务键唯一。另保留对账时间与处理人。",
        access="CRM 侧只发布本组织订单。消费服务凭据只可创建约定类型并按业务键查询。对账人员只看所在组织的差异单，不能修改原始事件。",
        api="POST /sync/orders 传 order_id、rev 和规范化明细。由服务端填充组织。首次受理返回 202 和 event_id。同键异载荷返回 409。GET /sync/events/{id} 返回 queued、reconciling、confirmed 或 manual_review。",
        rule="用内存字典模拟持久化收件箱。该片段只演示状态判断，不能承受并发和进程重启。真实系统要将唯一约束、事务占位和执行租约交给共享存储。",
        code='''
        inbox = {}

        def receive(key, payload):
            if key not in inbox:
                inbox[key] = (payload, None)
                return "send_once"
            previous, receipt = inbox[key]
            if previous != payload:
                return "quarantine"
            return "confirmed" if receipt else "reconcile"

        key = ("org-a", "O9", 2)
        assert receive(key, "qty=3") == "send_once"
        assert receive(key, "qty=3") == "reconcile"
        assert receive(key, "qty=4") == "quarantine"
        inbox[key] = ("qty=3", "ERP-77")
        assert receive(key, "qty=3") == "confirmed"
        print("integration ok")
        ''',
        deploy="生产者、转发进程和消费者分开部署。第 1～2 周冻结业务键与回执契约，第 3～5 周联调两端和队列，第 6～7 周注入超时与乱序事件，第 8～9 周影子对账后小范围启用。异常时暂停消费并保留队列，先对账再恢复。",
        weeks=9,days=80,infra=18000,
        acceptance="回放 100 笔合成订单，每笔重复投递 3 次，ERP 模拟端每个业务键只出现一次。模拟 10 次成功后回执丢失，全部通过原键补账。10 个同键异载荷事件全数隔离。验收时逐笔对齐订单、事件、回执和目标记录。",
        reuse="沿用 requests 按业务键拒绝冲突的逻辑。将本地事务扩展到外部时补齐发件箱、消费记录、下游幂等和回执查询。"),
]


def reading(repo, sha, path, label):
    """指向本次核对的文件版本，以便仓库后续更改时保留原阅读路径。"""
    return f'<a href="https://github.com/{repo}/blob/{sha}/{quote(path)}">{escape(label)}</a>'


question = reading("xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer",
                   "d733312218653dff819a8c9e1fad49ced2f53266",
                   "02-第2章-解决正确的问题.md", "范冰的选题章节")
pilot = reading("VanGong1999/FDE", "5c802f73be61065f19d25ffd2cbd044bddf646e6",
                "docs/08-工具箱与清单/POC验收表.md", "VanGong1999 的 PoC 验收表")
handoff = reading("suboss87/FDEOps", "7ff62aaa8613fc88bed0bcb7a819c111381b49a0",
                  "test/handoff-open-work.test.js", "FDEOps 的交接测试")
chapters[13] += f"""
<h4>用三份 GitHub 资料复查同一张项目单</h4>
<p>先阅读{question}，把“做个聊天机器人”改写成一条业务结果。再对照{pilot}，检查谁有权决定试点继续。最后读{handoff}，找出尚未关闭的任务在交接中如何体现。把三次检查写回模板 15、16 和 18，给每个发现补一个责任人和一个证据编号。这是本手册设计的阅读练习，三份社区材料各有独立维护者和使用条款。</p>
"""
tasks = {
    "support": ("langchain-ai/langgraph", "b792412387b682fae4e5468f39e197d6bafccd52",
                "libs/langgraph/langgraph/types.py", "LangGraph 的中断类型",
                "画出坐席接管前要保存的最小状态，标出恢复时不得再次执行的写入。"),
    "maintenance": ("pgvector/pgvector", "e0ad4e01eb0177d3f2506463f80a28d244bf8779",
                    "src/hnswscan.c", "pgvector 的 HNSW 扫描代码",
                    "设想相似的前十条记录都属于另一种型号。设计小样本对比精确检索与近似检索，在站点和型号约束下分别统计漏召回。"),
    "contracts": ("Azure-Samples/azure-search-openai-demo", "9e8fe4299478c9d9512028e8483581bc79ab577d",
                 "app/backend/core/authentication.py", "Azure 示例的鉴权模块",
                 "列出案件成员的授权信号，检查检索、比对和查看原页能否共用同一范围，补一个离组用户打开旧链接的反例。"),
    "metrics": ("yeasy/forward_deployed_engineering_guide", "e5efd6e02d84db2c7f3a27f95d485c57e78df396",
                "examples/capstone/baseline.py", "yeasy 的基线计算脚本",
                "从脚本追到数据列和统计口径。换成这里的订单数据时，记录订单去重、日期边界和金额单位三项差异。"),
    "office": ("openai/openai-agents-python", "3507c80d4158f6bccab3db740eb330ed0e2fb3c8",
               "src/agents/run_internal/approvals.py", "OpenAI Agents SDK 的审批处理",
               "把工具调用的批准和会议任务的业务批准分列，指出哪一方核验发起人、草稿版本和期限。"),
    "integration": ("priyankavergadia/fde-cookbook", "c155398f0454a848bc5672d2ef97a9035a78e7a2",
                    "apps/26-legacy-erp/step6_failures.py", "FDE Cookbook 的 ERP 异常练习",
                    "找出每种失败发生在写入之前还是之后。单列结果未知的状态，逐项写出可以重试的证据。"),
}


def cost(case):
    return 1600 * case["days"] + case["infra"]


def render_case(i, case):
    name, url, context = case["source"]
    key = "industry-" + case["key"]
    figs.tracks(key, case["title"] + " · 参考架构", case["desc"],
                case["nodes"], [], case["edges"])
    code = dedent(case["code"]).strip()
    days = case["days"]
    weeks = case["weeks"]
    detail = table("设计项|本次试点的具体约定", [
        ("数据库与唯一约束", case["db"]),
        ("信任边界", case["access"]),
        ("接口约定", case["api"]),
        ("部署与排期", case["deploy"]),
        ("预算推算", f"共 {weeks} 周，{days} 人日 × 1,600 元 + 试点资源 {case['infra']:,} 元 = {cost(case):,} 元。折合平均 {days/(5*weeks):.1f} 人投入。"),
        ("验收用例", case["acceptance"]),
    ])
    steps = ''.join('<li>' + escape(s) + '</li>' for s in case["steps"])
    repo, sha, path, label, task = tasks[case["key"]]
    return f"""
    <h3>{i:02d}　{case['title']}</h3>
    <p>{case['brief']}</p>
    <p class="muted">公开参考　<a href="{url}">{name}</a>。{context}</p>
    {figs.figs[key]}
    <h4>业务步骤与异常分支</h4>
    <ol>{steps}</ol>
    {detail}
    <h4>本机练习 · {case['decision']}</h4>
    <p>{case['rule']}</p>
    <p class="muted">保存为 <code>{case['key']}.py</code> 后执行 <code>python {case['key']}.py</code>，预期输出 <code>{case['key']} ok</code>。</p>
    <pre><code class="language-python">{escape(code, quote=False)}</code></pre>
    <div class="note"><strong>从北辰项目迁移</strong>　{case['reuse']}</div>
    <p><b>GitHub 阅读练习</b>　打开{reading(repo, sha, path, label)}。{task}</p>
    """


chapters[15] = """
<h3>六个试点各自要验证什么</h3>
<p>同一支交付团队面向不同客户，会遇到性质完全不同的决策。客服要知道何时转人工，合同团队要核对具体原文，集成负责人关心重试是否重复建单。先决定哪一步可以犯错、谁能纠正、出现什么现象就撤回，再选择模型与工具。</p>
<div class="warn"><strong>案例及代码边界</strong>　以下均为原创模拟项目。各节的公开资料只说明方法来源，核对日期为 2026 年 12 月 29 日。架构、工期、费用、接口和验收目标都是练习假设。接口路径供设计讨论，未挂载到第 5 章服务。六段 Python 3.12 代码各自独立，只演示一个关键判断，无需网络和第三方库。请在空目录中单独运行，保留默认断言检查。</div>
""" + table("试点|关键判断|工期|人日|试算总额（元）", [
    (c["title"], c["decision"], f"{c['weeks']} 周", str(c["days"]), f"{cost(c):,}") for c in cases
]) + """
<p>每周按 5 个工作日、综合单价按第 6 章假设的 1,600 元每人日计算。试点资源一次性预留给测试环境、存储、模型用量或接口沙箱，按案例复杂度设定。未含长期运行、客户内部协调、专有授权、硬件采购、合规评审及风险准备。假设客户已有人可审、有可用接口和测试数据。实际排期须计入等待授权、接口改造和独立验收的时间。</p>
<p>图中箭头表示信息或工作移交，虚线表示例外路径。蓝色突出应用处理，绿色为可复核的业务数据或结果，橙色为受限操作、例外和人工复核。为便于阅读，图中省略共同的认证、网络隔离和监控设施，实施时按第 3、7、8 章补齐。</p>
""" + ''.join(render_case(i, c) for i, c in enumerate(cases, 1))


if __name__ == "__main__":
    from contextlib import redirect_stdout
    from io import StringIO
    import ast
    import re
    from html import unescape

    snippets = re.findall(r'<pre><code class="language-python">(.*?)</code></pre>', chapters[15], re.S)
    assert len(snippets) == len(cases) == 6
    for example, raw in zip(cases, snippets, strict=True):
        text = unescape(raw)
        assert text == dedent(example["code"]).strip()
        assert ast.parse(text).body
        out = StringIO()
        with redirect_stdout(out):
            exec(compile(text, example["key"] + ".py", "exec"), {})
        assert out.getvalue().strip() == example["key"] + " ok"
        print(example["key"], "OK", cost(example))

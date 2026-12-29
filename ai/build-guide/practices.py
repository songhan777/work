"""第十四章的工程取舍、架构与离线练习。运行本文件可逐项复验。"""

from html import escape
from textwrap import dedent


practices_css = """
.p14-practice{margin:1.8rem 0 2.4rem;border-top:1px solid var(--line);padding-top:.2rem}
.p14-practice h4{font-size:1.13em;line-height:1.6;margin:1.15rem 0 .6rem}
.p14-practice h4 span{color:var(--teal);font:600 .85em Consolas,monospace;margin-right:.7em}
.p14-flows{background:var(--pale);border:1px solid var(--line);padding:15px 17px;margin:15px 0 18px;border-radius:12px}
.p14-path{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:0;margin:0;gap:27px;list-style:none}
.p14-path li{display:grid;place-items:center;position:relative;background:var(--paper);color:var(--ink);font-size:14px;font-weight:600;line-height:1.55;margin:0;border:1px solid var(--line);border-radius:8px;text-align:center;padding:.65rem .4rem}
.p14-path li+li:before{content:"→";font-size:18px;position:absolute;left:-28px;width:27px;text-align:center;color:var(--sub)}
.p14-path li:last-child{background:var(--a1);color:var(--teal);border-color:var(--a2)}
.p14-fail{font-size:14px;line-height:1.65;margin-top:11px;color:var(--sub)}
.p14-fail strong{color:var(--orange);margin-right:8px}
.p14-practice dl{display:grid;grid-template-columns:5.1em 1fr;gap:10px 14px;font-size:.94em}
.p14-practice dt{font-weight:600;color:var(--teal)}
.p14-practice dd{margin:0}
.p14-ref{font-size:14px;color:var(--sub);line-height:1.75;margin:.8rem 0 .4rem}
@media(max-width:670px){
.p14-path{grid-template-columns:1fr;gap:23px}
.p14-path li{padding:.35rem}
.p14-path li+li:before{content:"↓";top:-25px;left:calc(50% - 14px);line-height:23px}
.p14-practice dl{display:block}.p14-practice dd{margin-bottom:.65em}
}
@media print{
.p14-flows,.p14-practice dl{break-inside:avoid}
.p14-path li,.p14-fail,.p14-ref{font-size:9pt}
.p14-practice h4{break-after:avoid}
.p14-practice{margin:1em 0}
}
"""

parts = ["""
<p>上线评审会上，销售人员问不出财务专用的条款，财务人员却漏掉了一项例外。前者符合权限设计，后者需要修复。先确定问题发生在授权、召回、排序、生成还是执行，再选择改动最小、可以独立验证的方案。</p>
<div class="note"><strong>练习方式</strong>　每个专题配一张四步流程图。橙色文字说明异常分支。展开代码，单独保存为 <code>lesson.py</code>，用 Python 3.12 执行 <code>python lesson.py</code>，不要关闭断言。示例仅用标准库和合成数据，固定分数、时延与费用用于手算。入口、界面和可选适配器的真实接线见第 5 章。</div>
<p>北辰项目已有受限检索、审批、追踪号和 MCP 工具。本章把这些能力拆成可单测的决策规则。交叉编码器、多智能体调度、外部消息服务、生产网关和集群容量属于扩展设计，练习不会下载权重、发起推理请求或变更基础设施。</p>
"""]
examples = []
practice_sources = []


def heading(title):
    parts.append(f"<h3>{escape(title)}</h3>")


def lesson(title, premise, chain, alternate, selection, validation, refs, task, code, expected):
    """统一生成导航锚点、策略说明、验收动作和独立练习。"""
    number = len(examples) + 1
    source = dedent(code).strip()
    examples.append((number, source, expected))
    nodes = chain.split("|")
    assert len(nodes) == 4
    steps = "".join(f"<li>{escape(node)}</li>" for node in nodes)
    practice_sources.extend((title, name, url) for name, url in refs)
    links = "　·　".join(f'<a href="{escape(url, quote=True)}">{escape(name)}</a>' for name, url in refs)
    parts.append(f'''
<article class="p14-practice">
<h4 id="p14-{number:02d}"><span>{number:02d}</span>{escape(title)}</h4>
<p>{escape(premise)}</p>
<div class="p14-flows">
<ol class="p14-path" aria-label="{escape(title)}的处理顺序">{steps}</ol>
<div class="p14-fail"><strong>异常分支</strong>{escape(alternate)}</div>
</div>
<dl><dt>选型取舍</dt><dd>{escape(selection)}</dd>
<dt>验收动作</dt><dd>{escape(validation)}</dd></dl>
<details class="p14-example"><summary>实验 {number:02d}　{escape(task)}</summary>
<p>预期输出　<code>{escape(expected)}</code></p>
<pre><code class="language-python">{escape(source)}</code></pre></details>
<p class="p14-ref">技术依据　{links}</p>
</article>''')


heading("先解决证据问题，再调生成模型")

lesson("上下文工程 · Context Engineering",
       "财务员工追问“那返程后何时提交？”时，上一轮引用和有效条款比整段聊天更重要。先给系统规则、当前问题、工具定义与输出预留空间，再按证据相关性装入完整条款。截断一条带有例外的规则可能改变含义。",
       "核准当前身份|预留固定开销|按条款装入证据|校验后生成",
       "关键条款装不下时停止生成。可单独展示授权原文，或请用户缩小问题范围。",
       "短问答先用固定模板和少量引文。长对话再引入摘要与按需加载。摘要能减少输入量，但可能漏掉否定条件，制度依据仍需取自现行原文。",
       "用目标模型的分词器测完整请求，计入工具和包装成本。将关键条款移到候选末尾，确认系统保留它或明确拒答。下例直接给出模拟 token 数。",
       [("Anthropic · 上下文工程", "https://www.anthropic.com/research/effective-context-engineering-for-ai-agents")],
       "给必要证据预留空间", r'''
def pack(limit):
    room = limit - 300 - 400  # 固定请求、最大输出
    must = [("期限条款", 130), ("适用例外", 70)]
    room -= sum(size for _, size in must)
    if room < 0:
        return []
    result = [name for name, _ in must]
    for name, size in [("旧对话摘要", 130), ("表头", 40)]:
        if size <= room:
            result.append(name)
            room -= size
    return result

assert pack(899) == []
assert pack(1000) == ["期限条款", "适用例外", "表头"]
print("、".join(pack(1000)))
''', "期限条款、适用例外、表头")

lesson("高级检索增强 · Advanced RAG",
       "制度的主句、附表和例外分散时，单独召回一句会丢掉适用范围。为短片段登记父条款、邻接关系和版本，命中子片段后补回同一条款的必要上下文。父条款可能包含更严格的字段，扩展时要重新授权。",
       "子段检索|定位父条款|逐段复核可见性|合并完整依据",
       "必要的例外段不可见或缺失时，整条结论转人工。回复不能透露受限附表的名称。",
       "层级分段适合有稳定标题、条款号的长文档，代价是索引和父子映射要同步发布。独立问答条目直接按条检索即可。",
       "对同一制度同时保留 v1、v2 和部门受限段。用跨段问题对照普通切分与父子检索，记录完整条款命中率及额外输入量，禁止跨版本拼接。",
       [("AWS · 父子分段与检索", "https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html")],
       "阻止新旧条款和越权段混用", r'''
# 标识由服务端生成，含租户、部门、文档、现行版本、父条款。
scope = ("beichen", "finance", "travel", 2, "A")
required = [scope + (i,) for i in (1, 2)]
rows = {required[0]: "主条款", required[1]: "例外",
        ("beichen", "finance", "travel", 1, "A", 2): "作废"}

def expand(visible):
    if any(k not in rows or k not in visible for k in required):
        return []
    return [rows[k] for k in required]

assert expand({required[0]}) == []
assert expand(set(rows)) == ["主条款", "例外"]
print(" + ".join(expand(set(rows))))
''', "主条款 + 例外")

lesson("混合检索 · Hybrid Search",
       "制度编号适合精确词匹配，“出差垫付款怎么报”更依赖语义。两路先在同一授权范围内取回片段，再按各自名次融合。倒数排名融合（RRF）将每路第 r 名的贡献记为 1/(k+r)，缺席计零，避免直接相加尺度不同的分数。",
       "限定有效片段|词法与向量并查|按片段 ID 融合|取候选集",
       "向量服务超时时仅使用同权限的词法结果，标记降级。候选不足时不自动放宽部门范围。",
       "已有数据库可先选全文检索和向量扩展，专用搜索引擎能简化多路召回与调参，但需要额外运维。纯编号查找先用唯一键。",
       "将精确编号、同义问法和无依据问题分组，分别比较单路及融合 Recall@5、拒答率与耗时。示例在各路内去重，采用第 3 章的试验参数 k=60。",
       [("Elastic · Reciprocal rank fusion", "https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion")],
       "避免同一路重复命中被重复加分", r'''
from collections import defaultdict

def rrf(*rankings):
    score = defaultdict(float)
    for rows in rankings:
        for rank, doc in enumerate(dict.fromkeys(rows), 1):
            score[doc] += 1 / (60 + rank)
    return sorted(score, key=lambda doc: (-score[doc], doc))

ranked = rrf(["A", "A", "B"], ["B", "C"])
assert ranked == ["B", "A", "C"]
assert rrf([], []) == []
print(" > ".join(ranked))
''', "B > A > C")

lesson("证据重排 · Reranking",
       "两条制度都提到“十日”，一条是报销时限，另一条是发票补录时限。初筛后让交叉编码器同时读问题和每个候选，判断词语间的关系。重排只能改善候选顺序，无法补回未召回的资料。",
       "融合候选|问题与片段配对|逐对评分|截取支持证据",
       "重排响应缺项、出现非有限分数或超时，转回经过验证的原始排序。高风险问题无法确认有效依据时拒答。",
       "可选本地 CrossEncoder 或获准的重排接口。前者需要算力，后者增加网络延迟和数据外发评审。短列表若首位命中已稳定，优先保留现有排序。",
       "固定候选集合，测首个正确条款排名、首位命中率和新增 p95 耗时。示例使用固定模型输出，必须通过稳定 ID 还原对应关系，不能将返回顺序当作输入顺序。",
       [("Sentence Transformers · 两阶段重排", "https://sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html")],
       "校验重排器的输出契约", r'''
from math import isfinite

docs = ["补录", "报销", "归档"]
def reorder(pairs):
    scores = dict(pairs)
    if (set(scores) != set(docs) or len(scores) != len(pairs)
            or not all(isfinite(x) for x in scores.values())):
        return docs.copy()
    return sorted(docs, key=scores.get, reverse=True)

pairs = [("归档", .11), ("报销", .93), ("补录", .39)]
assert reorder(pairs)[0] == "报销"
assert reorder(pairs + [("未授权段", .99)]) == docs
assert reorder(pairs[:-1]) == docs
print(reorder(pairs)[0])
''', "报销")

lesson("可反复取证的问答 · Agentic RAG",
       "“回来多久要交？”缺少业务对象。若前一轮已授权引用差旅制度，可限定在同一文档内，把追问改写成一次更明确的查询。策略根据证据是否足够决定继续检索、答复或澄清。",
       "问题与会话范围|调用只读检索|评定证据是否充分|引用原文作答",
       "证据不足时只允许一次带上下文改写，仍不足、查询重复或时间耗尽就停止。无有效上一轮时直接澄清。",
       "先用一次普通 RAG 建基线。可证明改写提升追问命中率时再引入循环。固定规则成本可控，模型改写覆盖面大但可能加入原文没有的约束。",
       "用无历史、跨部门、问法重复的样本检查停止条件。记录每题检索轮数、额外费用和误答变化。下例用固定字典替代检索服务与充分性判定。",
       [("LangGraph · 检索、判定与改写", "https://docs.langchain.com/oss/python/langgraph/agentic-rag")],
       "给改写循环设置终止条件", r'''
def ask(question, allowed_topic):
    evidence = {"差旅 返程 提交": "十个工作日内"}
    seen = set()
    for _ in range(2):
        if question in seen:
            break
        seen.add(question)
        if question in evidence and allowed_topic == "差旅":
            return evidence[question], len(seen)
        if not allowed_topic:
            break
        question = allowed_topic + " 返程 提交"
    return "请说明业务类型", len(seen)

assert ask("回来多久要交？", None) == ("请说明业务类型", 1)
assert ask("回来多久要交？", "差旅") == ("十个工作日内", 2)
print(ask("回来多久要交？", "差旅")[0])
''', "十个工作日内")

heading("把模型建议与业务执行分开")

lesson("有明确终点的 Agent 工作流 · Agent Workflow",
       "员工找不到凭证时可以先查制度，再提出工单草稿。模型可以建议下一步，哪些状态允许迁移由服务端决定。区分草稿、已提交申请、已批准、下游已回执，页面才能准确说明事情办到哪一步。",
       "生成草稿|用户确认申请|独立审核|收到工单回执",
       "拒绝后终止原申请。远端写入超时则进入待对账，未查明结果前不自动创建第二张工单。",
       "北辰的本地事务足以演示审批。跨系统时可用显式状态表，分支及恢复点较多再评估图编排器。自由规划增加不可预测路径，不适合替代审批规则。",
       "将事件顺序打乱，检查跳过审批、反向决定和迟到回执。示例仅演示校验身份后的状态迁移，事件来源在可信服务层核验。",
       [("Anthropic · 工作流与智能体的选型", "https://www.anthropic.com/research/building-effective-agents")],
       "拦截不合法的状态转换", r'''
edges = {("draft", "confirm"): "pending",
         ("pending", "approve"): "approved",
         ("pending", "reject"): "rejected",
         ("approved", "timeout"): "reconcile",
         ("approved", "receipt"): "done",
         ("reconcile", "receipt"): "done"}
state = "draft"
for event in ["confirm", "approve", "timeout", "receipt"]:
    state = edges[state, event]

assert ("draft", "approve") not in edges
assert ("rejected", "receipt") not in edges
assert state == "done"
print(state)
''', "done")

lesson("多智能体协作 · Multi-Agent",
       "核查跨制度差异时，财务制度和采购细则可以独立查证。协调者为每个只读任务分配资料范围和预算，只接收结构化结论、适用条件及证据编号。收集完毕后先判定条件是否一致，再处理冲突。",
       "拆成独立子题|两路只读调查|核对适用条件|汇总可追溯结论",
       "任一路缺失时标注不完整。对同一事项给出不同期限时并列来源，交规则负责人处理，禁止按多数票决定制度。",
       "同一文件的连续推理通常适合单个智能体。只有可以分别求证的多来源问题才值得承担并发成本、权限隔离和结果合并的复杂度。普通并行查询也可先用任务池。",
       "和单路方案比较完成率、总 token 和端到端时延。要求所有分支的累计配额有上限。下例模拟两个已授权、适用条件相同的只读结果，专门测冲突合并。",
       [("Anthropic · 多智能体研究系统", "https://www.anthropic.com/research/multi-agent-research-system")],
       "遇到矛盾证据时阻止自动合并", r'''
def join(reports):
    if set(reports) != {"制度", "补充通知"}:
        return "资料不全"
    if any(not ref for _, ref in reports.values()):
        return "缺少出处"
    days = {value for value, _ in reports.values()}
    return days.pop() if len(days) == 1 else "转制度负责人复核"

rows = {"制度": (10, "A-v1"), "补充通知": (7, "B-v3")}
assert join({}) == "资料不全"
assert join(rows) == "转制度负责人复核"
print(join(rows))
''', "转制度负责人复核")


lesson("受控工具接入 · MCP",
       "同一项工单状态查询若被多个助手使用，MCP 可以让客户端发现工具、读取参数约束并调用服务。工具描述和返回内容都来自外部组件。受信任的宿主限定可用工具，服务端再根据真实主体判断该申请是否可读。",
       "宿主核对工具清单|校验参数对象|按身份查询|验证结构化结果",
       "工具列表意外变化时暂停接入。调用返回错误或资料不可见时，不用模型填补工单状态，记录受控的故障类别。",
       "一个稳定接口供单个应用调用时可直连 REST。MCP 有利于复用工具，但要维护客户端和服务端契约。北辰随包版本使用本机 stdio 只读工具，远端接入需另做身份和网络评审。",
       "先测下面的参数检查，再执行第 5 章的 python -B -m app.mcp_demo。服务端不得接受模型指派的用户或部门。测试不可见申请和不存在的申请是否返回一致的可公开信息。",
       [("MCP 规范 · 工具调用", "https://modelcontextprotocol.io/specification/2026-07-28/server/tools")],
       "约束工具名和参数，不让模型代传身份", r'''
def allowed(name, data):
    if name != "ticket_status" or not isinstance(data, dict):
        return False
    if set(data) != {"request_id"}:
        return False
    rid = data["request_id"]
    # 在 Python 中 bool 也是 int 的子类，编号不能接受布尔值。
    return type(rid) is int and 0 < rid < 2**63

assert allowed("ticket_status", {"request_id": 1})
assert not allowed("ticket_status", {"request_id": True})
assert not allowed("ticket_status", {"request_id": 1, "actor": "mei"})
assert not allowed("approve", {"request_id": 1})
print("仅开放工单状态查询")
''', "仅开放工单状态查询")

lesson("人机协同审批 · Human-in-the-Loop",
       "用户确认解决“这是否是我要做的事”，审批解决“组织是否允许这次写入”。暂停时持久化申请版本及目标队列。恢复时重新检查审核资格、申请内容、用户归属和有效期，防止审批期间资料变更。",
       "申请人核对草稿|保存待审快照|独立审核员复核|有条件地提交",
       "已过期、内容被改动或审核员转岗时，旧决定失效。重新进入审核，保留失效原因和原申请号。",
       "固定的双人复核适合关系表与条件更新。涉及多轮人工补录时，可用持久化图的中断和恢复机制。恢复可能重跑节点，外部写入要放在审查之后并保证幂等。",
       "用同一申请依次尝试自审、跨部门审批、变更摘要后批准和超时批准。实际提交将判断与状态更新放入同一事务。下例额外演示过期和队列绑定。",
       [("LangGraph · 中断与恢复", "https://docs.langchain.com/oss/python/langgraph/interrupts")],
       "确保审核员看到的版本与提交版本一致", r'''
# 已确认的不可变记录，包含申请人、部门、版本、队列与内容。
snapshot = ("lin", "finance", 3, "财务咨询", "核对行程单")
def approve(editor, current, now):
    uid, dept, role = editor
    return (role == "reviewer" and uid != snapshot[0]
            and dept == snapshot[1] and now < 100
            and current == snapshot)

mei = ("mei", "finance", "reviewer")
assert approve(mei, snapshot, 99)
assert not approve(("lin", "finance", "reviewer"), snapshot, 99)
assert not approve(mei, snapshot[:-1] + ("摘要改变",), 99)
assert not approve(mei, snapshot, 100)
print("版本和有效期检查通过")
''', "版本和有效期检查通过")

lesson("代理记忆 · Agent Memory",
       "会话内的“它”可以由上次命中的条款解释。跨会话保存“希望简短回答”则是另一种用途。前者存可撤销的引用，后者征得同意后写入独立偏好表。记忆里写着“我是审核员”不产生任何权限。",
       "按身份读取会话|核对权限修订号|重查现行证据|恢复最少上下文",
       "权限撤销、会话到期或原文换版时丢弃历史引用，重新提问。删除请求需覆盖摘要、检索索引和缓存。",
       "北辰的基础会话已记录片段引用。若用户不需跨会话偏好，避免长期保存原文。确有需求时，用有限字段、明确用途和过期策略降低维护负担。",
       "让同一员工调岗后再调回，验证旧会话是否仍被隔离。对高敏场景可增加单调递增的成员资格版本。测试由权威成员信息驱动，界面不能指定版本。",
       [("LangChain · 记忆作用域", "https://docs.langchain.com/oss/python/concepts/memory")],
       "检查会话归属、权限版本和过期时点", r'''
store = {("beichen", "lin", "finance", 5, "chat-1"): (120, "A-v2")}
def recall(subject, chat, now, allowed_refs):
    expiry, ref = store.get((*subject, chat), (0, None))
    return ref if now < expiry and ref in allowed_refs else None

user = ("beichen", "lin", "finance", 5)
assert recall(user, "chat-1", 119, {"A-v2"}) == "A-v2"
assert recall(user, "chat-1", 120, {"A-v2"}) is None
assert recall(user, "chat-1", 80, {"A-v3"}) is None
assert recall(user[:-1] + (6,), "chat-1", 80, {"A-v2"}) is None
print("旧引用已被隔离")
''', "旧引用已被隔离")

heading("跨服务交付与可控降级")

lesson("异步任务与持久化工作流",
       "审批写库后若直接向外发消息，进程恰好退出就可能漏单。事务发件箱让本地工单和待投递事件一起提交。工作进程在短事务中领取，释放锁后投递，接收端按事件号去重并返回回执。",
       "批准并登记事件|领取有限期租约|接收端按键去重|核对回执并完成",
       "下游可能已成功而响应丢失。支持幂等回查时才可补发同一事件。重试耗尽则暂停自动投递，保留待对账状态。",
       "事务表便于低频工单排错。高吞吐场景可把投递层接到队列，仍需处理重放和顺序。审批横跨数天且存在多个补偿步骤时，再考虑持久化工作流引擎。",
       "练习验证本地原子性，随后用随包 app/workflow.py 演练回执丢失和重启。观察接收端仅留一条记录，分别统计待发送数、最老未完成事件年龄及待人工核对数。",
       [("AWS · Transactional outbox", "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html")],
       "模拟事件写入前崩溃，确认本地事务回滚", r'''
import sqlite3
from contextlib import closing

with closing(sqlite3.connect(":memory:")) as db:
    db.executescript("""
    CREATE TABLE ticket(id INTEGER PRIMARY KEY);
    CREATE TABLE outbox(event TEXT PRIMARY KEY, ticket_id INTEGER);
    """)
    try:
        with db:
            db.execute("INSERT INTO ticket VALUES(1)")
            raise RuntimeError("模拟中断")
    except RuntimeError:
        pass
    assert db.execute("SELECT COUNT(*) FROM ticket").fetchone() == (0,)
    with db:
        db.execute("INSERT INTO ticket VALUES(1)")
        db.execute("INSERT INTO outbox VALUES('E1',1)")
    assert db.execute("SELECT * FROM outbox").fetchall() == [("E1", 1)]
print("工单与事件同时提交")
''', "工单与事件同时提交")

lesson("模型网关与多模型路由",
       "报销材料问答允许走哪些推理服务，取决于证据的敏感级别和使用许可。先从路由表筛掉不合规、未通过业务评测、无法完成任务的端点，再按健康状态和延迟选路。每次重试共用总截止时间。",
       "标定数据类别|筛可用模型集合|比较健康与时延|调用选定端点",
       "内网服务离线时，受限资料不得改投公共服务。可展示已授权原文，或者暂停回答并提供人工入口。",
       "单模型场景可用单一适配器与超时控制。多团队共享配额时可评估 LiteLLM 等网关，统一路由和计量，但还要保护网关凭证并规避单点故障。",
       "分别模拟主模型限流、仅外部模型健康、数据类别未知。检查真实调用目标、失败次数和剩余预算。示例用固定的候选表，生产中健康与资质均需定期刷新。",
       [("LiteLLM · 路由与回退", "https://docs.litellm.ai/docs/routing")],
       "在比较延迟之前过滤不合规的端点", r'''
# 名称、允许的数据类别、实测首字延迟样例（毫秒）
routes = [("内部", {"受限", "公开"}, 900), ("托管", {"公开"}, 430)]
def select(kind, healthy, qualified):
    eligible = [(latency, name) for name, scopes, latency in routes
                if kind in scopes and name in healthy and name in qualified]
    return min(eligible)[1] if eligible else "停止生成"

all_names = {"内部", "托管"}
assert select("公开", all_names, all_names) == "托管"
assert select("受限", all_names, all_names) == "内部"
assert select("未知", all_names, all_names) == "停止生成"
print(select("受限", {"托管"}, all_names))
''', "停止生成")

heading("把效果变化和运行故障分开观察")

lesson("大模型评测 · LLM Evaluation",
       "新增混合检索后，整体正确率可能上升，某部门的回答却退步。让基线版和候选版处理同一批冻结问题，逐题比较改对、改错与保持不变。对越权或未经审批的写入单列硬性阻断条件。",
       "冻结题目和身份|并行运行两个版本|分组比较差异|复核后决定放量",
       "存在泄露、缺失结果或同题版本不一致时停止晋级。业务分歧交制度负责人复核，修正标注后重新跑两个版本。",
       "先让代码判断来源 ID、权限和工单状态。用业务人员评语或经人工校准的模型辅助判断解释质量。自动评分降低成本，但无法自行裁决制度歧义。",
       "在第 8 章验收集上按部门、问题难度和题型报告样本量。题量小时保留逐题记录，不能仅凭均分决定放量。下例展示候选版即使净多答对一题也可能被拦截。",
       [("OpenAI · 持续评估", "https://developers.openai.com/api/docs/guides/evaluation-best-practices")],
       "查找平均分掩盖的回退题", r'''
# 布尔值代表是否通过该题的业务判据。
baseline = {"F1": True, "F2": False, "F3": False, "S1": True}
candidate = {"F1": True, "F2": True, "F3": True, "S1": False}
if baseline.keys() != candidate.keys():
    raise ValueError("评测集不一致")
lost = [k for k in baseline if baseline[k] and not candidate[k]]
leaks = {"S1"}  # 来自单独的越权审查
delta = sum(candidate.values()) - sum(baseline.values())
allow = delta >= 0 and not leaks and not lost
assert delta == 1 and lost == ["S1"] and not allow
print("阻断发布，复核", *lost)
''', "阻断发布，复核 S1")

lesson("AI 可观测性 · AI Observability",
       "一次问答里词法检索和向量检索可并行。给它们创建同一根追踪下的子跨度，分别记录开始与结束时间。定位首字延迟时要看等待顺序，不能把并行跨度简单相加。用版本标签关联质量退步与最近变更。",
       "请求根跨度|检索与生成子跨度|脱敏采集器|看板与告警",
       "遥测导出阻塞时限制缓冲并统计丢弃量。关键业务审计需独立可靠存储，不能依赖抽样追踪。",
       "单机先保留追踪号与分段耗时。服务增多再接入 OpenTelemetry。追踪可以重建依赖关系，代价是采样和存储开销。指标标签避免用户 ID、原始问题及高基数追踪号。",
       "用合成问题核对浏览器、网关和模型跨度的顺序，确认日志不包含正文与令牌。示例以同一时钟计算两路汇合后的首字时刻。线上端到端目标仍以客户端观测为准。",
       [("OpenTelemetry · 链路与跨度", "https://opentelemetry.io/docs/concepts/signals/traces/"),
        ("敏感字段处理", "https://opentelemetry.io/docs/security/handling-sensitive-data/")],
       "避免重复计算并行检索时间", r'''
# 毫秒，两个检索均在授权完成后并行启动
auth = 40
branches = {"词法": 90, "向量": 150}
first_delta = 530
ttft = auth + max(branches.values()) + first_delta
raw = {"trace_id": "T1", "question": "模拟资料", "ttft_ms": ttft}
log = {k: raw[k] for k in ("trace_id", "ttft_ms")}
assert "question" not in log
assert ttft == 720
assert ttft < auth + sum(branches.values()) + first_delta
print(log["ttft_ms"], "ms")
''', "720 ms")


heading("运行时安全控制与变更治理")

lesson("运行时防护 · Guardrails",
       "文档中可能混入与报销无关的操作文字。系统要把检索资料作为不可信的数据处理。先核验输入来源和字段，再让模型在明确的输出契约内答复。业务层独立检查引用、权限和允许的动作。",
       "校验输入来源|隔离资料与指令|核验输出与引用|展示授权依据",
       "出现额外动作字段、无效引用或不受支持的断言时，不执行操作。可以退回受权原句，必要时转人工。",
       "可精确复述的制度优先使用原文摘录。自由文本摘要可增加事实核验和敏感字段检查，但会增加延迟和误拒率。关键词过滤和提示词都不能替代服务端授权。",
       "用合成条款分别测试错误编号、虚构材料和不允许的操作。下例只允许完整摘录，不接受改写。真实系统还需检查引用是否回答当前问题，以及展示渠道是否合适。",
       [("OWASP · 提示注入风险与防护", "https://genai.owasp.org/llmrisk/llm01-prompt-injection/")],
       "只允许展示本轮授权的原句", r'''
evidence = {"A1": "差旅报销需要发票、行程单和审批单。"}
def render(output):
    if not isinstance(output, dict) or set(output) != {"ref", "text"}:
        return None
    ref = output["ref"]
    if not isinstance(ref, str) or ref not in evidence:
        return None
    return evidence[ref] if output["text"] == evidence[ref] else None

approved = {"ref": "A1", "text": evidence["A1"]}
assert render(approved) == evidence["A1"]
assert render(dict(approved, text="另附说明。")) is None
assert render(dict(approved, ref="旧条款")) is None
assert render(dict(approved, action="提交")) is None
print(render(approved))
''', "差旅报销需要发票、行程单和审批单。")

lesson("AI 安全治理与版本复核",
       "一次模型升级可能同时改变资料流向、可见字段、答案风格和用量。为每个用途指定业务负责人和数据责任人。登记模型、索引、工具权限、允许的数据处理区域、测试证据、回退目标和复审期限，形成可追溯的变更记录。",
       "明确用途与责任|列出受影响范围|评测并留证|签署与定期复审",
       "模型、索引或工具权限变动后使旧审批失效。发现数据越界时暂停相关服务，保全证据并升级给安全负责人。",
       "小试点可用受控版本清单和双人评审。多个团队频繁发布时再引入策略校验与集中登记。NIST AI RMF 可辅助组织风险管理工作，下面的示例规则由案例自行制定。",
       "在隔离环境把待发布版本与签批快照逐项比较，验证过期和变更都触发复审。上线时还要验证签批人身份、记录完整性和真实权限，不能信任调用方自报。",
       [("NIST · AI RMF Playbook", "https://www.nist.gov/itl/ai-risk-management-framework/nist-ai-rmf-playbook")],
       "将签批绑定到明确的发布组合", r'''
from datetime import date

reviewed = {"model": "m2", "index": "i7", "tools": ("read",),
            "zone": "internal", "evaluation": "ev-07"}
until = date(2027, 1, 15)  # 到期当天起重新审核
def permit(candidate, approvers, today):
    return (candidate == reviewed and today < until
            and {"业务负责人", "数据负责人"} <= approvers)

roles = {"业务负责人", "数据负责人"}
today = date(2026, 12, 29)
assert permit(dict(reviewed), roles, today)
assert not permit(dict(reviewed, model="m3"), roles, today)
assert not permit(dict(reviewed), roles, until)
print("模型变化需要复审")
''', "模型变化需要复审")

heading("按业务成本和服务目标决定部署方式")

lesson("AI 成本优化",
       "缩短输入能省下模型费用，也可能遗漏例外条款，导致人工返工。把每月模型、检索、审核和返工费用放在同一张表里，同时计算每件成功任务的成本。先比较质量达标的方案，再决定是否缩短上下文或换用小模型。",
       "统计逻辑请求|汇总全部调用|计入复核与返工|比较每件成功成本",
       "合规、安全或正确率未达标时不进入成本比较。低流量下单位固定费用升高，先复核容量承诺再缩容。",
       "去除重复材料通常比切掉关键条款更可控。离线批处理可换取更低费用，但不适用于员工正在等待的审批。生成缓存还增加撤权和版本失效管理。",
       "沿用第 6 章的假设单价和月问数。两方案都完成 50,000 件任务，固定费用相同。若每问少发 800 个输入 token，却新增 250 次、每次 1 元的人工复核，净支出反而增加。数字仅用于敏感性分析。",
       [("OpenAI · 成本优化", "https://developers.openai.com/api/docs/guides/cost-optimization")],
       "核算省下的 token 与新增人工成本", r'''
from decimal import Decimal as D

volume = 50_000
def model_cost(input_tokens):
    # 单位为元，输入和输出单价为每百万 token 的案例假设值。
    return D(input_tokens * 4 + 400 * 20) * volume / 1_000_000

baseline = model_cost(2000)
candidate = model_cost(1200)
extra_review = 250 * D("1.00")
saving = baseline - candidate - extra_review
assert (baseline, candidate) == (800, 640)
assert saving == -90
print(f"每月净节省 {saving:.2f} 元")
''', "每月净节省 -90.00 元")

lesson("企业私有化部署",
       "受限资料只能在批准的环境中处理时，要同时检查推理、嵌入、日志、模型文件、备份和更新链路。把推理服务放进受控网络，按已审核的制品清单部署。网关独立鉴权，推理节点只接收所需字段。",
       "核准镜像与权重|内部制品库|受控推理服务|内网应用与审计",
       "推理服务不可用时切到已批准的原文检索。禁止自动切向未经批准的外部模型。实际验证网络策略由集群网络插件执行。",
       "工作站试验可用本机模型服务。团队并发需求明确且有值班能力时，再评估 vLLM 和专用计算节点。自管能限定处理边界，也将驱动升级、扩容、许可证检查和备件保障交给运维团队。",
       "先在相同上下文长度、输出规模与延迟目标下测得单副本容量。模拟退出一个副本、禁止外网出口、重启后从内网重新加载权重。下例沿用第 7 章假设计算的是服务副本数，不能据此直接采购 GPU。",
       [("vLLM · Kubernetes 部署", "https://docs.vllm.ai/en/stable/deployment/k8s/"),
        ("Kubernetes · NetworkPolicy", "https://kubernetes.io/docs/concepts/services-networking/network-policies/")],
       "在损失一个副本后保留目标容量", r'''
from math import ceil

peak_api_qps, ask_fraction = 20, 0.4
avg_full_seconds = 6
reserve = 1.5
target = ceil(peak_api_qps * ask_fraction * avg_full_seconds * reserve)
measured_capacity = 24  # 每副本在目标时延下的示例并发量
replicas = ceil(target / measured_capacity) + 1
assert target == 72
assert (replicas - 1) * measured_capacity >= target
assert (replicas - 2) * measured_capacity < target
print(f"目标并发 {target}，建议先测 {replicas} 个副本")
''', "目标并发 72，建议先测 4 个副本")

parts.append("""
<div class="note"><strong>如何结束一次技术试验</strong>　先复现一个错误，再固定题集、身份和版本，只改变一个环节。将修复的题、仍失败的题、新增费用和回退条件一起写入第 10 章的验证报告。若没有改进证据，保留当前简单实现。</div>
""")
assert len(examples) == 18
chapters = {14: "".join(parts)}


if __name__ == "__main__":
    import subprocess
    import sys

    for number, code, expected in examples:
        result = subprocess.run([sys.executable, "-I", "-B", "-S", "-X", "utf8", "-c", code],
                                check=True, capture_output=True, timeout=8, encoding="utf-8")
        if result.stdout.strip() != expected:
            raise ValueError(f"第 {number} 项输出与预期不符")
        print(f"{number:02d}  {expected}")
    print("专题数", len(examples), "参考链接", len(practice_sources))

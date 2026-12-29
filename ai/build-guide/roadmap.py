"""从已核验的 GitHub 文件快照生成第 16 章和 Markdown 学习清单。"""

from html import escape
from urllib.parse import quote
from pathlib import Path
import json
import re

STAGES = (
    "Python、Git、Linux、网络与数据库",
    "后端 API 与系统集成",
    "模型、Embedding 与 RAG",
    "Agent、MCP 与工作流",
    "Docker、Kubernetes 与部署",
    "LLMOps、监控、安全与评测",
    "业务分析、沟通与方案设计",
    "项目验收与交付",
)
SHORT = ("基础", "接口", "检索", "工具", "部署", "评测", "业务", "交付")

# 各学习日区间从上一段结束日加一开始。每条计划可以单独执行。
# 每行字段为结束日、仓库 ID、相对路径、起止行、阅读、实作、验收。
PLANS = (
    (30, "速成", "能在本机演示一项受控的 AI 业务",
     "适合已经能运行简单脚本的转岗者。每天约 60～90 分钟，主要练习现有项目。以流程讲解和可复现的本地演示为目标。",
     [
        (4, 10, "examples/capstone/baseline.py", 10, 54,
         "找出 Record 的标识、时间字段和时区约定。回到 app/schema.sql，标出哪两列共同标识一个片段。",
         "在独立练习目录用 Git 记录初始状态。用 Linux 或 WSL 的 pwd、ls 和 python3 --version 核对环境，运行 demo.py，画出浏览器到回环端口再到 SQLite 的路径。",
         "保留 1 个不含密钥的练习提交、1 张请求路径图，能指认 2 个 SQLite 关联字段，并复现 lin 命中、bo 拒答。"),
        (8, 5, "apps/26-legacy-erp/step4_request_path.py", 77, 128,
         "对照 Workflow.approve、pull 和 Connector.pump，找出订单从草稿到可投递的分界。再查 app/api.py 中身份从哪里来。",
         "按项目 README 启动本机接口，向 /ask 提交相同问题，分别使用财务、销售和无凭证请求。记录状态码及 sources 数量，略去令牌。",
         "三次请求分别得到 200 且有引用、200 且无引用、401。能解释为什么第二个 200 仍然符合权限要求。"),
        (12, 14, "app/backend/approaches/approach.py", 277, 322,
         "在 search 中圈出文本查询、向量查询和过滤参数。对照 app/retrieval.py 的 sparse_rankings 与 fuse，区分字符向量与语义向量。",
         "执行 python -B evaluate_v2.py，找一题记录标准片段与前五项。再按第 14 章第 3 个练习手算两路名单的融合次序。",
         "复算 1 道题的 Recall@5，手算名次与程序结果一致。说明离线模式的两路排序分别使用哪些字段。"),
        (16, 28, "src/agents/run_internal/approvals.py", 46, 73,
         "找出待写会话时审批信息如何处理，再看 app/agent.py 中工具名、请求字段与已确认摘要的检查位置。",
         "运行 python -B -m app.agent，记录从用户确认到人工审核的顺序。阅读 app/mcp_server.py，只列出模型可以传入的字段。",
         "交出 3 个状态和 1 个工单号。指出 1 个允许的查询参数，以及不能由模型指定的审批人和部门。"),
        (19, 26, "README.md", 37, 55,
         "辨认模型服务的容器入口。读随包 Dockerfile 的 USER、EXPOSE 和 HEALTHCHECK，再在 compose.yaml 找主机绑定地址。",
         "画出应用容器、数据卷和可选本机模型服务。核对 infra/k8s.yaml 中的服务端口、卷与副本数。注明容器内的回环地址属于容器自己的网络环境。",
         "说明 1 个端口映射、1 个持久化位置、1 项单副本限制。只做文件检查时，将运行状态写成“未实测”。"),
        (23, 16, "src/ragas/metrics/collections/context_recall/metric.py", 82, 129,
         "查明 ContextRecall.ascore 如何使用参考答案和模型判断，比较 evaluate_v2.py 中依靠片段 ID 的评分方式。",
         "运行 python -B evaluate.py 和 python -B evaluate_v2.py。分别挑一题可答、一题资料不足和一题权限限制，写明预期行为。",
         "3 类题均有证据。分别列出两份题库的样本量、可答题分母与拒答结果，避免将不同题集上的数值当作版本提升。"),
        (26, 0, "02-第2章-解决正确的问题.md", 107, 126,
         "阅读关于最小可行部署的讨论，再从 demo.py 找到能让财务人员判断价值的两次交互。",
         "邀请同伴扮演财务专员，用第 10 章访谈表记录最近一次找制度的步骤。将“做个 AI 助手”改写成一条有起点、终点和责任人的需求。",
         "记录至少 3 个现场问题、1 条模拟耗时基线、1 个明确不做的功能，以及 1 项业务人员可自行复核的验收条件。"),
        (30, 4, "docs/08-工具箱与清单/POC验收表.md", 14, 40,
         "找出验收材料与会议决定的关系，读 tests/test_api.py，选择可直接映射到验收单的断言。",
         "准备一次 10 分钟演示，覆盖正常回答、不可见资料和人工审批。邀请同伴只看 README 复现，并把卡住的步骤改清楚。",
         "交付可启动项目、3 条验收记录和 1 页已知限制。复现者能独立得到同样结果，并写下继续、限缩或暂停的理由。"),
     ]),
    (60, "进阶", "能独立改造检索与交付链路",
     "适合已有 API 开发经验的工程师。每天约 90～120 分钟。用同一批数据比较改动前后表现，并在隔离环境做一次恢复演练。",
     [
        (6, 31, "src/vector.c", 65, 118,
         "查找维数和向量元素检查。对照 app/integrations.py 的 vector_json，记录两端要求，区分依赖库限制和应用额外规则。",
         "在 Linux 练习环境用 Git 建改动分支，核对模型服务的监听地址、端口和超时。为向量适配器准备长度错误、非有限值、全零与正常四种输入。",
         "4 种输入各有 1 条可重复断言。交付环境清单与数据库维度约定，指出若更换编码模型还需更新的 2 个组件。"),
        (13, 5, "apps/26-legacy-erp/test_app.py", 49, 86,
         "从测试定位回执丢失、未经审批及库存过期时应保持的性质。读 tests/test_workflow.py 中接收端去重的检查。",
         "为北辰写 3 条接口契约测试，分别覆盖同键重试、同键不同摘要和重复批准。每条测试使用临时库，不能依赖固定申请编号。",
         "相同请求返回同一申请号，摘要冲突得到 409，重复批准后只有 1 张工单。保存测试命令与脱敏结果。"),
        (22, 31, "src/hnswscan.c", 197, 286,
         "跟踪 hnswgettuple 的首次取候选与后续扫描。再读 app/retrieval.py，标明可见集、候选生成和最终复核的顺序。",
         "在冻结语料的副本上增加 12 道题，包含制度编号、同义问法和跨部门问题。用同一题集对比原逻辑和融合逻辑的首条召回，单列前五覆盖率。",
         "每组至少 4 题。报告相同 K 值下逐题变化、候选精度和权限负例结果。若无提高，写出保留基线的决定。"),
        (30, 24, "src/mcp/client/session.py", 1108, 1205,
         "找到 call_tool 参数和返回契约，回看同文件 initialize，再对照 app/mcp_demo.py 所锁定 SDK 的实际用法。注意快照和安装版本可能不同。",
         "运行 python -B -m app.mcp_demo，补上查询可见、不可见及不存在申请的试验。确认工具仅接收申请号，用户来自受控进程环境。",
         "合法结果含工单状态。另两类都不泄露工单内容。保存 3 条断言、SDK 版本和本地传输方式。"),
        (37, 26, "server/routes.go", 1126, 1174,
         "从 EmbedHandler 确认服务端如何接收请求，再读 app/local_model.py 的端点、响应校验与超时。对照实验容器网络边界。",
         "在可用的隔离容器环境构建 Compose 服务，测试停启后的卷与 /health。再核对 Kubernetes 清单的选择器、探针和卷声明。没有模型权重时用现有模拟测试验证降级。",
         "提供 1 份镜像记录、1 条重启前后数据一致性证据和 3 处清单映射。未实跑容器时保留待补项，不能勾选部署通过。"),
        (45, 27, "README.md", 47, 63,
         "根据接收、处理、导出的职责划分，检查 app/api.py 中追踪号的创建与传播，以及日志可以记录的字段。",
         "为检索预览统计路径、耗时和降级原因，用合成请求触发成功、拒答与模型不可用。逐一检查响应和日志，保留不含原文的关联证据。",
         "3 种请求都可用追踪号定位。记录至少 2 个时延样本分组，日志中的令牌和模拟敏感标记均为 0。"),
        (52, 8, "zh/四部-采用与移交/第15章-上线了为什么没人用.md", 117, 156,
         "阅读采用指标的口径讨论，再查 app/core.py 的 metrics。确认哪些事件能说明用户得到回答，哪些无法证明问题已解决。",
         "组织财务、销售两种模拟访谈。设计从首次提问、查看来源、解决问题到重复使用的跟踪方案，写明哪些数据目前需人工抽样。",
         "给出 2 个岗位的差异、3 项有分子分母的指标和 1 条停止放量规则。每项标明采集位置及负责人。"),
        (60, 3, "bin/lib/delivery-gaps.js", 14, 35,
         "跟随 deliverySummary 区分缺失证据、尚未测量和等待认可。把当前测试报告逐项归类。",
         "在实验库执行 python -B -m app.workflow，复盘中断、重启、接收方去重。将检索差异表、接口契约、部署限制和恢复证据交给同伴。",
         "交付 4 类证据。接收端仅有 1 条记录，另 1 位执行者能复现重启恢复。每个未完成事项均有责任人和复查日期。"),
     ]),

    (90, "独立交付", "能组织一轮有证据、可回退的试点",
     "适合准备主导客户交付的工程师。每天约 2 小时，预留同伴评审及隔离部署环境。第 1 天即选定业务和验收人，后面的业务阶段用于重新核对需求与组织采用情况。",
     [
        (9, 10, "07_data/7.1_contract.md", 1, 58,
         "拆解数据源契约中的版本、用途和策略字段。指出哪些约束只靠 YAML 无法执行，再追踪 app/core.py 如何在服务端查权。",
         "在 Linux 隔离环境用 Python 校验文档清单，定义部门、版本、来源、时间与责任人字段。用 Git 管理变更，画出入库进程、数据库和模型端点的网络边界。",
         "提交 1 份版本化契约、1 张网络图和 3 条反例。空部门、旧版本、未知所有者均不能不经审核进入现行检索范围。"),
        (20, 5, "apps/26-legacy-erp/step6_failures.py", 8, 35,
         "在 scenarios 中定位副本落后、月末冻结、回执丢失和列名变更。逐一判断继续读取、暂停写入还是人工接管。",
         "在本地构建模拟工单服务，分别注入超时、慢回执、重复事件和字段缺失。将业务键、事件号和追踪号分别记录，制定对账步骤。",
         "交付 4 个故障用例和 4 条处置结论。重复事件最多产生 1 次业务写入。字段异常不应被标记为成功。"),
        (34, 14, "app/backend/core/authentication.py", 192, 260,
         "在 check_path_auth 与 find_first_document 中追踪资料访问判断。对照 app/retrieval.py 的 visible 和 check_snapshot，列出生成前后重新核对的理由。",
         "冻结分部门语料和独立题集，至少覆盖 3 类问题。分别评估单路、融合和附加语义检索。没有真实本机模型时，将第三组保留为待验证。在候选生成中间模拟权限撤销与资料换版。",
         "至少 30 道独立练习题，2 份可复算的同题对照报告。跨部门、撤权、旧版泄露均为 0。达不到第 8 章门槛时给出暂停决定。"),
        (46, 34, "message_passing/safe_message_handlers/workflow.py", 84, 167,
         "找出共享状态在等待期间被其他处理器改变的可能位置，观察 nodes_lock 的范围。对应到 app/workflow.py，区分进程内互斥和持久化领取条件。",
         "用 app.agent 创建的申请模型设计新流程。MCP 仍只读。分别演练双人同时审核、租约到期、进程重启和旧进程迟到的回执。保存状态转换时间线。",
         "4 项演练都有记录。相同申请最多 1 张工单，旧租约不能覆盖新状态，未审批写入为 0。说明至少 1 个需要人工对账的条件。"),
        (58, 14, "README.md", 152, 197,
         "阅读示例的托管部署假设与外部依赖，无需执行云命令。逐项对照随包 Kubernetes 清单和 Dockerfile，标出模型、持久卷、密钥与入口的归属。",
         "仅在已获准的实验命名空间发布两个可识别版本。记录探针、卷权限、镜像标识和撤回操作。用合成数据演练恢复，单副本 SQLite 保持 Recreate 策略。",
         "留存 2 个版本标识、1 份回退耗时记录、1 次恢复后复查结果。权限拒答和工单唯一性均通过。无集群时本阶段标为待实测。"),
        (69, 16, "src/ragas/metrics/collections/context_precision/metric.py", 81, 139,
         "找出相关性判定与平均精度汇总的衔接点，和 evaluate_v2.py 的 mean_returned_precision 对比。解释为何同一组候选改变顺序会对不同指标产生不同影响。",
         "制定上线门槛，固定标注集、版本和指标口径。在隔离环境分别测稳定流量和峰值流量。用追踪号复盘 1 次模型超时和 1 次降级，标明实测与模拟。",
         "报告至少 2 个流量档位的样本数、p95、错误率和费用。抽查 10 条日志不得含凭证或原文。演练 1 个阻断上线的例子。"),
        (79, 8, "zh/二部-从发现到生产/第08章-什么时候可以上线.md", 27, 79,
         "读效果、值班就绪与责任交接三部分。对照 app/api.py 的故障响应，判断哪种情况需要通知业务负责人。",
         "组织业务、研发和运维三方模拟评审。比较当前流程与候选流程的用时和风险，复算成本。提出一项看似有吸引力但证据不足的新需求，记录如何取舍。",
         "3 个角色各确认 1 项责任。成本推导可复算。书面结论包含试点人数、停止条件、恢复条件及变更影响。"),
        (90, 3, "test/handoff-open-work.test.js", 19, 50,
         "分析缺失记录、未完成承诺和权限移交的用例。用测试意图核对本项目 README、工作流代码和交付物清单。",
         "交给未参与开发的同伴一份脱敏资料包。请对方复现演示、核对引用权限、排查一次故障并找到回退入口。回收实验账号权限，保留值班与后续复评约定。",
         "对方独立完成 4 项复核。高风险未关闭项为 0 才能建议放量。交付签收意见、遗留项台账和 1 份复盘，未满完整月的 SLO 单列补验日期。"),
     ]),
)

INTRO = [
    "三条路线各自从第 1 天开始，选一条即可。天数指学习日。各阶段都有明确产物，完成条件以实际证据为准。此前已做过同类练习，可以用现有证据复核后跳过。",
    "先在第 5 章下载示例项目，进入 example-project，使用 Python 3.12。Git、Linux、容器与集群练习放在个人练习区或获准的隔离环境。GitHub 链接固定到已读取的提交和行范围，供查阅。只运行随包代码和自己审核过的练习。",
    "建议为每一阶段保留一页记录，写下日期、使用版本、预期、实际结果和脱敏证据位置。没有部署资源时可以先读代码和写演练脚本，实际运行一项留空。所列天数、练习数量和通过条件均为教学建议。",
]


def render(projects):
    """输出 HTML 片段和自包含的 Markdown 路线。"""
    by_id = {row["id"]: row for row in projects}
    body = [f"<p>{escape(line)}</p>" for line in INTRO]
    md = ["# FDE 学习路线 · V2.0", *INTRO]
    body.append('<div class="note">按目标选择　' +
                '　·　'.join(f'<a href="#route-{n}">{n} 天{label}</a>' for n,label,*_ in PLANS) +
                '。每条路线有 8 项验收，勾选前请先留下可复查的成果。</div>')
    for duration, label, goal, preface, stages in PLANS:
        assert len(stages) == len(STAGES) == 8 and stages[-1][0] == duration
        title = f"{duration} 天{label} · {goal}"
        body.extend([f"<h3>{escape(title)}</h3>", f'<p id="route-{duration}">{escape(preface)}</p>'])
        md.extend([f"## {title}", preface])
        milestones, cards = [], []
        start = 1
        for i, (end, idx, path, first, last, read, make, verify) in enumerate(stages, 1):
            project = by_id[idx]
            assert 1 <= start <= end <= duration
            assert 1 <= first <= last <= project["files_read"][path]
            sha = project["sha"]
            assert re.fullmatch("[0-9a-f]{40}", sha)
            href = f'{project["url"]}/blob/{sha}/{quote(path)}#L{first}-L{last}'
            key = f"route{duration}-{i:02d}"
            days = f"第 {start}～{end} 天"
            name = f"{i:02d}　{STAGES[i-1]}"
            header = f'{name}　·　{days}'
            label_text = f'{duration} 天{label}第 {i} 项已验收'
            link_text = f'{project["name"]} · {path} · L{first}–{last}'
            milestones.append(f'<li><a href="#{key}"><b>{escape(days)}</b>{SHORT[i-1]}</a></li>')
            cards.append(f'''<div id="{key}" class="card" style="margin:15px 0">
<h4>{escape(header)}</h4>
<p class="muted"><a href="{escape(href, quote=True)}">{escape(link_text)}</a></p>
<p><strong>读源码与资料</strong>　{escape(read)}</p>
<p><strong>动手做</strong>　{escape(make)}</p>
<p><strong>通过条件</strong>　{escape(verify)}</p>
<label style="display:flex;align-items:center;gap:.6em;cursor:pointer;color:var(--teal)"><input type="checkbox" data-task="{key}"> {escape(label_text)}</label>
</div>''')
            md.extend([f"### {header}", f"[{link_text}]({href})", f"**读源码与资料**　{read}",
                       f"**动手做**　{make}", f"**通过条件**　{verify}", f"- [ ] {label_text}"])
            start = end + 1
        body.append('<ol class="ops-milestones" aria-label="' + str(duration) +
                    '天路线时间轴">' + "".join(milestones) + "</ol>")
        body.extend(cards)
    return "\n".join(body), "\n\n".join(md) + "\n"


if __name__ == "__main__":
    snapshot = json.loads(Path(__file__).with_name("snapshot.json").read_text(encoding="utf8"))
    body, md = render(snapshot)
    ids = re.findall(r'data-task="([^"]+)"', body)
    assert len(ids) == len(set(ids)) == md.count("- [ ]") == 24
    assert len(re.findall(r"https://github\.com/.+?/blob/[0-9a-f]{40}/", md)) == 24
    print("路线 3，独立验收项 24，固定源码链接 24")

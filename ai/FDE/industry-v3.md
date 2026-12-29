# 从北辰试点迁移到五类客户现场

第 15 章提供行业架构图、接口草案和规则练习。本章继续追问“哪些步骤已经能在 V3 上运行，哪些必须接入客户系统后才能签收”。请先走通北辰的登录、知识发布、授权问答、人工申请、他人审批和回执核查，再选一个场景试点。以下行业输入均为合成数据，代码是独立可运行的 Python 3.12 规则测试。客户订单、设备、案件、数仓和 ERP 连接器仍需独立开发与验收。

沿用第 15 章的教学预算。每人日假设 1,600 元，按五个工作日一周估算，外加一次性试点资源。各案为不同客户的独立选项，不能相加当成北辰项目预算。客户接口改造、长期推理费用、硬件、正式合规审查与审批等待另计。

## 电商客服　退款诉求从问答转入人工队列

**客户现场**　客服坐席收到会话 CS-17。第一轮“包裹到哪了”，下一轮“我要人工处理退款”。第一个问题需要当前物流快照，第二个问题必须改变处理路径。重复询问物流会延长人工接管时间，直接承诺退款则超出授权。

**业务流与边界**　客户入口 → 订单归属校验 → 本轮意图及人工请求 → 只读物流快照或人工队列 → 受理回执。流程只展示已获授权的订单。用户指定人工、要求退款、快照失效时走人工渠道。进入人工队列不代表退款已完成。

**在 V3 复现**　用审核员上传《物流状态解释》，由坐席通过 `POST /api/chat` 查解释。坐席确认转交后调用 `POST /api/requests`，使用 `key=cs17-turn2` 和去除姓名、地址的摘要。另一位审核员批准后查看 `GET /api/requests` 的 `status` 和 `delivery`。真实物流快照及订单归属要在客户订单服务中验证，不能把部门知识库当成消费者订单库。

```python
def support_route(owned, intent, age_seconds, ask_human):
    if not owned:
        return "hidden"
    if ask_human or intent != "tracking" or not 0 <= age_seconds <= 120:
        return "handoff"
    return "show_snapshot"

assert support_route(True, "tracking", 30, False) == "show_snapshot"
assert support_route(True, "refund", 30, True) == "handoff"
assert support_route(True, "tracking", 121, False) == "handoff"
assert support_route(False, "tracking", 1, False) == "hidden"
print("support ok")
```

**试点与签收**　W1 归类脱敏工单并测量当前接管耗时。W2～W3 对接只读物流和归属服务。W4～W5 验证退款、过期证据、越权和重复提交。W6 与客服主管演练回退。48 人日加 7,200 元资源，共 84,000 元。建议验收 30 次明确要求人工全部成功进入人工路径，20 次跨账号查询均不展示订单，同一事件重放三次只有一个受理号。生产中若接收方没有回执，界面只能显示处理中。

## 制造现场　同一告警码如何选对手册

**客户现场**　设备 A-17 和 B-04 都报告 E07。A 型固件 2.1 使用手册 M17，B 型固件 3.0 使用 M28。值班人员需要确认可参考哪一份资料。故障结论和处置由获授权的维修人员依据现场流程确定。

**业务流与边界**　设备只读事件副本 → 站点与资产归属检查 → 型号、固件、告警码联合匹配 → 指向有效手册 → 工程师复核。出现多个相符版本、事件乱序、资产缺失或时间异常时，暂停自动匹配。系统不向设备写入指令。

**在 V3 复现**　把 M17 与 M28 的合成摘要发布到不同的演练部门，在各自账号下问“E07 对应的资料编号是什么”。在其中一个部门同标题上传修订版，再打开旧会话观察失效提示。`backend/chat.py` 按授权及生效版本复核引用。若同一部门覆盖多型号，客户接入层还需增加设备级授权、事件去重和精确元数据筛选。仅依靠当前语义排序无法确认型号。

```python
def manual_for(key, manuals):
    matches = [doc for k, doc, active in manuals if active and k == key]
    return matches[0] if len(matches) == 1 else "review"

a = ("A", "2.1", "E07")
b = ("B", "3.0", "E07")
manuals = [(a, "M17", True), (b, "M28", True), (a, "M16", False)]
assert manual_for(a, manuals) == "M17"
assert manual_for(b, manuals) == "M28"
assert manual_for(a, manuals + [(a, "M19", True)]) == "review"
assert manual_for(("A", "2.0", "E07"), manuals) == "review"
print("maintenance ok")
```

**试点与签收**　W1～W2 选一个车间，核对台账和手册责任人。W3～W5 接入脱敏事件副本、稳定资产标识和版本记录。W6～W7 在影子环境回放告警，W8 交给当班工程师独立复核。72 人日加 14,800 元资源，共 130,000 元。建议准备 40 对同码异型号样本，跨型号错误匹配为零。10 组冲突资料全部转人工。任何设备写入能力都不属于本试点。

## 合同审查　版本变化后撤销旧复核依据

**客户现场**　采购合同 M-31 第二版把收货地点由仓库 A 改为仓库 B，同时增加装箱单。提交意见后第三版又替换了附件。交付目标是定位变化并准确记录谁看过哪两个版本。条款解释、风险判断和签署由获授权人员负责。

**业务流与边界**　案件授权 → 核对两份原件与附件目录 → 条款编号和原页定位 → 差异报告 → 复核意见绑定两版标识 → 换版触发重新确认。缺附件、扫描件文字识别不完整或条款重新编号，应先安排人工对齐。

**在 V3 复现**　在专用测试部门将同标题脱敏文本依次上传两次，验证新版就绪后旧引用不再展示。系统默认只检索一个生效版本，解析成功后还会清除临时上传载荷。双版本比对必须从受控原件库按案件权限取回两份文件。V3 可存储经许可的差异摘要，不能直接替代案件级成员授权、原件档案和签署记录。

```python
def inspect_change(before, after, approved_pair, current_pair, attachments_ok):
    if not attachments_ok:
        return "missing_attachment", []
    keys = sorted(set(before) | set(after))
    changes = [k for k in keys if before.get(k) != after.get(k)]
    state = "checked" if approved_pair == current_pair else "review"
    return state, changes

v1 = {"A": "仓库 A", "B": "送货单"}
v2 = {"A": "仓库 B", "B": "送货单", "C": "装箱单"}
assert inspect_change(v1, v2, None, (1, 2), True) == ("review", ["A", "C"])
assert inspect_change(v1, v2, (1, 2), (1, 2), True)[0] == "checked"
assert inspect_change(v1, v2, (1, 2), (1, 3), False)[0] == "missing_attachment"
assert inspect_change(v1, v2, (1, 2), (1, 3), True)[0] == "review"
print("contracts ok")
```

**试点与签收**　W1 获取案件成员和脱敏样本。W2～W4 对齐条款编号、版本与原页。W5～W6 由业务与法务双人复核，W7 验证撤权与换版。55 人日加 12,000 元资源，共 100,000 元。建议 30 份人工标注差异至少定位 29 份，所有原页链接都能按授权复查，10 次变更后的旧确认均不能提交。跨案件读到一次内容即停止试点。

## 数据问答　用业务字典决定可执行查询

**客户现场**　运营询问“上个月订单多少”。订单笔数、已支付金额、退款后净额可能对应不同的计算口径。试点只开放已支付订单数及已支付金额两个指标，业务日取客户已确定的时区，日期窗口左闭右开。

**业务流与边界**　自然语言 → 版本化指标目录 → 歧义澄清 → 预审模板与登录组织范围 → 限额只读查询 → 报告单位、统计截止点与指标版本。模型可以解释差异和建议选择，不能提交自由生成的 SQL。

**在 V3 复现**　发布《订单指标口径 v1》，让助手返回这两个指标定义，再让试点人员分别选笔数和金额。实际执行必须接入独立只读数仓账号、绑定变量、行级权限和查询时限。`GET /api/stats` 反映助手运行情况，不能提供企业订单事实。下面在内存数据上验证统计边界，数据库参数绑定练习见第 15 章。

```python
def measure(org, metric, start, end, rows):
    if metric not in {"paid_count", "paid_fen"}:
        return "clarify"
    if start >= end:
        raise ValueError("无效统计区间")
    amounts = [cents for owner, day, cents in rows
               if owner == org and start <= day < end]
    return len(amounts) if metric == "paid_count" else sum(amounts)

orders = [("A", "2026-03-01", 900), ("A", "2026-03-31", 1200),
          ("B", "2026-03-05", 600), ("A", "2026-04-01", 800)]
window = ("2026-03-01", "2026-04-01")
assert measure("A", "订单多少", *window, orders) == "clarify"
assert measure("A", "paid_count", *window, orders) == 2
assert measure("A", "paid_fen", *window, orders) == 2100
print("metrics ok")
```

**试点与签收**　W1 固定指标口径与对账报表。W2～W3 建立只读视图和模板。W4～W5 核对组织隔离、跨月边界及空集。W6 数据负责人签收。52 人日加 6,800 元资源，共 90,000 元。建议 20 组人工确认的窗口数据与报表逐分一致，10 个含糊问题全部要求澄清，未授权指标均无法执行。延迟入库时展示数据水位，禁止把尚未完成统计的零值当成业务结论。

## ERP 与 CRM　首次写入超时后的核对

**客户现场**　客户经理在 CRM 提交订单 SO-84 修订 2。ERP 已完成登记，但回执在网络中丢失。再次提交如果换了业务键，仓库可能收到两张单。试点首先要确认下游支持什么样的唯一键和回查机制。

**业务流与边界**　CRM 订单修订 → 本地审批与发件箱 → Worker 带事件号投递 → 受控接收服务按业务键核对 → ERP 查询或写入 → 回执保存 → CRM 对账。同一事件号用于传输重试，组织、订单号和修订号决定业务唯一性。两层标识都应保留。

**在 V3 复现**　先在隔离环境配置 `WEBHOOK_URL` 和 `WEBHOOK_TOKEN`。成员以 `key=so84-r2` 申请，同部门其他审核员批准。`backend/worker.py` 发送租户、部门、申请号与事件号，并在 `Idempotency-Key` 中携带事件号。接收方返回含非空 `receipt` 的 JSON 后，观察 `delivery=delivered`。未启用回调时为 `disabled`。默认事件不携带订单内容。客户连接器还需用受控映射查找订单和修订，校验载荷摘要，持久化收件箱并确认最终业务状态。处于不确定状态且下游不保证幂等时，接收器只允许回查或挂起，不能再次建单。

```python
def order_action(receipt, payload_matches, first_attempt, supports_idempotency):
    if not payload_matches:
        return "quarantine"
    if receipt:
        return "confirm_existing"
    if first_attempt or supports_idempotency:
        return "send_with_same_key"
    return "reconcile"

assert order_action(None, True, True, False) == "send_with_same_key"
assert order_action(None, True, False, False) == "reconcile"
assert order_action("ERP-77", True, False, False) == "confirm_existing"
assert order_action("ERP-77", False, False, True) == "quarantine"
print("integration ok")
```

**试点与签收**　W1～W2 确认两端唯一键与对账权限。W3～W5 接入 ERP 沙箱和回查。W6～W7 注入超时、重复回调、异载荷和乱序修订。W8 双轨对账，W9 交接值班。80 人日加 18,000 元资源，共 146,000 元。建议重复投递 50 次下游仍只有一笔业务，10 次同键异载荷全部隔离，回执缺失的业务均有责任人、处理时限和回查编号。任何无法核实的重复写入都应暂停自动投递。

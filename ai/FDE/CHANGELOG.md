# FDE 生产环境实战指南 · 变更记录

## V3.1　2026-12-29

- **视觉与动效**　重绘首屏、标志、导航及主题。GSAP 与 ScrollTrigger 随 HTML 分发，首屏动效可暂停。原导读插图移到实验室下方的折叠图解。
- **架构与实验**　38 张图增加 344 步讲解、节点选择、连线、调速、拖拽与源码链接。新增 8 个本机实验，涵盖检索、计费、缓存、相似度、容器、接口、审批及排期。
- **阅读与源码**　增加阅读位置、书签、分章大纲、命令、专注模式、排版控制、源码目录、多标签、版本差异和命令文本演示。保留原有 33 章和资料索引。
- **兼容性**　部署项目和历史教学项目未改动。详见 [本版验证](quality-report.md) 及 [V3.0 工程测试](quality-v3.md)。若只需原版界面，可以从原始归档单独提取 HTML。

## V3.0　2026-12-29

部署项目位于 [example-project](example-project/README.md)，完整保留了 [V2 离线工程](legacy-v2/README.md)。旧版客户端、SQLite 表和密码不能直接替换 V3 运行数据。请先做快照并按 [迁移与回退](upgrade-v2-to-v3.md) 演练，切换期间只保留一个写入端。

- **服务与存储**　FastAPI、Nginx、PostgreSQL、pgvector、Redis、独立 Worker，配套带摘要的镜像引用、初始化脚本、探针和单机恢复步骤。数据库用受控 SQL 迁移并分离迁移角色和运行角色。
- **问答与证据**　支持 OpenAI 兼容接口和 Ollama 适配器。增加异步文档处理、混合检索、可选重排、流式回答、撤版遮蔽、回答复核和用量记录。开发环境可以只看原文。
- **业务与界面**　增加按角色可见的成员管理、问答历史、引用、反馈、工单、审批和审计。人工审批通过后由 Worker 投递。未配置回调时不触发外部写入。
- **验收和运维**　增加真实 HTTP 测试、浏览器测试、九题证据回归、监控样例、配置检查、备份与恢复命令。具体实测边界见 [质量报告](quality-report.md)。
- **手册**　新增第 17～33 章与 18 张图，含 45 个 V3 项目文件、部署流程、北辰试点和 5 个行业迁移练习。资料索引移到 [第 34 个入口](fde-production-guide.html#ch34)。

后文按当时的版本说明保留，旧项目链接已指向 `legacy-v2`。历史指令中的工作目录按对应版本解压后的目录理解。

## V2.0　2026-12-29

现有读者可以继续从 [北辰制造项目](fde-production-guide.html#ch5) 开始。沿用旧库时，先阅读下方迁移步骤。准备客户试点时，先查看 [缺口与待办对照](gap-analysis.md) 中的权限、投递与验收三项 P0。

### 内容和导航

| 范围 | V1 | V2.0 |
|---|---|---|
| 离线手册 | 10 章正文及参考资料 | 16 章正文及 [参考资料](fde-production-guide.html#ch34)。前 10 章保留编号，原 `#ch11` 参考入口移至 `#ch17`。 |
| 研究材料 | 分散在架构、部署及选型章节的参考链接 | [36 个仓库](fde-production-guide.html#ch11) 可筛选、排序与对比。[15 篇精读](fde-production-guide.html#ch12) 对应 4 份方法资料和 11 个代码项目。 |
| 现场交付 | 北辰主案例和 14 份模板 | [第 13 章](fde-production-guide.html#ch13) 增补现场方法。[18 份模板](templates.md) 保留原编号，新增 15 跟岗观察、16 试点评审、17 异常数据处置、18 客户独立操作验收。 |
| 工程训练 | 生产目标架构、部署和质量评估 | [第 14 章](fde-production-guide.html#ch14) 增补 18 个工程决策，[第 15 章](fde-production-guide.html#ch15) 增补六个行业案例，[第 16 章](fde-production-guide.html#ch16) 提供 30、60、90 天学习计划。 |
| 示例项目 | 26 个文件、12 道基础题 | 33 个文件。保留基础题，另加 22 道增强评测题、受权限约束的单题预览和工单投递演练。 |

研究样本含 13 个直接面向 FDE 的仓库和 23 个关联工程仓库。查阅 [调研方法](github-research.md)、[分项评分](project-comparison.md)、[固定提交数据](github-projects.json) 和 [资料索引](references.md) 可追溯选材与源码位置。星标与活动时间为采集快照。外部项目的源码阅读、手册设计的练习与随包项目的本机测试分别记录。

### 接口与运行行为

- **原会话保持独立。** `POST /ask` 沿用会话、轮次、引用与反馈。新增 `POST /assist` 仅接收 `question`，返回 `answer`、`sources`、`draft`、`mode` 和 `elapsed_ms`。预览命中时主答案取第一条原文，草稿单列。预览不改会话及反馈对象。见 [接口定义](legacy-v2/app/api.py) 与 [契约测试](legacy-v2/tests/test_api.py)。
- **新增两路排名融合。** 默认将 BM25 和正文字符二元组余弦排名按 RRF 合并，两路共用词面候选。预览最多给出五条带 `quote` 的来源。可见片段超过 500 条时返回 409。检查身份范围或资料快照发现变化也会返回 409，应重新确认权限、版本与请求规模。
- **本机模型按需启用。** `FDE_EMBED_MODEL` 和 `FDE_CHAT_MODEL` 同时留空可保持离线，同时设置才启用本机模型。只设置一个会导致配置检查失败。已配置时，可见片段不超过 32 条才尝试语义检索。33～500 条退回两路稀疏排名。检查 `mode` 区分容量、编码和生成故障。使用条件见 [项目说明](legacy-v2/README.md)。
- **审批增加发件箱。** `Desk.decide` 在本地事务中同时写入审批结果、工单、`outbox` 和审计。`approved` 表示本地审批完成。API 不会自动联系外部工单系统。模拟消费者运行在独立临时库中，接入真实下游需单独配置常驻进程、鉴权、去重和对账。

### 从 V1 迁移和回退

只阅读 HTML 无需迁移数据库。保存新文件后，更新原有参考资料书签。学习进度保存在浏览器本地，移动文件后可能需要重新勾选。

1. **准备副本。** 使用已有 SQLite 库前先停服，确认实际 `DB_PATH`。按现有备份流程留存可恢复的副本，记录切换时间、工单数和最后一个工单号。先在隔离副本上执行升级。禁止把客户资料复制到教学环境。
2. **启动检查。** V2 启动时由 [Desk.setup](legacy-v2/app/core.py) 执行 [建表脚本](legacy-v2/app/schema.sql)，在原九张业务表之外创建 `outbox` 表和 `outbox_ready` 索引。既有工单保留，不自动补发。V1 自定义过表结构时先核对字段和约束。
3. **核对一笔新单。** 在合成测试库让 lin 提交第二笔申请，mei 批准后重复批准同一申请。没有运行消费者时，用下方只读查询核对旧单无事件、新单只有一行 `ready`。已接入消费者的环境还要查回执。不要把历史空值统一补为待发送。
4. **需要回退时。** 暂停写入和外部投递，保存待处理事件、租约、回执和切换时间，确认旧程序兼容后再切换。V1 不会为新增工单写发件箱。恢复 V2 时按时间窗口逐笔对账。对于结果未知的写入，先向接收端回查，保留原事件号。直接恢复旧库可能丢掉切换后的业务记录。

在已升级的隔离库中执行以下只读查询。`LEFT JOIN` 保留没有事件的历史工单，便于核对是否误发。

```sql
SELECT t.id, t.request_id, o.state
FROM tickets AS t
LEFT JOIN outbox AS o ON o.ticket_id = t.id
ORDER BY t.id
```

本次用 V1 的 `app/schema.sql` 在临时库写入一笔已批准的合成工单，重复执行 V2 初始化后保留一笔工单、零条事件。新增一笔申请并重复批准，重新初始化后，查询结果为 `(1, 1, NULL)` 和 `(2, 2, 'ready')`，外键检查未返回异常行。此检查只覆盖随包表结构和合成数据。

### 如何自测

在本文件所在目录打开终端，使用 Python 3.12。下面命令运行基础路径、两个评测集、投递演练和单元测试。离线评测使用临时库。少数测试会使用临时本机回环端口模拟服务。

```sh
cd example-project
python -B demo.py
python -B evaluate.py
python -B evaluate_v2.py
python -B -m app.workflow
python -B -m unittest discover -s tests -v
```

| 检查项 | 如何判断 |
|---|---|
| 基础问答 | lin 看见报销材料，bo 对同一问题无来源，mei 批准后产生工单。12 道基础题应无失败题和越权结果。 |
| 增强评测 | 查看 `passed`、`unexpected_evidence`、`scope_or_version_errors` 和逐题 `rankings`。要求前五宏平均召回至少 90%、应拒题全对、无越权或过期片段，运行模式符合预期。 |
| 丢回执 | 先显示 `ready`，再显示 `delivered`，下游唯一记录数为 1。此演练不处理工作台数据库中的待发记录。 |
| 测试发现 | 纯标准库环境本轮发现 24 项，19 项通过，3 项 HTTP 测试和 2 项适配器测试因依赖缺失跳过。装齐 [扩展依赖](legacy-v2/requirements-extra.txt) 后重新运行，核实跳过项。 |

本轮离线增强评测采用 `bc-2026.12-v2` 的 14 道应答题与 8 道应拒题。原问答和增强预览的 Recall@1 均为 0.8929，增强预览的 Recall@5 为 1.0000，平均返回精度为 0.9048，应拒题 8/8 正确。不同 K 的覆盖率不能证明排序改善。脚本没有给生成草稿评分，结果也不代表客户数据表现。

按 [项目说明](legacy-v2/README.md) 配好两项本机模型变量后，可单独运行 `python -B evaluate_v2.py --local`。任何降级都会使本机模型评测失败。真实模型、客户登录、原件访问、外部数据库、下游平台和集群发布各有独立前提。具体实测范围见 [质量报告](quality-report.md)。

### 项目文件差异

按发布包内 `example-project/` 的相对路径逐文件比较，新增 7 个、修改 8 个、删除 0 个，其余 18 个内容一致。

- **新增检索和模型实验**　[retrieval.py](legacy-v2/app/retrieval.py)、[local_model.py](legacy-v2/app/local_model.py)、[evaluate_v2.py](legacy-v2/evaluate_v2.py)、[retrieval-v2.json](legacy-v2/datasets/retrieval-v2.json)、[test_enhanced.py](legacy-v2/tests/test_enhanced.py)。
- **新增投递演练**　[workflow.py](legacy-v2/app/workflow.py)、[test_workflow.py](legacy-v2/tests/test_workflow.py)。
- **修改应用和测试**　[api.py](legacy-v2/app/api.py)、[console.html](legacy-v2/app/console.html)、[core.py](legacy-v2/app/core.py)、[schema.sql](legacy-v2/app/schema.sql)、[test_api.py](legacy-v2/tests/test_api.py)。工作台 HTML 由本机 API 提供，使用前按项目说明启动服务。
- **修改运行说明和自动化**　[README.md](legacy-v2/README.md)、[.env.example](legacy-v2/.env.example)、[ci.yml](legacy-v2/.github/workflows/ci.yml)。工作流新增增强评测、投递演练和本机模型模块检查，实际运行需要将示例目录作为仓库根目录。

## V1　2026-12-28

首版交付离线手册、14 份工作模板和北辰制造知识与工单示例。示例包含 SQLite、按部门隔离的多轮摘录、反馈、审批、可选 HTTP 工作台和独立服务适配器。V1 发布包 `fde-production-guide.zip` 的 SHA-256 为 `5f9b815d26658e8787d6afc464362d2b745d35d29f51c0fc0104518fecd3d748`。该值用于辨认比较基线。

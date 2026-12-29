# 北辰制造 · 知识与工单 V2.0

在 Python 3.12 环境解压后进入 `example-project`。以下案例、用户与制度均为虚构。核心离线运行，实验控制台只应绑定本机。请勿录入真实资料。

| 运行层级 | 用什么运行 | 可以核对什么 |
|---|---|---|
| 离线基础版 | Python 标准库和 SQLite | 权限隔离、带引用的问答、双路稀疏检索、审批、发件箱、合成题回归 |
| 本地增强版 | 可选 FastAPI 工作台与同一台主机上的 Ollama | 本地语义向量、三路排名融合、草稿、故障降级与发布新版本后的复核 |
| 生产参考版 | 独立的 PostgreSQL / pgvector、Redis、模型适配实验及部署清单 | 向量持久化、行级权限、缓存、流式事件、发布步骤。真实客户接入需另行集成和验收 |

沿用 V1 数据库时，先停服并在受控位置做备份。重新启动后 `Desk.setup()` 会在原九张业务表外增加技术表 `outbox`。历史工单不补发事件。恢复 V1 时注意旧代码不会为新增工单维护发件箱，需要按时间窗口对账。

## 一分钟走通

```sh
python -B demo.py
python -B -m app.agent
python -B evaluate.py
python -B -m app.local_model
python -B evaluate_v2.py
python -B -m app.workflow
python -B -m unittest discover -s tests -v
```

- `demo.py` 初始化临时 SQLite 文件，财务员工 lin 提问“差旅报销需要哪些材料？”，得到“差旅报销需要发票、行程单和审批单。”和《差旅报销办法》v1 第 1 段。追问“那返程后何时提交？”应答十个工作日。销售员工 bo 问同一财务问题应收到空来源。lin 反馈后申请咨询，财务审核员 mei 确认才生成 1 号工单。退出清理临时库。
- `evaluate.py` 运行 12 条固定合成题，含 6 条可答、6 条应拒，后者含 3 条跨部门请求。预期 `recall_at_1=1.0`、`abstain_accuracy=1.0`、`acl_failures=0`，任一题失败则命令返回非零。P95 用最近秩法计入本地连接、检索和写入，不含 HTTP 或模型耗时。样本很少，不能外推到生产。
- `python -B -m app.agent` 演示一次工具选择后的执行。模型提议与用户点击是模拟输入。查看资料后，未确认的摘要返回 confirmation_required，确认后生成 pending 申请，另一位审核员批准后才有 ticket_id。可选函数 propose_with_model 接受配置好超时与凭证的 OpenAI 同步客户端，可能产生费用。它只提议调用，不执行审批。
- `app.local_model` 默认返回 mode=offline、最高分原文、候选证据和耗时。若已配置本机模型变量，它会使用本机模型。
- `evaluate_v2.py` 使用 22 条版本化的合成题。默认始终离线，验收失败则以非零状态退出。
- `app.workflow` 模拟确认回执丢失后重启，依次显示 ready、delivered 和下游唯一记录数 1。
- 纯标准库可跑 19 项测试。HTTP 三项与模拟适配器两项按依赖自动跳过，装全依赖后应显示 24 项通过。测试仅向临时的本机回环端口发送模拟 HTTP 请求，不需要已安装的模型。若 Windows 终端无法显示中文，先设置 `$env:PYTHONUTF8='1'` 并使用 UTF-8 终端。

## 开启本机界面

安装需要联网或内部镜像。以下为 PowerShell，在一个终端内依次执行。若系统仅有 `py`，可用 `py -3.12 -m venv .venv` 创建环境。

```powershell
python -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install -r requirements.txt
$env:JWT_SECRET = & $py -c "import secrets; print(secrets.token_hex(32))"
& $py -m app.issue lin
& $py -m app.issue bo
& $py -m app.issue mei
& $py -m uvicorn app.api:app --host 127.0.0.1 --port 8000 --no-access-log
```

macOS 或 Linux 使用下列命令。

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
export JWT_SECRET="$(python -c 'import secrets; print(secrets.token_hex(32))')"
python -m app.issue lin
python -m app.issue bo
python -m app.issue mei
python -m uvicorn app.api:app --host 127.0.0.1 --port 8000 --no-access-log
```

访问 [本机控制台](http://127.0.0.1:8000/)，按顺序复制刚输出的三枚实验令牌，分别切换身份。仅粘贴令牌本身。若令牌过期，按 Ctrl+C 停服，在同一终端重新签发并重启。默认库为当前目录下的 `beichen.db`，切换到新的 `DB_PATH` 后重启可隔离实验。直接运行 Python 时只读取进程环境，Compose 可加载 `.env`。

| 用户 | 租户与部门 | 可以验证的操作 |
|---|---|---|
| lin | beichen / finance | 查差旅制度、追问、反馈、申请工单、查看自己的申请 |
| mei | beichen / finance | 同上，另可发布本部门文档、审批他人申请、看部门统计 |
| bo | beichen / sales | 查客户拜访指引，无法取得财务文档、申请或会话 |

先用 lin 发起申请，再用 mei 核对摘要并批准。切回 lin 应显示工单编号。测试拒绝路径时新建第二项申请，拒绝后 `ticket_id` 为空。mei 可以用不同标题上传 UTF-8 文本，也可以用相同标题发布下一个版本。审核员自己的申请须由另一位同部门审核员处理，预置数据只有一位，故不建议用 mei 发起审批演练。若测试需要第二位审核员，可在隔离测试库插入新用户并在受控签发脚本的白名单同步登记。

## V2 实验一 · 权限边界内的混合检索

在工作台以 lin 登录，点“发送”建立会话，再点“增强检索预览”。前者是 V1 多轮摘录，后者只运行当前问题，不改变会话或反馈目标。清空身份后用 bo 重复操作，检查没有财务原文和标题。用 mei 更新同名文档，lin 再次预览时只应看到最新版。

1. `app/retrieval.py` 的 `visible` 只读取当前用户租户、部门、同标题最新版。预览最多接受 500 个当前片段，超量返回 409，避免偷偷裁掉末尾资料。普通问答仍走原有路径。
2. 每段正文按相邻双字切词。正文需命中至少两个不同的查询双字，只有一个双字时要求全中，且计数向量余弦分数至少 0.16。第一路对正文和标题做 BM25，k1=1.2，b=0.75，文档频率只来自可见片段。第二路按正文余弦排序。两路共享稀疏候选，标题单独命中不足以返回结果。
3. 配置本机模型且可见分段不超过 32 时，第三路把问题和所有可见原文一次性发送到本机编码器。语义向量按余弦相似度排序，分数至少 0.72 才入选。这个分支可以召回无词面重叠的内容。向量仅在当前请求使用。超过 32 段则降级为双路检索，较大集合应改用受权限控制的索引。
4. `fuse` 按 Reciprocal Rank Fusion 累加每一路的 1 / (60 + 名次)，名次从 1 开始。只出现在一路第一名的片段得 1/61，两路都排第二的片段得 2/62，后者会排得更高。没有入选的片段不计分。同分时按文档号降序、段号升序处理。
5. 返回至多五段证据，首条原文单独放在 answer。生成前和最终返回前复核用户归属与可见片段快照，发现变化返回 409。审计只写动作、首个命中文档编号和追踪标识等元数据。若无结果不调用生成器。生成草稿与原文分开，不能触发工具。

### 可选的本机模型

只在可信机器上使用虚构数据。先按 [Ollama 本地模式说明](https://docs.ollama.com/faq) 为 **Ollama 服务进程** 设置 `OLLAMA_NO_CLOUD=1` 并重启它。确认推理服务实际运行在 `127.0.0.1:11434`，已评估模型许可与机器资源。在允许联网下载模型的环境可事先执行下列命令，模型文件可能较大。

```sh
ollama pull embeddinggemma
ollama pull qwen2.5:1.5b
ollama list
```

在同一主机的应用终端设置环境。下方采用 PowerShell，Linux 或 macOS 将每行赋值改成 `export 变量名='值'`。模型名可以替换为当前机器已核验的本地名称。

```powershell
$env:FDE_EMBED_MODEL='embeddinggemma'
$env:FDE_CHAT_MODEL='qwen2.5:1.5b'
python -B -m app.local_model
python -B evaluate_v2.py --local
```

启用本机模式后需从同一终端重启工作台。两项都留空恢复离线。只配置一项会在启动时提醒补全。默认容器内部的回环地址不等于宿主机，不建议把这两个变量直接传给现有 Compose 服务。

`app/local_model.py` 在提交业务文本前调用 [POST /api/show](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/client.go#L454-L461) 核验模型，拒绝标记为远端的别名。随后调用 [embed](https://docs.ollama.com/api/embed) 并按需调用 [generate](https://docs.ollama.com/api/generate)。客户端禁止代理及重定向，网络操作超时为 10 秒。该检查仅是附加防护，服务自身是否转发仍需部署方验证。冷启动可能触发降级。草稿只接受正常结束的响应，依然需要人工逐项查证。

| mode | 如何处理 |
|---|---|
| offline | 未配置模型或无可用语料。查看有权使用的正文和问题重叠词 |
| local | 已取得本机向量，有候选才生成草稿。无候选时核对模型和阈值 |
| capacity_fallback | 可见片段过多，仅执行稀疏检索 |
| embedding_fallback | 检查服务端口、模型名、输出维度、数值与本地模型属性 |
| generation_fallback | 已完成语义检索，但生成异常或被截断，仅展示原文 |

### 看懂评测结果

题库 [datasets/retrieval-v2.json](datasets/retrieval-v2.json) 的版本为 bc-2026.12-v2。14 道有依据题含 3 道双证据问题，8 道应拒题包括 4 道部门边界、1 道退役条款和 3 道资料不足题。评测脚本只在新建临时库内载入冻结语料，不接收现有业务库路径。每条证据用“标题@版本#段号”标注，另用实际库中的文档号和片段号校验授权范围。

| 指标 | 离线样例 | 解释 |
|---|---:|---|
| baseline_macro_recall_at_1 | 0.8929 | 在同一题库上复用原 /ask 的首条命中 |
| macro_recall_at_1 | 0.8929 | 双路融合排序的第一条。三道双证据题最多各覆盖一半 |
| macro_recall_at_5 | 1.0000 | 各题前五候选内覆盖的标准片段比例，再对有依据问题求平均 |
| mrr_at_5 | 1.0000 | 每题首个正确片段名次的倒数，前五未命中算 0 |
| mean_returned_precision | 0.9048 | 每道有依据题的命中片段数除以实际返回片段数，再取平均。未返回算 0 |
| abstain_accuracy | 1.0000 | 8 道应拒题中正确拒答且无来源、无草稿的比例 |

第 R01 题虽然找全报销材料，仍混入培训费用和预付款来源。评审时应同时检查漏召与多召。前五覆盖率与首条覆盖率的差异来自候选数量，不能据此宣称排序提升。样本为合成回归集，不能推断客户生产质量。接入真实语料后应按部门、难度与来源划分独立盲测集，并冻结模型和文档版本。

CI 默认要求前五宏平均召回率至少 90%、应拒题全对、无越权或过期片段。使用 `--local` 时如果有任何模型降级，验收也会失败。此模式会对每题重新编码并按需生成草稿，等待时间可能较长。评测覆盖候选检索和拒答，不给生成文本打分。

## V2 实验二 · 处理回执丢失

`python -B -m app.workflow` 用两个独立的临时 SQLite 文件演示一次审批和两次投递。接收端第一次已保存事件，但模拟超时导致发送方没有收到回执。重启消费者后按同一事件号补发，下游用唯一键读回原回执。投递次数为二，下游记录为一。

- **同一事务**　`Desk.decide` 将审批、工单、outbox 事件与审计放在一次提交中。拒绝和重复批准不新增事件。任何一步失败都回滚。工作台显示的 approved 只表示本地审批完成。
- **领用与发送**　`dispatch_one` 为一条待投递记录分配 30 秒租约，提交后才调用接收端。接收端只得到事件号、工单号、租户和部门。租约过期后可由后继进程接管，旧进程迟到的结果不能覆盖新回执。
- **重试与对账**　只对约定的临时失败和无效回执重试，间隔依次为 2、4、8、16 秒。最多 5 次，耗尽则 parked。接收端须按 event_id 幂等。对账先查接收端，再由有权值班人决定是否补发。禁止擅自生成新事件号。
- **上线前的缺口**　演示脚本只处理临时库。API 会记录事件，但不默认启动常驻投递进程，也不会自动给企业平台发送消息。接入时需独立运行受控消费者，设置目标鉴权、短超时、积压与 parked 告警、数据保留期及人工处置审计。生产数据库还需考虑多消费者并发、租约和时间同步。

## HTTP 契约

访问 [OpenAPI JSON](http://127.0.0.1:8000/openapi.json)。API 以 UTF-8 JSON 交换数据，除健康检查、页面和契约外均需 `Authorization: Bearer <令牌>`。令牌 15 分钟有效，HS256 固定算法，校验签发方、受众、签发时间、过期时间及主体。身份、部门、角色以服务端用户表为准。不得把 JWT_SECRET 交给浏览器。

| 方法与路径 | 请求体 | 成功结果 |
|---|---|---|
| GET /health | 无 | 存储可读时 status 为 ok |
| GET /me | 无 | 仅返回当前用户的 id、tenant、dept、role |
| POST /documents | `{"title":"采购办法","text":"采购流程需要预算。"}` | document_id、title、version、chunks |
| POST /ask | `{"question":"差旅报销需要哪些材料？"}` | answer、sources、session_id、turn_id |
| POST /assist | `{"question":"差旅报销需要哪些材料？"}` | answer、sources、draft、mode、elapsed_ms。候选附带 quote，仅处理单题 |
| POST /feedback | `{"turn_id":1,"helpful":true}` | 覆盖本人该轮反馈 |
| POST /requests | `{"summary":"电子行程单是否可用","key":"case-01"}` | id、status。重复提交沿用原 key |
| GET /requests | 无 | 可见范围内最近 100 条申请 |
| POST /requests/1/approve | 无 | approved 和 ticket_id，替换为实际申请号 |
| POST /requests/1/reject | 无 | rejected 且 ticket_id 为空 |
| GET /metrics | 无 | 本部门累计动作计数，按动作名分组 |

追问须带上一轮的 `session_id`。以“那”“它”“这份”“还有”开头会限定到上一份仍有效的材料。普通问题独立检索。部门统计中的 feedback 是反馈提交次数，满意率要用 `feedback` 表的最终值。所有时间按 UTC 记录。请求日志与审计事件共享 `X-Trace-Id`，日志只输出路由模板、状态、耗时和追踪号，业务库保留申请摘要及发布的文本。

| 状态或现象 | 定位顺序 |
|---|---|
| 启动报密钥长度异常或 401 | 在同一终端生成至少 32 随机字节，重新签发和重启。确认未把密钥误作令牌 |
| 403 / 404 | 分别核对审核员角色、自审限制，以及会话、轮次、工单归属 |
| 409 | 工单先查原结果。预览则复核当前权限、版本与可见片段数量 |
| 422 | 核对字段与类型，标题最多 100 字、正文 20000 字且最多 500 段，问题 500 字、摘要 200 字、key 64 字 |
| 503 / 数据库只读 | 检查 DB_PATH 的父目录存在且可写，核对磁盘空间与 SQLite 文件锁 |
| 命中错误片段 | 先看来源版本、段号和问题重叠词，再补评测题。字符匹配会误判同词不同意图 |
| 工单状态未出现在 MCP 返回中 | 工具只查询当前用户可见的最近 100 条，核对主体、状态和申请号 |

## 对照代码

### V2 上游设计依据

2026-12-29 核对。下列源码为学习参考。本项目的标准库实现针对北辰制造案例独立编写，不运行外部仓库的建表脚本。

| 上游入口 | 读哪一段 | 本地实现及差异 |
|---|---|---|
| [pgvector-python 的混合检索示例](https://github.com/pgvector/pgvector-python/blob/b6eb8e0138d095741fd708b0113f2d68697d3651/examples/hybrid_search/rrf.py#L25-L49) | 两个候选集合按文档号合并，累加名次倒数 | retrieval.fuse 在授权片段上独立实现多路排序。上游英文全文检索换成中文字符二元组。参考 [RRF 公式](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion) |
| [Lucene 的 BM25Similarity](https://github.com/apache/lucene/blob/c99f0440fcd04d042fa9980f6fe64cbb8d3594a4/lucene/core/src/java/org/apache/lucene/search/similarities/BM25Similarity.java#L139-L141) | 文档频率如何影响逆文档频率 | sparse_rankings 以当前可见片段为统计单元，采用简化词频和长度归一化，不依赖 JVM |
| [Ollama 的 EmbedRequest](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L786-L825)、[ShowResponse](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L945-L960) 和 [GenerateResponse](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L1148-L1172) | 对齐批量向量、远程标记与流结束字段 | local_model.Ollama 对返回维度、数值、模型属性与结束原因分别核验。参看 [嵌入模型说明](https://docs.ollama.com/capabilities/embeddings) 和 [示例生成模型](https://ollama.com/library/qwen2.5:1.5b) |
| [AWS 事务发件箱设计](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) | 分离业务提交和消息交付，处理重复事件 | workflow.dispatch_one 用租约与接收端去重，模拟断点恢复。没有采用托管队列 |

### 原有模块

1. `app/schema.sql` 定义本地关系。用户和申请绑定租户及部门，会话再限定具体用户。问题和回答不落库，轮次保留引用。历史版本仍保存在 SQLite 中，检索仅接受同名最新版。
2. `app/core.py` 清洗、按句切分、建立字符二元组计数向量。SQL 先限制候选范围，再按余弦分数取首段。重叠词和 0.16 阈值均为示例启发式。无证据时拒答。申请、审批、工单写入和审计共享短事务，以幂等键和唯一约束防重。
3. `app/issue.py` 仅本地签发。生产接入企业身份提供方并实施密钥轮换、离职撤权与审计。不要开放自签接口。`app/api.py` 和 `app/console.html` 负责本机 HTTP 演示。
4. `tests/test_core.py` 覆盖越权、历史版本、并发审批与回滚边界。`tests/test_api.py` 通过 HTTPX ASGI 传输调用真实应用，覆盖认证与契约。`tests/test_adapters.py` 用模拟对象验证缓存隔离及流中断。
5. 示例一次串行写入、在授权范围内顺序评分，适合小样本。大规模场景先把事务数据迁入服务型数据库，再引入队列、索引、负载均衡、限流、备份、告警、外部工单查询对账和审批超时。多副本不能共享本示例的 SQLite 文件。

## 可选实验

在已激活的环境里执行。PowerShell 未激活环境时将 `python` 换成 `& $py`。

```sh
python -m pip install -r requirements-extra.txt
python -B -m unittest discover -s tests -v
python -B -m app.mcp_demo
```

**MCP 只读工单工具**　`app/mcp_demo.py` 初始化临时库并完成一次审批，随后通过 stdio 拉起 `app/mcp_server.py`。调用 `ticket_status` 返回 `{'status': 'approved', 'ticket_id': 1}`。子进程按父进程指定的演示身份查询，模型无法传入身份字段。请从项目目录用同一个虚拟环境执行。实际部署需由受信任服务绑定身份并限制工具权限。

**PostgreSQL 向量检索与流式草稿**　下面的可选命令会写入外部数据库、调用付费模型，并把示例问题、资料及证据发送到所配置的服务。仅在独立实验环境获得授权后执行。

1. 准备 PostgreSQL 与 pgvector、Redis 和支持 Responses API 的模型账号。由数据库管理员创建受限登录角色 `beichen_app`，不授予超级用户、表所有权或 BYPASSRLS。使用迁移角色在空实验库执行一次 `psql -v ON_ERROR_STOP=1 -f infra/postgres.sql`，先用 PostgreSQL 标准连接变量指定目标库并核实当前库。
2. 将只含受限角色的连接地址写入进程变量 `DATABASE_URL`。设置 `REDIS_URL`、`OPENAI_API_KEY`、`EMBED_MODEL` 和 `CHAT_MODEL`。嵌入模型需支持 dimensions 参数和 1536 维。使用服务提供方要求的 TLS 校验。示例直接锁定依赖，投入使用前需再锁定经安全审查的间接依赖和容器摘要。
3. 运行 `python -B -m app.integrations`。它将两段示例写入 `rag_chunks`，检索至多三段，打印授权来源和模型草稿。没有候选则跳过生成。演示租户固定，集成时必须从已认证身份生成范围。向量表独立于 HTTP 业务表，运行适配器不会切换本地 API 的检索方式。
4. `app/integrations.py` 使用 TaskGroup 和 4 路信号量处理分段。Redis 向量保留 180 秒。超时或限流仅在嵌入阶段做有限重试。模型流缺失完成事件时丢弃草稿。相同标题版本视为不可变，修改内容须增大版本号。余弦距离阈值 0.50 需重新标定。严禁让未经验证的生成内容自动触发写操作。

## 容器与流水线

**Docker Compose**　在项目目录注入 JWT_SECRET 后运行以下命令。端口只映射本机，首次构建需访问镜像与依赖仓库。数据卷保存演示库。

```sh
docker compose up -d --build --wait
docker compose exec api python -m app.issue lin
docker compose exec api python -m app.issue mei
docker compose logs --tail 40 api
docker compose down
```

**Kubernetes**　准备隔离的 `lab` 命名空间、可用默认存储类、支持本地文件锁的卷和 `beichen-auth` Secret，键为 JWT_SECRET。将构建的 `beichen-api:lab` 加载到实验节点或替换成节点可拉取的唯一镜像。确认 kubectl 当前上下文后执行。单副本 Recreate 更新有停机时间，Service 不对公网开放。

```sh
kubectl -n lab apply -f infra/k8s.yaml
kubectl -n lab rollout status deployment/beichen-api --timeout=120s
kubectl -n lab exec deployment/beichen-api -- python -m app.issue lin
kubectl -n lab port-forward service/beichen-api 8000:8000
```

若 Pod 未就绪，先看 `kubectl -n lab describe deployment beichen-api`、PVC 与 Pod 事件，确认 Secret、卷权限和镜像可用。存在旧修订且数据结构兼容时，用 `kubectl -n lab rollout undo deployment/beichen-api` 并重新验证健康检查、两种身份的检索和审批。镜像回滚不会恢复数据，数据库应先备份并验证恢复。

**GitHub Actions**　以本目录为仓库根，`.github/workflows/ci.yml` 在提交或合并请求时运行演练、评测、测试和容器健康检查。在默认分支手动启动工作流还会发布通过测试的镜像并部署到 lab。先建立受保护的 GitHub 环境 lab，配置必需审核与仅限该命名空间的短期凭证 `KUBE_CONFIG_DATA`（kubeconfig 的 Base64），确保运行器能访问集群，节点有 GHCR 拉取权限，且服务端已配置独立的 beichen-auth。未完成这些前置条件时只运行普通提交验证。

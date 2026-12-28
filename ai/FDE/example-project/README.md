# 北辰制造 · 知识与工单

在 Python 3.12 环境解压后进入 `example-project`。以下案例、用户与制度均为虚构。核心离线运行，实验控制台只应绑定本机。请勿录入真实资料。

## 一分钟走通

```sh
python -B demo.py
python -B -m app.agent
python -B evaluate.py
python -B -m unittest discover -s tests -v
```

- `demo.py` 初始化临时 SQLite 文件，财务员工 lin 提问“差旅报销需要哪些材料？”，得到“差旅报销需要发票、行程单和审批单。”和《差旅报销办法》v1 第 1 段。追问“那返程后何时提交？”应答十个工作日。销售员工 bo 问同一财务问题应收到空来源。lin 反馈后申请咨询，财务审核员 mei 确认才生成 1 号工单。退出清理临时库。
- `evaluate.py` 运行 12 条固定合成题，含 6 条可答、6 条应拒，后者含 3 条跨部门请求。预期 `recall_at_1=1.0`、`abstain_accuracy=1.0`、`acl_failures=0`，任一题失败则命令返回非零。P95 用最近秩法计入本地连接、检索和写入，不含 HTTP 或模型耗时。样本很少，不能外推到生产。
- `python -B -m app.agent` 演示一次工具选择后的执行。模型提议与用户点击是模拟输入。查看资料后，未确认的摘要返回 confirmation_required，确认后生成 pending 申请，另一位审核员批准后才有 ticket_id。可选函数 propose_with_model 接受配置好超时与凭证的 OpenAI 同步客户端，可能产生费用。它只提议调用，不执行审批。
- 纯标准库可跑 8 项核心测试。HTTP 两项与模拟适配器两项按依赖自动跳过，装全依赖后应显示 12 项通过。各用例使用独立临时目录。若 Windows 终端无法显示中文，先设置 `$env:PYTHONUTF8='1'` 并使用 UTF-8 终端。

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

## HTTP 契约

访问 [OpenAPI JSON](http://127.0.0.1:8000/openapi.json)。API 以 UTF-8 JSON 交换数据，除健康检查、页面和契约外均需 `Authorization: Bearer <令牌>`。令牌 15 分钟有效，HS256 固定算法，校验签发方、受众、签发时间、过期时间及主体。身份、部门、角色以服务端用户表为准。不得把 JWT_SECRET 交给浏览器。

| 方法与路径 | 请求体 | 成功结果 |
|---|---|---|
| GET /health | 无 | 存储可读时 status 为 ok |
| GET /me | 无 | 仅返回当前用户的 id、tenant、dept、role |
| POST /documents | `{"title":"采购办法","text":"采购流程需要预算。"}` | document_id、title、version、chunks |
| POST /ask | `{"question":"差旅报销需要哪些材料？"}` | answer、sources、session_id、turn_id |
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
| 409 | 同一 key 对应不同摘要，或试图反转已完成的决定。先查询原结果 |
| 422 | 核对字段与类型，标题最多 100 字、正文 20000 字且最多 500 段，问题 500 字、摘要 200 字、key 64 字 |
| 503 / 数据库只读 | 检查 DB_PATH 的父目录存在且可写，核对磁盘空间与 SQLite 文件锁 |
| 命中错误片段 | 先看来源版本、段号和问题重叠词，再补评测题。字符匹配会误判同词不同意图 |
| 工单状态未出现在 MCP 返回中 | 工具只查询当前用户可见的最近 100 条，核对主体、状态和申请号 |

## 对照代码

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

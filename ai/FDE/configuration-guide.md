# V3.0 配置字典与变更方法

## 先了解配置的生效位置

启动前在 `FDE/example-project` 运行 `python scripts/manage.py init`。它按 `.env.example` 生成 `.env`。该文件由 Compose 读取，充当变量替换来源。只有 `compose.yaml` 中映射过的变量才进入对应服务。直接启动 Python 时，要给进程显式提供变量。命令行环境中同名变量可能覆盖文件值，切换部署前检查终端或 CI 注入的变量名。

```sh
python scripts/manage.py config
docker compose config -q
docker compose config --services
```

第一条检查最终展开后的服务、密钥范围和模型前提，后两条检查 Compose 语法及启用的服务。不要把完整 `docker compose config`、容器环境、密码或 JWT 发到工单、终端录屏及公共日志。若密钥含 `$` 等插值字符，在 Compose 的 `.env` 中使用单引号字面量，并按实际部署方式测试。自动生成的密码使用十六进制，不含需要转义的字符。

## 部署与初始身份

| 变量 | 默认值或来源 | 用法和变更影响 |
|---|---|---|
| `COMPOSE_PROJECT_NAME` | 开发为 beichen-v3-dev | 决定网络和卷前缀。测试与生产使用不同项目前缀，避免共享数据库 |
| `COMPOSE_PROFILES` | 空 | 可选 `ollama`、`monitoring`，两者同时启用用英文逗号分隔 |
| `APP_ENV` | development | 另可选 test、production。生产禁止纯摘录模式，测试模式只对隔离联调使用 |
| `WEB_PORT` | 8080 | 网关仅发布到 127.0.0.1，测试默认 18080 |
| `POSTGRES_DB` | beichen | 应用库名。管理脚本要求小写字母开头，后续可含小写字母、下划线和数字，最多 48 位 |
| `POSTGRES_PASSWORD` | 随机 | postgres 超级用户密码，仅给数据库和迁移进程。修改已有库须在数据库端安全轮换，单改文件无法重置卷中的密码 |
| `APP_DB_PASSWORD` | 随机 | 映射到应用的 `PGPASSWORD`。迁移会把它设置到集群角色 `beichen_app`，变更时暂停写入并同步重启业务进程 |
| `REDIS_PASSWORD` | 随机 | 使用 32 位及以上字母、数字、下划线或连字符。修改后一起重建 redis、api 和 worker |
| `JWT_SECRET` | 随机 | 仅注入 API，最少 32 字符。轮换后旧令牌失效 |
| `ADMIN_TENANT` | beichen | 初始化管理员所属租户。用户名固定 `admin`。改成新租户会触发新租户的初始化 |
| `ADMIN_DEPARTMENT` | finance | 管理员所属部门。租户、部门和用户名遵守 3～40 位小写字母、数字、下划线、连字符约束 |
| `ADMIN_PASSWORD` | 随机 | 仅迁移时初始化管理员，已有用户不会被覆盖。部署检查建议保持生成的 64 位值 |
| `GRAFANA_PORT` | 3000 | 测试为 13000，仅监控 profile 发布，回环绑定 |
| `GRAFANA_ADMIN_PASSWORD` | 随机 | 与应用管理员密码分离，至少 24 个字符。已有 Grafana 卷须在 Grafana 内改密 |
| `BEICHEN_IMAGE` | 仅发布覆盖文件 | 与 `compose.release.yaml` 配合使用，填入已审核的后端镜像仓库及 SHA-256 摘要 |

六个生成值各取 32 字节系统随机数并编码成 64 个十六进制字符。脚本以排他方式创建文件，在 Unix 上权限为 0600。Windows 部署需单独检查文件夹 ACL。`.gitignore` 与 `.dockerignore` 只能减少误提交风险，不能限制本机 Docker 管理员查看容器环境。生产环境宜由密钥管理系统在部署时注入，隔离只读运维与 Docker 控制权限。

## 模型、质量与费用

| 变量 | 默认值或格式 | 现场核对 |
|---|---|---|
| `MODEL_PROVIDER` | extractive | 纯检索用于教学和测试。生产选择 openai 兼容协议或 ollama 原生协议 |
| `MODEL_BASE_URL` | 空 | OpenAI 兼容端点通常以 `/v1` 结尾，Ollama 使用服务根地址。地址不得含用户名、密码、查询参数或片段 |
| `MODEL_API_KEY` | 空 | OpenAI 服务凭据。生产管理脚本要求 openai 模式显式配置，Ollama 本机演练留空 |
| `CHAT_MODEL` | 空 | 目标服务上实际可用的对话模型名，升级时固定版本、费用与退回版本 |
| `EMBED_MODEL` | 空 | 目标服务支持的编码模型名，与对话模型独立 |
| `EMBED_DIM` | 768 | 允许 1～16000，必须等于实际输出向量长度。错误维度会导致编码失败 |
| `VECTOR_INDEX` | exact | 默认精确检索。使用 1～2000 维向量时，可先在已有数据库运行 `docker compose run --rm migrate python -m backend.vector_index`，验证召回后再改为 hnsw 并重建业务进程 |
| `EMBED_BASE_URL` | 空 | 默认复用聊天端点。独立端点仍应使用同一种 provider 协议 |
| `EMBED_API_KEY` | 空 | 同端点可回退到模型主凭据，换端点时按独立凭据配置 |
| `MODEL_TIMEOUT` | 45 | 单次模型请求时间预算，单位秒，范围 1～180。生成和检索涉及多次调用，整条链路的时长需单独观察 |
| `RAG_MIN_SCORE` | 0.55 | 向量候选的余弦相似度下限，允许 0～1。用本租户的有据、无据、跨部门问题分别校准 |
| `RERANK_MODEL` | 空 | 空值关闭远端重排。启用前验证候选内容允许发往该服务 |
| `RERANK_URL` | 空 | 配置重排模型时提供完整的 Cohere v2 兼容地址，含接口路径 |
| `RERANK_API_KEY` | 空 | 使用重排服务独立凭据，避免跨供应商复用模型主密钥 |
| `CHAT_INPUT_PRICE` | 0 | 每一百万输入 Token 的人民币价格，按实际合同及币种换算 |
| `CHAT_OUTPUT_PRICE` | 0 | 每一百万输出 Token 的人民币价格。两项为零只代表未配置估价 |

若一轮对话有 1,200 个输入 Token、300 个输出 Token，假设单价分别为每百万 8 元和 24 元，则本轮估价为 `(1200 × 8 + 300 × 24) / 1000000 = 0.0168` 元。输入输出数量依赖上游是否提供用量。本口径不含向量化、重排、失败重试、缓存优惠、GPU、存储及网络费用。记账仍应与供应商账单核对。

## 外部工单及凭据

| 变量 | 默认值 | 约定 |
|---|---|---|
| `WEBHOOK_URL` | 空 | 未启用时保留本地批准和禁用标记。启用后仅填经授权的 HTTPS 接收地址。测试环境允许受控的本机回环 HTTP |
| `WEBHOOK_TOKEN` | 空 | 仅注入 worker。启用时提供至少 16 个字符的高熵服务凭据，使用 Bearer 认证 |
| `SMOKE_TENANT`、`SMOKE_USERNAME`、`SMOKE_PASSWORD` | 脚本进程变量 | 可指定专用验收账号，默认使用首次配置的管理员。不会映射到服务容器 |

外部接收方应以 `Idempotency-Key` 请求头和正文里的 `event_id` 识别同一事件。Worker 发送租户、部门、申请号和事件号。接收端应先提交业务记录与唯一事件号，再返回成功状态和 JSON 回执，例如 `{"receipt":"ERP-20261229-0087"}`。回执必须是非空字符串，最长 120 字符。网络超时后重投相同事件时，接收方应返回原回执。正式接入前用隔离下游模拟“已入账但响应中断”，核实唯一业务记录后再开放外发。

## 脱离 Compose 时核对的映射

| 进程 | 必需的连接变量 | 身份与作用 |
|---|---|---|
| 迁移 | `PGHOST=db`、`PGPORT=5432`、`PGDATABASE`、`PGUSER=beichen_app`、`PGPASSWORD`、`POSTGRES_USER=postgres`、`POSTGRES_PASSWORD` | 使用高权限身份处理建表和授权，同时使用目标应用密码初始化受限角色 |
| API 和消费者 | 完整的 `PG*` 应用变量，另有 `REDIS_HOST=redis`、`REDIS_PORT=6379`、`REDIS_PASSWORD` | 不持有数据库超级用户密码。应用请求和文档处理使用数据库事务限定租户与部门 |
| 网关 | `deploy/nginx.conf` | 在容器网通过服务名 `api:8000` 访问后端，禁止对外暴露内部指标 |
| 监控 | `monitoring/prometheus.yml` | 在 app 网络直接拉取 `/internal/metrics`，Grafana 数据源使用 `http://prometheus:9090` |

表中的 db 和 redis 是 Compose 服务名。在宿主机运行 Python 时，应替换为实际可访问的主机地址。默认 Compose 没有对宿主机暴露 PostgreSQL 和 Redis 端口。当前配置面向同一主机的隔离网络。跨主机接入托管数据库和缓存时，应先补齐经过验证的加密与身份校验、连接策略和专网路由。

## 两次容易出错的配置变更

**更换向量模型。** 先冻结题库，记录当前端点、模型、维度、引用和拒答指标。在独立环境验证新模型的维度与中文效果，用可信原件重新发布文档。在切换 API 与 worker 后持续检查索引失败、无匹配和跨部门结果。若回退模型，核对可用文档版本与索引指纹能否匹配。

**轮换应用数据库密码。** 在维护窗口暂停入口、API 与消费者，做好备份并确认超级用户凭据。安全更新 `APP_DB_PASSWORD`，运行 `python scripts/manage.py migrate`，确认退出成功后运行 `python scripts/manage.py start`，再执行健康检查与登录测试。应用角色在 PostgreSQL 集群内共享，不能让共享集群的另一套环境用不同口令同时重设该角色。

更多依据见 [Docker Compose 变量替换规则](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)、[PostgreSQL 容器初始化](https://hub.docker.com/_/postgres)、[Redis 安全说明](https://redis.io/docs/latest/operate/oss_and_stack/management/security/) 和 [pgvector 源码及配置](https://github.com/pgvector/pgvector)。

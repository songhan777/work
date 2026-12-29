# 北辰制造 V3.0 单机部署与恢复

## 一次走通最小环境

进入 `FDE/example-project`，在该目录运行下文命令。推荐在独立主机、受控账号和空项目目录先验收。需要支持 Linux 容器的 Docker Engine、Compose 插件以及宿主机 Python 3.12。脚本只用标准库。Windows 可将 `python` 改为 `py -3.12`。macOS 和 Linux 可改为 `python3.12`。

```sh
docker version
docker compose version
python scripts/manage.py init
python scripts/manage.py config
docker compose up -d --build
docker compose ps -a
python scripts/manage.py healthcheck
python scripts/manage.py smoke-test
```

第一次运行 `init` 会生成六个不同的随机密钥或密码，保存在 `.env`，已有文件不会覆盖。初始租户为 `beichen`，管理员为 `admin`，从本机权限受控的 `.env` 读取 `ADMIN_PASSWORD`。访问 `http://127.0.0.1:8080/`。默认开发配置用 PostgreSQL、Redis 和后台消费者处理真实业务数据，检索后返回原文。需要生成答案时继续完成模型接入。

如果希望启动命令等待所有服务，可用 `python scripts/manage.py start` 替代 `docker compose up -d --build`。脚本先检查展开后的配置，执行同一条构建与启动命令，再最多等待 240 秒检查容器和两个 HTTP 探针。首次构建、下载镜像的时间另计。启动后若直接运行 `healthcheck` 遇到 starting，先检查日志并等待探针完成。

| 环境 | 首次生成配置 | Compose 项目名 | 工作台 | 适用范围 |
|---|---|---|---|---|
| 开发 | `python scripts/manage.py init` | beichen-v3-dev | 8080 | 无需模型和外部服务密钥，验证存储、上传、权限、检索和工单 |
| 测试 | `python scripts/manage.py init --mode test` | beichen-v3-test | 18080 | 专供合成数据、自动化写入和备份恢复演练 |
| 单机生产 | `python scripts/manage.py init --mode production` | beichen-v3-prod | 8080 | 补齐真实模型、准入策略和 HTTPS 入口后运行 |

每种环境用单独的项目副本和密钥。不同的项目名会产生不同的容器、网络和卷。开发与生产若在同一台机器同时运行，应修改其中一套的 `WEB_PORT` 及 `GRAFANA_PORT`。项目名发生变化时数据库会看起来像刚初始化，先检查卷和项目名，再考虑恢复。不要对存有业务数据的项目执行带 `-v` 的拆除命令。

## 启动顺序与故障边界

| 服务 | 职责与网络 | 放行条件 |
|---|---|---|
| db | PostgreSQL 17 与 pgvector，位于隔离的 storage 网络 | `pg_isready` 通过，数据目录为 `/var/lib/postgresql/data` |
| redis | 缓存、令牌、计数、短时唤醒和心跳，仅在 storage 网络 | 使用密码执行 `PING` 得到 PONG |
| migrate | 使用迁移身份安装扩展、创建受限角色、校验 SQL 摘要并初始化管理员 | 执行成功后退出，`Exited (0)` 为正常结果 |
| api | 非 root 的 FastAPI，接入 storage 和 app 网络 | `/api/ready` 就绪 |
| worker | 持久任务消费者，处理文档索引和审批事件 | `python -m backend.worker --check` 检查 Redis 心跳 |
| web | 非 root Nginx，通过只读挂载提供工作台，同源转发 `/api/` | 网关到 API 的就绪探针成功 |

数据库和 Redis 的就绪检查先于业务服务。两个业务进程必须等迁移成功，网关再等 API。Compose 的启动条件只管依赖顺序。运行中若进程没有退出而探针一直失败，`unless-stopped` 不会主动修复卡死的服务。值班人员需结合日志、指标、磁盘和请求链路判断。

API 和消费者使用同一个 Dockerfile、相同后端源码和不同启动命令。容器文件系统只读，临时目录有容量上限。后端每个进程默认最多 10 个数据库连接，扩容前计算所有实例的连接数并为迁移、备份和运维留出余量。多个消费者共用一个 Redis 心跳键，单个实例异常可能被其他健康实例掩盖。按容器告警和检查积压同样重要。

## 接入云模型或本机 Ollama

### 方案一　OpenAI 兼容服务

在 `.env` 设置 `MODEL_PROVIDER=openai`，将 `MODEL_BASE_URL` 设为实际的 HTTPS 兼容端点，通常以 `/v1` 结尾。填写 `MODEL_API_KEY`、`CHAT_MODEL`、`EMBED_MODEL`、`EMBED_DIM` 和计费单价。如果编码由独立端点提供，同步配置 `EMBED_BASE_URL` 和 `EMBED_API_KEY`。不要把令牌、查询参数或凭据拼在地址中。

```sh
python scripts/manage.py config
python scripts/manage.py start
python scripts/manage.py smoke-test
```

登录工作台后手动验证模型，上传一份新建的合成制度，等待索引完成后提问并检查引用、模型标识、耗时及用量。模型探针、上传时的向量化和生成请求均可能产生费用。服务健康检查不会主动调用收费模型。未经数据和费用授权不要发送客户原文。

### 方案二　Compose 内置 Ollama

先评估模型许可、中文效果、镜像和权重磁盘占用、主机内存及出口策略。示例使用 CPU 配置。模型名仅用于演示操作，首次拉取会联网。先在受控环境拉取并复查权重，再开放业务入口。

```sh
docker compose --profile ollama up -d ollama
docker compose --profile ollama exec ollama ollama pull qwen2.5:1.5b
docker compose --profile ollama exec ollama ollama pull nomic-embed-text
docker compose --profile ollama exec ollama ollama list
```

若当前 Compose 版本在未设置 profile 时找不到服务，先把 `COMPOSE_PROFILES=ollama` 写入 `.env`。上面的编码模型默认输出 768 维，仍应以目标服务实际返回为准。将如下项目写入已有配置并保留其他随机凭据。

```dotenv
COMPOSE_PROFILES=ollama
MODEL_PROVIDER=ollama
MODEL_BASE_URL=http://ollama:11434
MODEL_API_KEY=
CHAT_MODEL=qwen2.5:1.5b
EMBED_MODEL=nomic-embed-text
EMBED_DIM=768
```

运行 `python scripts/manage.py start` 后检查模型连接，再用新上传文档验证完整链路。容器内 `127.0.0.1` 指向各自的容器。使用 Compose 服务名可避免误连。示例禁止 Ollama 云功能，不向宿主机发布模型端口。联网下载和运行隔离是两个阶段，严格离线部署还需从主机网络层执行出口白名单。

切换编码服务、模型或维度后，需要用可信原件重新发布文档，等待新版本索引成功。历史片段不自动重算。若业务数据必须可复现，请在受控存储保存原件与版本，配合数据库快照备份。当前实现索引完成后会清除上传的临时二进制载荷。

## 入口、容量与观测

`deploy/nginx.conf` 只放行工作台静态文件和 `/api/`，保留路径前缀，阻断 `/internal`。SSE 关闭代理缓冲和自动重试，读超时为 300 秒。网关限制请求体为 6 MiB，为应用 5 MiB 文件上限留出表单开销。登录按连接来源限制为每分钟 20 次，允许 12 次突发。后端另有账号级限流。

默认只有回环地址能访问工作台和可选 Grafana。对外服务时在同一宿主机的组织网关终止 TLS，将请求转到 `127.0.0.1:8080`，配置域名白名单、身份准入、证书续期和 SSE 透传。外层网关应按真实来源限流。内层若只看到同一个代理地址，会共享一份登录额度。按真实拓扑配置可信代理范围，禁止直接信任任意客户端传来的转发头。未具备证书及访问控制前保留回环绑定。

建议先为核心服务预留 4 核、8 GiB 可用内存与独立持久化磁盘，使用本机模型时按权重、上下文和并发另算。这个容量用于首次压测，不能充当承诺吞吐。Compose 中为数据库设置 2 GiB 内存上限、Redis 384 MiB，API 与 Worker 各 1 GiB，Ollama 8 GiB。限额超过物理容量时存在资源争抢。容器日志按单文件约 10 MiB、最多四份轮换。

监控可在 `.env` 设置 `COMPOSE_PROFILES=monitoring`，同时启用本机模型时使用 `COMPOSE_PROFILES=ollama,monitoring`。执行启动命令后，访问 `http://127.0.0.1:3000/`，使用 `admin` 和 `GRAFANA_ADMIN_PASSWORD`。查看“北辰制造”文件夹中的交付观察面板。Prometheus 每 15 秒拉取 `api:8000/internal/metrics`，保留时间上限七天、容量上限 2 GB。面板显示可达性、QPS、P95、5xx、消费者心跳、积压、模型错误和告警。采集或查询缺数据时检查目标状态，不要把空白视为零。

`monitoring/alerts.yml` 提供四条起始规则，覆盖采集失败、心跳延迟、队列积压和服务错误。告警会在本地计算。接入企业通知需另配 Alertmanager 或值班平台并进行一次送达演练。生产前用基线和服务目标修订阈值。

## 验收、排障与日常操作

```sh
docker compose ps -a
docker compose logs --tail 100 migrate
docker compose logs --tail 100 api worker
docker compose exec -T web nginx -t
docker compose exec -T worker python -m backend.worker --check
python scripts/manage.py healthcheck
python scripts/manage.py smoke-test
```

`smoke-test` 访问首页、检查匿名身份和内部指标隔离，随后以真实账号登录、读取身份、注销。它会产生登录审计记录，但不调用模型。轮换初始管理员后，可通过进程变量 `SMOKE_USERNAME`、`SMOKE_PASSWORD`、`SMOKE_TENANT` 指定专用验收账号。不要把密码写进命令历史。需暂停服务时运行 `python scripts/manage.py stop`，原卷保留。

| 现象 | 定位与处置 | 复核证据 |
|---|---|---|
| migrate 非零退出 | 查数据库是否可连接、角色及扩展权限、历史 SQL 摘要。备份后补充新的编号脚本，勿回改已应用脚本 | 迁移退出码 0，旧数据行数和约束复核通过 |
| 网关 502 或 504 | 查 API 探针、容器 DNS、上游超时和模型等待时间。确认 SSE 没被外层代理缓存 | 首事件和结束事件按序到达，终止后没有未核对的结果 |
| 413 或文档失败 | 核对上游体积限制、文件格式、是否含可提取文本、模型维度及消费者日志 | 新版本 ready，引用指向新文档 |
| Redis 重启后 401 | 临时登录键已清空，先检查 Redis 认证和内存，再重新登录 | 旧令牌无法复用，新令牌有效 |
| 批准后没有回执 | 对照事件状态、租约和下游事件号。未启用外发时检查 disabled，有歧义先对账 | 只出现一条业务记录，回执与审批事件一致 |
| 页面健康但答案退化 | 查 provider、模型探针和错误计数，确认索引与当前编码器匹配 | 同一盲测集的分组召回、拒答和越权结果 |

## 备份、旁库恢复与回退

```sh
python scripts/manage.py backup
```

脚本通过容器内 `pg_dump -Fc` 读取应用库，直接按字节写出 `backups/` 下的新文件，校验目录项并生成独立的 SHA-256 文件。可使用 `--directory` 指定受控目录。未完成的文件可能没有摘要。备份包含密码哈希、知识片段、审计和会话，需加密、异地保存并按保留期轮换。摘要只能发现内容变化，不能证明来源可信。不要导入来源未知的数据库转储。

恢复时准备使用相同 PostgreSQL 主版本和兼容 pgvector 的隔离环境。先初始化目标实例并运行迁移以创建 `beichen_app` 角色。备份不含集群级角色、外部原件、密钥、镜像、Grafana 卷或模型权重。将下面的文件名替换为脚本刚输出的路径，旁边须保留 `.sha256`。

```sh
python scripts/manage.py restore backups/实际备份名.dump beichen_recovery
```

脚本核验摘要并执行 `createdb`，已存在的库会直接拒绝。随后以单事务运行 `pg_restore`，输出用户、文档、片段、轮次行数和扩展版本。失败时保留新库以供排查，不会覆盖原库或自动切换流量。

切换前先停止入口和消费者，冻结新写入。对照原库与恢复库抽样核对用户、权限、知识版本、已批准事件和下游回执。确认待发送事件可重放后，再按维护流程调整 `POSTGRES_DB` 并重新启动。跨库切换应同时更换 `JWT_SECRET` 并使用隔离的空 Redis，避免旧登录态或缓存混用。若新库已接受写入，回退前先冻结并对账，不可直接丢弃新数据。演练记录应包括快照时间、最后有效写入、恢复用时和允许丢失窗口。

## 版本更新与 CI

1. 新版本上线前保留源码、静态前端、镜像摘要、配置版本和数据库快照。记录工单队列、待处理文档与正在执行的任务。
2. 在测试环境执行 `python scripts/check_ops.py`，校验三种环境、四种 profile 组合和发布覆盖文件。此命令只展开 Compose 配置，无需启动数据库。
3. 维护窗口执行 `docker compose stop web api worker`，确认写入静止后再生成最终备份。审阅 SQL，运行 `python scripts/manage.py migrate`。迁移使用事务锁与历史摘要，可重复检查。
4. 执行 `python scripts/manage.py start`，验证首页、身份、代表性权限、上传、问答、审批和报警。出现异常时先停止流量，再按数据库变更兼容性选择退回旧镜像或恢复到旁库。

`.github/workflows/ci.yml` 以 `example-project/` 为独立 Git 仓库根目录，在临时运行器执行依赖检查、单元测试、容器构建、网关与监控配置检查、浏览器联调和旁库恢复。仅在默认分支手动触发并勾选发布后，才申请写包权限，把本次已测试的 amd64 镜像推送至 GHCR。仓库管理员可为 `release` 环境添加审批规则。工作流不自动写入客户服务器。

如使用已发布的镜像，把与镜像同一提交的前端文件和配置分发到目标主机，用凭据助手登录受控仓库，把 `BEICHEN_IMAGE` 设为记录的完整镜像引用和 `@sha256` 摘要。运行以下命令，避免在客户服务器重新编译。发布模式下更新也需带上两个文件，直接执行默认 `start` 会切回源码构建。

```sh
docker compose -f compose.yaml -f compose.release.yaml config -q
python scripts/manage.py --release config
python scripts/manage.py --release start
python scripts/manage.py --release healthcheck
python scripts/manage.py --release smoke-test
```

发布模式的维护窗口使用 `python scripts/manage.py --release migrate`。脚本验证 API、消费者和迁移进程引用同一镜像摘要。启动时用 `--no-build` 禁止回退到本地构建。回退到上一个发布版本时同步恢复前端和配置，检查数据库向后兼容性，再将 `BEICHEN_IMAGE` 改为上一版本的摘要。

## 可核查的资料

[Compose 依赖与启动顺序](https://docs.docker.com/compose/how-tos/startup-order/)、[服务配置](https://docs.docker.com/reference/compose-file/services/)、[Nginx 非特权镜像](https://github.com/nginx/docker-nginx-unprivileged)、[反向代理与缓冲](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)、[PostgreSQL 17 SQL 转储](https://www.postgresql.org/docs/17/backup-dump.html)、[pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html)、[Ollama 容器运行](https://docs.ollama.com/docker)、[Prometheus 工具](https://prometheus.io/docs/prometheus/latest/command-line/promtool/)、[Grafana 容器配置](https://grafana.com/docs/grafana/latest/setup-grafana/configure-docker/) 与 [GitHub Actions 发布镜像](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images)。

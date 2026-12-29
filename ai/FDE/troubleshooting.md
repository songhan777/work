# 北辰制造 V3.0 值班排查与恢复手册

## 先判断影响范围

记录首次异常的 UTC 时间、入口、租户与部门代号、页面、响应状态、X-Trace-Id、最近一次上线或模型变更。工单故障另记申请编号和事件号，文档故障记版本号。事件记录用受控编号，避免把密码、凭证、问题原文和文档内容贴进群聊。

如果已经发现越权展示、未经确认的写入或重复建单，立即通过上层入口暂停相关业务，联系安全、业务和运维责任人，保留审计证据。若受影响的是外部投递，先隔离该出口，再核对在途事件。Worker 同时处理文档和工单，停机时两类任务都会积压。

| 现象 | 第一个检查点 | 再查什么 |
|---|---|---|
| 页面打不开、网关 502 或 504 | web 的端口和依赖状态 | API 就绪检查、NGINX 配置、外层负载均衡超时 |
| 登录 401、403、429 | 组织与账号、凭证状态、限流窗口 | Redis、账号 active 和 epoch、可信代理的来源地址 |
| 503 或数据库连接超时 | API 就绪状态、数据库与 Redis 健康 | 连接池等待、数据库锁、上游模型类型 |
| 上传成功但查不到 | 文档 queued、processing、failed 或 retired | Worker 心跳、解析限制、向量配置、当前部门 |
| 有答案但文不对题 | 引文版本、文本内容和可见范围 | 分段、向量命名空间、重排、相似度阈值 |
| 页面提示生成中断 | 确认是否收到 done 事件 | 可信模型端点、上游流结束标记、授权与文档变更 |
| 审批已通过但接收端未建单 | 单独查看下游投递状态 | outbox 租约、回执协议、接收端去重记录 |
| 部署后历史突然为空 | Compose 项目名、卷和数据库名 | 迁移版本、租户、登录用户、恢复库是否误切 |

## 基础诊断 · 五分钟内收集证据

下列命令在 `example-project` 内执行，默认使用 `compose.yaml`。部署采用 `compose.release.yaml` 时，涉及升级、重建、回退的命令应与实际发布流程保持一致。示例中的端口 8080 和库名 beichen 按实际配置调整。先运行只读检查，不要直接重启整套服务。

```bash
docker compose version
docker compose ps -a
docker compose port web 8080
docker compose logs --since 15m --tail 120 web api worker migrate
docker compose exec -T web nginx -t
python scripts/manage.py healthcheck
```

- 正常情况下 migrate 一次性完成后以退出码 0 结束。db、redis、api、worker 和 web 应为运行且健康。启用可选服务时检查器也会核对其健康状态。
- `/api/health` 检查应用是否响应，`/api/ready` 检查数据库读路径与 Redis PING。两者通过仍需独立检查 Worker 和模型。完整烟雾测试会执行一次登录与退出并生成审计事件。
- 日志中用 trace 对齐网关与 API。API 的 ms 统计到响应头，流式请求可能先返回 200，再在正文中返回错误。结合浏览器是否收到 done、日志 chat_aborted 以及模型错误计数判断。日志仅在受控终端查阅，向外提供前先脱敏。

```bash
curl --fail --silent --show-error http://127.0.0.1:8080/api/health
curl --fail --silent --show-error http://127.0.0.1:8080/api/ready
docker compose exec -T worker python -m backend.worker --check
```

Windows PowerShell 中若 curl 被映射为其他命令，可直接调用 curl.exe。web 只发布在宿主机回环地址。外网失败而上述请求成功时，再查客户侧域名、TLS 入口、路由和上层代理，保留内部服务边界。

## 启动失败与配置回退

1. 先执行 `python scripts/manage.py config`。补齐提示的变量并确认密钥互不复用。生产模式不接受 extractive。检查部署终端是否有同名环境变量覆盖 .env。不要把含密码的完整渲染配置输出到日志。
2. db 健康但 migrate 失败时，检查 pgvector 扩展、迁移角色权限和 schema_history。遇到历史摘要变化应取回原发布版本，结构修改新增编号迁移。禁止直接修改已执行脚本的摘要记录。
3. 确认已备份且进入变更窗口后，再使用本项目的启动脚本应用修复。它会运行 Compose 构建和启动并等待健康检查。仅执行 [docker compose restart](https://docs.docker.com/reference/cli/docker/compose/restart/) 不会使新的环境值生效。

```bash
python scripts/manage.py config
python scripts/manage.py start
python scripts/manage.py smoke-test
```

使用预构建镜像部署时，按发布记录将 BEICHEN_IMAGE 指向已核验且与数据库兼容的摘要，前端目录、网关配置和模型参数应同步回到匹配版本。确认迁移文件和数据库结构兼容后方可应用。正式镜像路径不要改用上述本地构建命令。

```bash
docker compose -f compose.yaml -f compose.release.yaml up -d --no-build
docker compose -f compose.yaml -f compose.release.yaml ps -a
python scripts/manage.py healthcheck
```

## PostgreSQL · 联通、连接池和版本

默认库名下的只读检查如下。第一条验证 PostgreSQL 是否接受连接，第二条用实际应用角色发起一条轻量查询。只有第一条成功时，优先排查应用密码、迁移结果、连接上限和访问控制。第三条进入 DBA 会话，执行紧随其后的诊断 SQL。非默认库名应替换最后的 beichen。

```bash
docker compose exec -T db pg_isready -U postgres -d beichen
docker compose exec -T api python -c "from backend import db; import psycopg; c=psycopg.connect(**db.options()); print(c.execute('SELECT current_user, current_database()').fetchone()); c.close()"
docker compose exec db psql -X -v ON_ERROR_STOP=1 -U postgres -d beichen
```

```sql
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT current_database(), now();
SELECT extversion FROM pg_extension WHERE extname = 'vector';
SELECT name, applied_at FROM schema_history ORDER BY name;
SHOW max_connections;
SELECT state, wait_event_type, count(*) AS sessions,
       max(now() - xact_start) AS oldest_transaction
FROM pg_stat_activity
WHERE datname = current_database() AND usename = 'beichen_app'
GROUP BY state, wait_event_type ORDER BY sessions DESC;
SELECT count(*) AS waiting_on_locks
FROM pg_stat_activity
WHERE datname = current_database() AND wait_event_type = 'Lock';
COMMIT;
```

运行 API 和 Worker 的各个进程分别建立连接池。当前单池最少 1、最多 10，借用等待 5 秒，单条数据库语句超时 30 秒，空闲事务超时 180 秒。先计算所有进程的最大连接需求并保留迁移及运维余量，避免故障期间盲目加副本。若上游检索或重排响应慢、事务时间变长，先降低非关键请求并核对模型延迟。出现锁等待时由 DBA 确认阻塞来源及业务影响，不要批量终止会话。

## Redis · 区分认证依赖与可降级缓存

以下命令通过容器内应用配置连接 Redis，不打印密码或缓存内容。第一条检查连通、内存使用与淘汰策略。第二条检查 Worker 心跳剩余有效期与唤醒信号数量。

```bash
docker compose exec -T api python -c "from backend.db import cache; r=cache(); print('ping',r.ping()); d=r.info('memory'); print({k:d.get(k) for k in ['used_memory_human','maxmemory_human','maxmemory_policy']})"
docker compose exec -T api python -c "from backend.db import cache; from backend.worker import PULSE,WAKE; r=cache(); print('pulse_ttl',r.ttl(PULSE),'wake_count',r.llen(WAKE))"
```

- PING 失败时查看 redis 和 api 的健康状态，确认 REDIS_PASSWORD 一致，检查 storage 网络及内存。连接或读写超时为 2 秒。若 Redis 认证状态不可查，受保护请求应失败。不要改成匿名放行。
- 此配置不持久化 Redis，重启后需要重新登录。向量缓存默认寿命 300 秒，缓存未命中或不可用时允许重新编码，可能导致额外费用。启动后的流量应分批恢复。
- Redis 默认上限 256 MiB，采用 [noeviction 策略](https://redis.io/docs/latest/develop/reference/eviction/)。内存用满可能表现为读操作正常但新写入报错。检查容器资源、请求峰值、过期键趋势和长文档入库批量。先降低并发，再评估扩容并预留进程开销。不要清空整个实例或改成随意淘汰登录键。
- 心跳每约 8 秒写一次，键寿命 40 秒，检查脚本要求年龄小于 36 秒。TTL 为负数时核对键是否失效。多个 Worker 共用心跳，仍需逐实例检查。唤醒列表为空不代表任务已处理完毕，工作量以 PostgreSQL 为准。

## 文档处理 · 排队、失败和检索缺失

进入上述 psql 会话执行以下查询。第一段按状态统计，第二段仅显示任务编号、版本、尝试次数及下一次可领取时间，第三段核对可用文档实际使用的向量空间。最后一段可能扫描大量片段，应在低峰期执行，超时则先缩小范围。不要贴出文档正文或向量值。

```sql
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT status, count(*) AS docs, min(created_at) AS oldest
FROM documents GROUP BY status;
SELECT id, version, status, attempts, available_at,
       available_at <= now() AS due
FROM documents
WHERE status IN ('queued','processing','failed')
ORDER BY available_at LIMIT 20;
SELECT c.embedding_model, vector_dims(c.embedding) AS dim, count(*) AS parts
FROM chunks c JOIN documents d ON d.id = c.document_id
WHERE d.status = 'ready'
GROUP BY c.embedding_model, vector_dims(c.embedding);
COMMIT;
```

1. queued 长期到期但没人领取时，检查 Worker 日志中的 poll_error、凭证和数据库锁。Worker 通过 PostgreSQL 抢占任务，Redis 仅加快唤醒。
2. processing 表示已领用。文档租约为 1800 秒，进程意外退出后可能需要等到租约过期。确认实例状态、编码批次和处理时间，避免手工更改 lease 造成重复处理。
3. failed 先按原文、格式、长度、编码模型类型排查。解析异常可直接终止，临时失败有重试上限。修复后使用经核准的原件以同标题重新上传，等待新版本 ready。不要直接把失败记录改为可用。
4. ready 但找不到时，从提问用户所在租户和部门核对标题与版本，再看分块后是否有完整条款。提问太短可以补充业务名词。核对 EMBED_MODEL、EMBED_DIM、EMBED_BASE_URL 和当前命名空间。切换编码端点、模型或维度后需重建知识向量并复测。保留原件和旧配置，不能仅改数据库里的版本标签。
5. retired 表示已撤下或被替代。根据已批准的原件重新发布，不直接复活旧记录。历史会话引用失效时应重新提问。

## 模型连接、慢响应与引用核查

先从 API 和 Worker 两侧查看非敏感配置。确认 provider、编码名称及维度一致。示例不输出端点、服务凭证或请求内容。使用内置 Ollama 时，可另执行第三条查看本机已安装模型。

```bash
docker compose exec -T api python -c "from backend.models import settings; c=settings(); print(c.provider,c.writer,c.encoder,c.dim,c.timeout,c.minimum,bool(c.reranker))"
docker compose exec -T worker python -c "from backend.models import settings; c=settings(); print(c.provider,c.encoder,c.dim)"
docker compose exec -T ollama ollama list
```

| 现象 | 核查与恢复 |
|---|---|
| API 和 Worker 都报连接失败 | 在受控配置中核对模型地址。容器内的 127.0.0.1 指向该容器本身。Compose 的 Ollama 通常使用 http://ollama:11434。OpenAI 兼容端点需包含服务要求的基础路径，如 /v1 |
| 能生成但向量失败 | 检查独立编码端点和 EMBED_API_KEY、返回向量维度、批次索引及上下文限制。第三方编码端点与对话端点不同时，不应复用聊天凭证 |
| 出现 429 或短暂熔断 | 区分网关和上游。应用登录上限每个租户账号每分钟 12 次，认证用户总请求每分钟 240 次，聊天每分钟 30 次。模型调用对部分临时失败只重试一次，连续失败后可能短暂熔断。等待约 20 秒，降低并发并核对配额 |
| HTTP 200 后仍报生成异常 | 观察是否有 SSE error、是否缺少 done、授权或文档版本是否变化。OpenAI 兼容服务须正确结束 SSE，Ollama 需返回结束记录。检查外层代理是否缓冲响应及客户端总超时 |
| 引用编号缺失、超出范围或内容与原文矛盾 | 先打开引文核对文档与版本，再回查检索候选。标记低质量样本，冻结模板、模型、题库和参数后复测。编号合法仍需验证事实支持 |
| 增加重排后全链路变慢 | 核对 RERANK_URL、服务配额和返回顺序。评审后可在隔离环境暂时停用 RERANK_MODEL 对照同题结果，比较延迟、召回和成本再决定是否回退 |

获得调用许可后，管理员在运行概览中确认一次模型连接测试。探测会使用合成样本，真实服务可能计费。原文摘录模式下无法证明模型服务可用。恢复后还应使用本部门已授权的验收题核对来源，并使用另一部门账号验证隔离。

## 工单投递 · 已批准但未送达

检查数据库的发件箱记录。以下查询只显示对账所需编号和状态，避免打印回执或工单摘要。按权限在受控会话中查看，向外沟通时仅提供双方约定的事件号。

```sql
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT state, count(*) AS events, min(created_at) AS oldest
FROM outbox GROUP BY state;
SELECT o.request_id, o.event_id, o.state, o.attempts, o.available_at,
       o.receipt IS NOT NULL AS has_receipt
FROM outbox o JOIN requests r ON r.id = o.request_id
WHERE r.status = 'approved'
  AND o.state IN ('ready','leased','parked')
ORDER BY o.available_at LIMIT 20;
COMMIT;
```

- disabled 表示批准时没有启用投递，legacy 表示历史记录。后续启用下游不会自动补发这两类记录。如需补发，先逐单确认业务授权和接收端状态。
- ready 表示等待，leased 表示已领取。单次投递租约 60 秒，通常最多尝试 5 次，临时失败前四次按 2、4、8、16 秒退避。Worker 退出后要等待过期租约重新可领。
- 检查接收端 HTTPS、WEBHOOK_TOKEN、认证状态、Idempotency-Key 以及返回的 JSON receipt。回执须为 1～120 字符的非空字符串。若对方已保存但回执丢失，按原事件号查询或由其返回原回执，不创建第二张申请。
- parked 应由值班人接管，先取得对方持久记录。已存在则核对业务号与回执，确认不存在且具备去重能力后，才可按批准的补偿流程使用同一事件号。当前工作台无任意重放按钮，禁止直接清空尝试次数或批量重置状态。
- delivered 表示发送端保存了回执。对重要业务还需核对下游最终流程结果。修复端点后应在测试接收器上验证重复事件只生成一个结果。

## 监控与告警

启用 monitoring 配置组时，Prometheus 每 15 秒从容器网络抓取 /internal/metrics。Grafana 默认发布在宿主机回环地址 3000 端口。在 Prometheus 数据源中分别运行以下表达式。

```promql
up{job="beichen"}
```

```promql
sum by (kind) (fde_queue_depth{job="beichen"})
```

```promql
sum by (route) (increase(fde_http_requests_total{job="beichen",status=~"5.."}[5m]))
```

```promql
histogram_quantile(0.95, sum by (le, route) (rate(fde_http_seconds_bucket{job="beichen"}[5m])))
```

默认规则覆盖指标端点不可达、Worker 心跳过旧、分类型队列超过 100 的持续积压、五分钟内至少五次服务端错误。Worker 心跳由独立线程写入，心跳正常也可能存在模型请求卡住或队列等待。响应头 P95 不能代表生成结束延迟。客户需要额外记录首字节与最后一个完成事件的时间，并监控模型错误及业务拒答。

Prometheus 可计算告警规则，向值班人员通知还需要配置通知接收服务和路由。参考 [Prometheus 告警规则](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)。切流前至少演练一次从异常到通知、确认和解除的完整过程。

## 回滚与恢复演练

回滚前由值班负责人冻结变更，记录代码版本、镜像摘要、数据库迁移、模型名称、索引版本、配置指纹和未送达事件数量。应用回退与数据恢复分开判断。仅应用异常且旧版本兼容当前结构时，优先按原发布流程切回已验证的代码和配置，保留业务记录。

数据损坏或迁移不兼容时，不在原库执行覆盖恢复。先隔离真实下游和业务写入口，暂停 API 与 Worker，保留原库并准备可信的故障前备份。在隔离的演练环境中准备好对应主版本、pgvector 和应用角色。下方示例会新建恢复库，请先确认容量与授权。示例生成的当前备份仅用于演练，事故中应按实际恢复目标选用已验证归档。

```bash
python scripts/manage.py backup
```

把下一条命令中的文件路径替换为实际输出文件，保留相邻的 .sha256 文件。目标名称需为未使用的新库名。校验摘要只能发现文件变化，不能证明来源可信。事先核对备份来源与权限，参见 [PostgreSQL pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html)。

```bash
python scripts/manage.py restore backups/beichen_20261229T040000Z_a1b2c3.dump beichen_dr_check
docker compose exec db psql -X -v ON_ERROR_STOP=1 -U postgres -d beichen_dr_check
```

```sql
BEGIN READ ONLY;
SELECT name, applied_at FROM schema_history ORDER BY name;
SELECT status, count(*) FROM documents GROUP BY status;
SELECT status, count(*) FROM requests GROUP BY status;
SELECT state, count(*) FROM outbox GROUP BY state;
COMMIT;
```

恢复脚本不会自动切换流量。若恢复失败，保留失败原因，在下次演练使用新的库名。按备份时间点重新核对账号停用、已撤下文档、授权版本和已投递事件，尤其防止恢复出历史权限和重复付款类操作。受控恢复环境应隔离 Redis、登录凭证及真实外部出口。确认恢复后的身份和数据范围正确，再进行登录、读取、问答、人工审批与失效引用回归。记录实际恢复耗时和数据缺口，获得业务签收后再切流。恢复完成后复核队列、下游唯一记录数、错误率及首批客户反馈。

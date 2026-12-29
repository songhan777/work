# V3.0 性能验证与容量规划

## 先给每个指标指定业务动作

“每秒能处理几百次请求”只有在说明接口、并发、数据量与计时终点后才有用。北辰工作台读取统计值、检索制度、生成答案及异步建立索引走的是四条不同路径。分别记录时间，再决定哪一层需要扩容。

### 本机已测的两个样本

| 场景 | 首次本机实测 | 能说明什么 |
|---|---|---|
| 读取 `GET /api/stats` | 4 个并发客户端、32 次请求、545.82 次/秒，最近秩 P95 为 13.49 毫秒 | 已登录客户端复用本机连接读取部门统计。没有调用生成模型。样本很短，只用于发现接口明显回退 |
| 合成题调用 `POST /api/chat` | 六道正例加三道应拒题，串行共 9 次。完整 SSE 响应 P95 为 817.3 毫秒 | 本机模型、小规模文档和三次无依据拒答的混合时延。该批 P95 就是最大值，不能推算持续并发吞吐 |

`tests_v3/live.py` 的计时范围包含线程池发起和完成全部 32 次请求的墙钟时间。每个请求独立计时，排序后取第 31 个样本作为 P95。`tests_v3/evaluate.py` 从发起当前问题到收到完整 HTTP 响应并解析 SSE 完成事件为止。此处是首次运行的固定记录，再次执行时可能因本机负载、模型缓存、操作系统和服务版本变化而不同。

### 如何复测

在独立的本机测试栈中执行。将管理员密码通过受控进程环境注入 `ADMIN_PASSWORD`。以下脚本会创建合成部门和账号，上传文档、触发问答或审批并保留审计。关闭客户生产回调，或只指向测试接收端。启用外部模型可能产生费用。脚本只允许回环地址并要求显式开启写入。

```sh
API_URL=http://127.0.0.1:8080 FDE_TEST_WRITE=1 python -B -m tests_v3.live
API_URL=http://127.0.0.1:8080 FDE_TEST_WRITE=1 python -B tests_v3/evaluate.py
```

Windows PowerShell 可在单次演练范围内设置环境变量。执行目录为 `FDE/example-project`，Python 环境需已安装 `requirements-v3.txt` 中的依赖。

```powershell
$env:API_URL = 'http://127.0.0.1:8080'
$env:FDE_TEST_WRITE = '1'
try {
    python -B -m tests_v3.live
    if ($LASTEXITCODE -ne 0) { throw '业务联调未通过' }
    python -B tests_v3/evaluate.py
    if ($LASTEXITCODE -ne 0) { throw '检索评测未通过' }
} finally {
    Remove-Item Env:FDE_TEST_WRITE -ErrorAction SilentlyContinue
}
```

### 为什么监控的响应时间更短

`backend/api.py` 的 `fde_http_seconds` 在上游返回响应头时停止计时。生成模型仍可能在输出文字。流已经开始后，即使 HTTP 状态为 200，也可能只有 `error` 事件而没有 `done`。在浏览器或压测端分别记录发送时刻、首个非空 `delta`、最终 `done` 与连接关闭。统计超时、断流和中途撤权时，不能仅保留成功完成的样本。

下式按路由聚合五分钟的响应头延迟直方图，得到近似 P95。多个副本应汇总桶，再计算分位数。直方图插值与离线样本的最近秩算法可能产生不同结果。参见 [Prometheus 直方图与分位数](https://prometheus.io/docs/practices/histograms/)。

```promql
histogram_quantile(
  0.95,
  sum by (le, route) (rate(fde_http_seconds_bucket{job="beichen"}[5m]))
)
```

## 用执行计划判断是否需要向量索引

### 比较时先固定租户与版本

第 23 章给出 HNSW 索引创建方式。先保留 `VECTOR_INDEX=exact` 完成一次基准。使用同一批原件、授权、编码模型和维度，对每道题保存精确路径的前五条片段号以及人工确认的标准集合。近似路径需要同时比较两种结果。

- **检索正确性**　近似路径命中的标准证据数除以人工标准总数。没有标准证据的负例单独统计拒答。
- **索引一致性**　近似返回集合与精确路径前五集合的交集大小除以精确路径实际返回条数。精确集合为空时单列为空，不填 100%。
- **权限和版本**　逐条检查返回片段所属部门及生效版本。只要出现一条越权或退役片段就停止放量，不用其他题更快来抵消这一风险。

### 读取真实 HNSW 计划

在隔离的合成数据库中用应用角色 `beichen_app` 启动 `psql`。示例假设已存在 512 维的生效片段。将租户和部门替换为自己创建并获准测试的范围。`tests_v3/evaluate.py` 的报告含 `test_prefix`，在其后加小写 a 或 b 可得到测试部门名。不要用超级用户代替应用身份，否则可能绕过行级策略。

第一段使用只读事务和 `psql` 的 `\gset`，把授权范围中一个真实向量及其编码命名空间保存到会话变量。没有可见向量时请先发布资料。此处用库内向量做邻近检索，只检查执行计划，不用于宣称模型效果。不要记录或导出完整向量值。

```sql
\set ON_ERROR_STOP on
\set tenant beichen
\set dept finance
BEGIN READ ONLY;
SELECT set_config('app.tenant', :'tenant', true),
       set_config('app.department', :'dept', true);
SELECT c.embedding::text AS needle, c.embedding_model AS ns
FROM chunks c
JOIN documents d ON d.id = c.document_id
 AND d.tenant_id = c.tenant_id AND d.department_id = c.department_id
WHERE c.tenant_id = :'tenant' AND c.department_id = :'dept'
  AND d.status = 'ready' AND vector_dims(c.embedding) = 512
ORDER BY c.id LIMIT 1
\gset
```

保持当前事务，在同一会话执行下一段。表达式和维度条件对应 `backend/vector_index.py` 及 `backend/rag.py`。输出计划通常包含被展开的查询字面量，应当按敏感材料处理。演练完成后回滚本次只读事务并清除临时变量。

```sql
SELECT set_config('hnsw.iterative_scan','strict_order',true)
FROM pg_extension
WHERE extname='vector'
  AND (split_part(extversion,'.',1)::int, split_part(extversion,'.',2)::int) >= (0,8);

EXPLAIN (ANALYZE, BUFFERS)
SELECT c.id,
       ((CASE WHEN vector_dims(c.embedding)=512
              THEN c.embedding END)::vector(512))
       <=> :'needle'::vector(512) AS distance
FROM chunks c
JOIN documents d ON d.id = c.document_id
 AND d.tenant_id = c.tenant_id AND d.department_id = c.department_id
WHERE c.tenant_id = :'tenant' AND c.department_id = :'dept'
  AND d.status = 'ready' AND vector_dims(c.embedding)=512
  AND c.embedding_model = :'ns'
ORDER BY distance ASC LIMIT 24;
ROLLBACK;
\unset needle
\unset ns
```

按顺序阅读 `Index Scan` 或 `Seq Scan`、实际行数、被过滤的行数、共享缓冲区命中与读取、执行时间。如果看到 `chunks_cos_d512_hnsw`，表示该次计划实际采用了目标索引。小表选择顺序扫描或按部门索引后排序也可能更快。只有在隔离实验里需要确认某个索引是否可达时，才在事务内临时改变计划器偏好。正式比较应恢复默认计划器。`EXPLAIN ANALYZE` 会真正执行查询，参见 [PostgreSQL 17 执行计划指南](https://www.postgresql.org/docs/17/using-explain.html)。

### 遇到候选不足时怎么处理

同一维度的多个模型、租户和部门可能共用近似图。查询经过身份及生效版本过滤后，候选数会减少。pgvector 0.8 起的迭代扫描可以继续查找，但仍受扫描量与内存预算约束。先确认本部门当前有效的同模型片段总量，再检查授权过滤、近似候选和相似度阈值分别减少了多少结果。用有代表性的大小部门分别测试。某个部门长期不足时可以先回到精确路径，随后再评估按数据范围分区。参见 [pgvector 过滤与迭代扫描](https://github.com/pgvector/pgvector#filtering)。

## 容量推算与扩展顺序

### 给数据库连接和模型请求分别做预算

`backend/db.py` 中每个 API 或 Worker 进程的连接池最多 10 条连接。一个 API 进程加一个 Worker 的应用池理论上限为 20 条，不包含迁移、备份、监控和运维连接。以两个 API、两个 Worker 为例，应用池合计上限 40 条。再为维护任务预留 15 条，部署前要确认允许的可用连接至少为 55 条，并保留数据库自身需要的余量。

当前 API 用同步调用执行检索。编码缓存未命中或启用外部重排时，`rag.search` 可能在持有数据库连接的阶段等待网络。先检查连接池等待、上游耗时和数据库空闲事务，再考虑把向量生成移到事务外，并在回库前重新验证主体与版本。线程池也有并发边界，参见 [Starlette 线程池](https://www.starlette.io/threadpool/) 与 [Psycopg 连接池](https://www.psycopg.org/psycopg3/docs/advanced/pool.html)。增大线程数并不能绕过模型服务配额或数据库连接上限。

以下容量示例假定高峰每秒 4 问，完整请求平均占用 3 秒。稳定状态下平均同时在途约 12 问，乘以 1.5 的试测系数，先验证 18 个并发。这个计算使用均值，不能将 P95 当成平均值。实际还要检查 Token 速率、模型排队、长回答分布和业务峰值。

```python
from math import ceil

arrival_per_second = 4
mean_seconds = 3
load_test_target = ceil(arrival_per_second * mean_seconds * 1.5)
pool_limit = (2 + 2) * 10
maintenance_reserve = 15
assert load_test_target == 18
assert pool_limit + maintenance_reserve == 55
print("capacity ok")
```

### 根据瓶颈选择动作

| 观察到的现象 | 先测量 | 调整和复验 |
|---|---|---|
| 首字慢，数据库耗时稳定 | 模型排队、输入长度、编码缓存命中和重排时间 | 控制上下文与并发，分开部署编码和生成。复查长尾、引用覆盖和费用 |
| 普通接口也变慢 | 应用池等待、线程池排队、活跃与空闲事务 | 限制昂贵查询并留出审批容量，必要时再扩 API。多副本后确认每个副本单独被抓取指标 |
| 上传越来越慢 | 文档排队年龄、每批编码耗时、失败重领次数 | 分段上传大文件，增加 Worker 前先检查模型配额。多个 Worker 共用心跳键，单实例故障可能被其他实例掩盖 |
| 发件箱等待变长 | 接收端响应、回执缺失、重试与挂起数 | 限定目标超时，必要时隔离文档与回调任务队列。回查业务键后再决定是否重放 |
| Redis 写入失败 | 内存、连接数、登录和限流键增长 | 按有效期估算容量。当前配置禁用自动驱逐，容量耗尽会拒绝部分写入。勿直接清空共享缓存 |
| 个别部门答案变差 | 对照精确与近似候选、失效版本、模型命名空间 | 先恢复精确路径。按部门回归并固定题集，定位差异后再重新开启近似模式 |

## 如何组织一轮可签收的压测

以下仅为试点拟议门槛。先与客户约定峰值、题型、模型、限制和数据规模，再决定是否采用。`tests_v3/live.py` 的短测与九题评测没有覆盖完整持续压测。

1. 以独立测试租户准备小、中、大三种知识库，纳入多部门同标题、退役版本、长文档、短问题与双证据题。先验证跨租户、跨部门、换版、禁用账号和撤权过程。任何未授权证据立即停止。
2. 分别记录冷启动与预热结果。建议按 1、4、8、18 并发逐级试测，每级预热 2 分钟、稳定 10 分钟。业务限流保持开启，按实际并发用户数量使用独立合成账号。将预期限流、意外限流和服务错误分组记录。
3. 示例目标为首字 P95 不超过 2 秒、完整回答 P95 不超过 8 秒、有效请求服务错误率低于 1%。检索 Recall@5 不低于 90%，越权和退役来源为零。单独抽查事实忠实度与负例拒答，未达标时停止增加负载。
4. 在固定负载下分别暂停 Worker、模拟模型超时和下游丢回执。恢复后复核任务是否重新领取、审批是否重复、失败回答是否错误入库。只有消费者恢复、积压回落和业务对账均正常，才能结束演练。
5. 保留部署版本、硬件、语料规模、测试脚本、时间窗、错误分组和回退动作。每次只改一个参数或组件，用同一题集重新跑。向客户汇报每个场景的结果和未覆盖范围，不使用本机短测代替可用性承诺。

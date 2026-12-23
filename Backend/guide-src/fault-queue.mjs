const code = (lang, file, text) => ({ type: 'code', lang, file, text })
const table = (heads, ...rows) => ({ type: 'table', heads, rows })
const steps = (...items) => ({ type: 'list', ordered: true, items })

export default [
  {
    title: 'Redis 故障 · 商品缓存不断被淘汰',
    blocks: [
      '模拟事件中，14:00 到 14:05，商品查询保持每秒 200 次，缓存命中率从 96% 降到 58%，每秒需要查库的请求从 8 次增至 84 次。',
      { type: 'fig', id: 'caseredis' },
      '这次用[第 7 章的商品摘要服务](#ch7)和一个新增的批量预热任务复现。缓存独占一个 Redis 7.2 实例，使用 0 号库，队列另有实例。最小下单项目没有这两个扩展。先在摘要服务分别统计请求总量、通过字段校验后直接返回的命中量、未找到键、值无效、读取失败、回源和拒绝次数。只统计前台请求，预热写入单列，不把 SKU 作为指标标签。',
      '**第一步　确认查的是哪台 Redis。** 在与 API 相同网络的受控 Linux 诊断环境使用 Bash、GNU timeout 和支持 TLS 的 [redis-cli](https://redis.io/docs/latest/develop/tools/cli/)。将缓存地址、端口、只读用户名和 CA 文件路径分别注入 CACHE_HOST、CACHE_PORT、CACHE_USER、CACHE_CA，凭据经密钥管理器注入 REDISCLI_AUTH。只给诊断账户所需的 PING、INFO 和商品键 TTL 权限。以下命令在同一 Bash 会话执行。',
      code('bash', '缓存实例 · 先核对地址与连通性', `cache_probe=(timeout 5s redis-cli --raw -e --tls
  --cacert "\${CACHE_CA:?}" --sni "\${CACHE_HOST:?}"
  -h "$CACHE_HOST" -p "\${CACHE_PORT:?}" --user "\${CACHE_USER:?}")
"\${cache_probe[@]}" PING`),
      '本次返回 PONG。它只说明诊断账户此刻可以连接。还要查应用侧 GET、SET 延迟及 `catalog_cache_read_failed`、`catalog_cache_fill_failed` 的计数。连接超时先查域名、路由和证书，认证或权限报错先核对应用账户与密钥版本。诊断账户被拒时按最小权限补齐观测能力。故障期间保留下单所需的数据库容量，避免所有请求一起无限重试。',
      '**第二步　区分过期与淘汰。** 在同一节点的 5 分钟窗口首尾各取一次快照。内存值以字节计，统计计数器取差值。若 run_id 变化、计数回退或期间重置过统计，重新采样。紧急处置优先用监控中的历史快照，不必等满 5 分钟。',
      code('bash', '缓存实例 · 每次快照只保留判因所需字段', `(
  set -eo pipefail
  date -u '+%FT%TZ'
  "\${cache_probe[@]}" INFO server memory stats keyspace |
    grep -E '^(run_id|used_memory|maxmemory|maxmemory_policy|evicted_keys|expired_keys|keyspace_hits|keyspace_misses|db0):'
)`),
      table(['观测结果', '接下来检查什么'],
        ['本次内存接近上限，策略为 allkeys-lru，5 分钟 evicted_keys 增加 18 万。', '查同一时间新增写入的来源、每秒写入键数与值大小。该策略可淘汰没有过期时间的键，大量冷门商品写入也会挤占热门商品空间。'],
        ['淘汰很少，expired_keys 在整分钟集中增长。', '比对批量回填时刻和过期时间分布。若大量键一起到期，分散 TTL，加上同键请求合并和分批预热。'],
        ['两者都平稳，应用命中率仍低。', '按版本检查键前缀、库编号和 SKU 格式，核对 catalog_cache_invalid 与解析异常。Redis 找到了键，内容也可能不符合应用约束。']),
      '实例层可用命中增量除以命中与未命中增量之和，分母为零时保留无数据。该比值包含其他查询，无法直接代替应用命中率。参见 [Redis 淘汰策略与统计指标](https://redis.io/docs/latest/develop/reference/eviction/)。',
      '**第三步　用批次清单验证写入路径。** 从预热清单选两件冷门商品，再选一个正常回填的热门商品作对照。替换为实验中已知的 SKU，避免全库扫描。快照取完再查，以免额外查询干扰统计。',
      code('bash', '缓存实例 · 只查剩余秒数，不取商品内容', `for sku in COLD-017 COLD-028 TEA-01; do
  printf '%s ' "$sku"
  "\${cache_probe[@]}" TTL "catalog:v1:$sku" || break
done`),
      '本次依次得到 −1、−1、43。[TTL](https://redis.io/docs/latest/commands/ttl/) 的 −1 表示有键但没有过期时间，−2 表示键不存在，非负数是剩余秒数。仅凭 −2 无法判断已过期、被淘汰还是从未写入。预热任务在 14:00 从热门清单切到全量 SKU，代码用普通 SET 覆盖旧值，漏掉了 EX。与发布记录、写入速率和淘汰曲线对齐后，先停这一个批次，观察淘汰速度随之下降。持续写入冷键造成内存争用，漏设 TTL 又让残留键无法按期释放。',
      steps('止损时保留现有缓存。5 个 API 进程各最多 4 个并发回源，总上限 20。根据数据库余量限制非关键浏览请求，记录拒绝数和下单延迟。不可让排队无限增长。价格、库存和下单仍由数据库校验。',
        '修复预热器。只处理有访问证据的热点，限速写入，复用摘要服务的字段校验和单条 SET 加 EX，随机设置 60～79 秒。对已知错误批次按清单小批核验，原子检查仍无过期时间后再补分散的过期时间，避免覆盖新值或误改其他业务键。观察数据库余量再推进下一批。',
        '回退时关闭新预热器，恢复上一版热点清单和速率。若淘汰或数据库等待反弹，停止后续批次，继续限制回源。已加上的过期时间仍会生效，回退代码不会撤销它们。保持队列实例的 noeviction 策略，不清空任一实例。'),
      '**同负载复测。** 模拟中 5 个进程不变，回放同一组有效 SKU，保持访问顺序、冷热比例和每秒 200 次读请求。每窗 300 秒、60,000 次查询，预热策略是本次调整项。故障窗为 14:00–14:05，修复并预热稳定后的首窗为 14:40–14:45。连续两窗均达标才解除限流，解除后再看一窗。',
      table(['每个 5 分钟窗口', '故障时', '修复后', '本例验收条件'],
        ['商品摘要缓存命中率', '34,800 / 60,000 = 58%', '57,600 / 60,000 = 96%', '≥ 95%'],
        ['每秒需要查库的请求数，含被限流的回源需求', '25,200 ÷ 300 = 84', '2,400 ÷ 300 = 8', '≤ 10'],
        ['实例 evicted_keys 增量', '180,000', '0', '两窗均为 0'],
        ['前台摘要查询被拒次数', '0', '0', '保持为 0，并确认下单延迟无回退']),
      '最后在隔离缓存中抽查新写入和覆盖写入两种情况。写入后立即读取 TTL，应有有限的剩余时间且不超过 79 秒。停止刷新后等满 80 秒，确认测试键过期。另演练缓存断连，确认回源受限、恢复后重新命中，库存与订单结果仍一致。'
    ]
  },
  {
    title: '消息队列积压 · 下单成功，邮件越等越久',
    blocks: [
      '模拟事件中，10:00 到 10:05，订单事件每秒新增 24 个，每秒只有 16 个事件首次取得成功回执，5 分钟内多出 2,400 个等待任务。',
      { type: 'fig', id: 'casequeue' },
      '本例已接入[第 8 章的投递器与 Worker](#ch8)及[第 6 章的邮件回执](#ch6)。只看 `order-events` 这一条通知队列，每个事件对应一封邮件，渠道回执代表渠道接受了发送请求。演练接入模拟渠道，不向顾客发信。最小下单项目只写 Outbox，未部署投递器时 sentAt 会一直为空，不能直接复现本例。',
      '**第一步　确定堵在哪一段。** 在完成迁移的 PostgreSQL 上，用只读账户连接对应库，先核对时间、复制延迟与查询计划，设置较短的语句超时。每隔 30 秒取一次最早的待投递记录，最多取 501 行，避免为了看积压而反复对大表做精确总数统计。',
      code('sql', 'PostgreSQL · 观察尚未确认入队的事件', `SELECT count(*) AS unsent_sample,
       extract(epoch FROM statement_timestamp() - min("createdAt"))
         AS oldest_unsent_seconds
FROM (
  SELECT "createdAt" FROM "Outbox"
  WHERE "sentAt" IS NULL
  ORDER BY "createdAt"
  LIMIT 501
) AS pending;`),
      '无记录时返回 0 和空年龄，501 表示至少还有 501 条。若数量与最老年龄一起上涨，先查投递器是否还在轮询、队列 Redis 是否可写、入队确认和 sentAt 更新有无失败。保留待发记录，退避重试。本次每次只看到 0～2 条，最老不足 1 秒，入队确认也保持每秒 24 个。sentAt 只能证明投递器收到过入队确认，继续查消费侧。',
      '**第二步　取队列快照。** 在装有 Node.js 24、BullMQ 5 和 ioredis 5 的扩展项目中按以下方式检查。脚本位于随包的 `examples/ops/queue-snapshot.cjs`，从项目根运行 `node examples/ops/queue-snapshot.cjs`。向诊断进程注入队列专用 REDIS_URL，核对环境、默认 bull 前缀和库编号。使用受控诊断身份，需允许 BullMQ 查询所需的脚本。跳过队列元数据更新，不启动消费者。生产已有看板时优先从看板取数。',
      code('js', 'queue-snapshot.cjs · 每次运行只取一份快照', `const { Queue } = require('bullmq')
const Redis = require('ioredis')

async function inspectQueue() {
  if (!process.env.REDIS_URL) throw Error('missing queue URL')
  const redis = new Redis(process.env.REDIS_URL, {
    lazyConnect: true, enableOfflineQueue: false,
    connectTimeout: 2000, commandTimeout: 2000,
    maxRetriesPerRequest: 1, retryStrategy: () => null
  })
  redis.on('error', () => console.error('redis_error'))
  let queue
  try {
    await redis.connect()
    queue = new Queue('order-events', { connection: redis, skipMetasUpdate: true })
    queue.on('error', () => console.error('queue_error'))
    const counts = await queue.getJobCounts(
      'waiting', 'paused', 'active', 'delayed', 'failed', 'prioritized'
    )
    const paused = await queue.isPaused()
    const [head] = await queue.getWaiting(0, 0)
    console.log(JSON.stringify({
      time: new Date().toISOString(), counts, paused,
      headAgeSec: head ? (Date.now() - head.timestamp) / 1000 : null
    }))
  } finally {
    try { await queue?.close() } finally { redis.disconnect() }
  }
}
inspectQueue().catch(() => {
  console.error('queue_snapshot_failed')
  process.exitCode = 1
})`),
      '对比窗口首尾和中间采样。[BullMQ 的队列查询](https://docs.bullmq.io/guide/jobs/getters)分多次执行，快照可能有小幅偏差。headAgeSec 是样本任务从创建到现在的年龄。本例采用先进先出、未暂停、无延迟重试或优先任务，才用队首年龄近似最老等待时间。负值先核对机器时钟。查询失败属于观测缺失，不能填成零。',
      table(['快照与业务证据', '下一步'],
        ['本次 waiting 从 0 到 2,400，active 持续为 4，队首约 100 秒，队列未暂停。', '比对实际在线进程和每进程并发，查是否有部署失败、处理耗时上升或渠道限额。仅凭 active 无法确定在线进程数。'],
        ['paused 为真，或 waiting 增长而 active 为 0。', '先确认暂停原因、维护窗口和队列前缀。未暂停再查 Worker 启动、连接、认证及全局限速，避免盲目解除暂停。'],
        ['delayed、failed 或渠道 429、超时一起增加。', '区分限速、临时网络故障与永久拒收。核对最早到期任务及重试记录，降低发送速率。不要用增加消费者数量放大重试。'],
        ['队列空闲，顾客仍未收到邮件。', '按事件 ID 逐段核对事件、投递记录、模板和渠道回执。区分渠道已接受、退信和实际送达，未知结果先向渠道查询。']),
      '**第三步　定位缺少的消费者。** 本例额外部署了两个独立的 Kubernetes Deployment，名称为 shop-mail-a 和 shop-mail-b，各 1 个副本、每个 Worker 并发 4，容器名为 worker。B 的 Pod 标签为 app=shop-mail-b。下面只读 staging。先核对集群，再把实际崩溃的 B 实例名称赋给 POD，仅匹配上一轮启动的已知错误，不打印环境变量或邮件内容。',
      code('bash', 'Kubernetes · 先核对上下文，再分行执行', `kubectl config current-context
kubectl -n staging get deployment shop-mail-a shop-mail-b
kubectl -n staging get pods -l app=shop-mail-b
kubectl -n staging rollout history deployment/shop-mail-b
kubectl -n staging logs "\${POD:?set POD}" -c worker --previous --tail=100 |
  grep -Fo '需要 REDIS_URL'`),
      'A 的 READY 是 1/1，B 是 0/1。B 使用 [Recreate 更新策略](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#recreate-deployment)，旧 Pod 已停止，新 Pod 却反复重启。上一轮日志命中 `需要 REDIS_URL`，对照故障前的模板发现 B 升级时漏了队列连接的 Secret 引用。A 的处理时长没变，模拟渠道没有限速。若没有上一轮容器，改看当前日志和 Pod 事件。若是 Secret 不存在导致容器尚未创建，应从部署事件查起。',
      steps('先暂停 B 的继续发布，保留 A、投递器和待发事件。核对旧版能读取当前任务格式和回执，再通过原发布流程恢复 B 的上一份可用模板与队列连接引用。确认 B 就绪、真实开始消费且无新连接错误。不要清队列，也不要把 sentAt 批量改回空值。',
        '确认渠道、数据库和队列 Redis 有余量后逐步放量。双实例每秒首次成功 30 个，同时进入 24 个，净消化 6 个。仅消化 10:05 的 2,400 个需要 400 秒。但本次到 10:10 才恢复双实例，积压已经达到 4,800 个，按此速率需 800 秒，约 10:23:20 清完。若净消化速率不为正，不能给出清空时间。',
        '若恢复 B 后出现渠道限流、重复回执或数据库排队，停止放量，撤回新增并发或流量，按[安全关闭步骤](#ch8)等待在途任务结束。保留失败样本和未知结果，避免多个副本同时重放。',
        '把队列连接引用加入发布前检查。资源允许时分组滚动更新，限制不可用副本数，验证新 Worker 能消费隔离事件并写入回执后再切换下一组。为可用 Worker 数、最老等待年龄和持续流入大于完成量设置告警。临时错误按示例最多尝试 5 次，包含首次。永久拒收或耗尽重试时保留失败记录，核实原渠道状态后再决定是否补发。'),
      '**同负载复测。** 两次都回放同分布、每秒 24 个新事件，每个 5 分钟窗口共 7,200 个不同事件。故障窗为 10:00–10:05，清完历史积压后的首个复测窗为 10:30–10:35。按首份成功渠道回执落库时间统计不同事件 ID，排除重复回执。已完成任务会按保留策略清理，不能拿 completed 当前存量之差计算吞吐。',
      table(['每个 5 分钟窗口', '故障时', '修复后', '本例验收条件'],
        ['每秒完成的唯一事件数', '4,800 ÷ 300 = 16', '7,200 ÷ 300 = 24', '稳态达到 24'],
        ['waiting 窗口净增量', '+2,400', '0', '连续两窗不增长'],
        ['窗口结束时的队首样本年龄', '约 100 秒', '无等待任务', '无等待任务或低于 5 秒'],
        ['渠道重复发送次数', '0', '0', '重复发送及未解释差异均为 0']),
      '最后按故障窗口的事件 ID 清单逐一核对 `mail-` 加事件 ID 的业务凭证、唯一回执与渠道记录，确保遗漏和重复都能被发现。在模拟渠道重现“已接受邮件、写回执前退出”，用相同幂等键重试，断言渠道只接受一次。旧任务被清理后，同一 jobId 可再次入队，不能只靠队列去重。参见 [BullMQ 作业 ID](https://docs.bullmq.io/guide/jobs/job-ids) 与[重试机制](https://docs.bullmq.io/guide/retrying-failing-jobs)。'
    ]
  }
]

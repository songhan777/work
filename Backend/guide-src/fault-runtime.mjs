const code = (lang, file, text) => ({ type: 'code', lang, file, text })
const table = (heads, ...rows) => ({ type: 'table', heads, rows })

const cpu = {
  title: 'CPU 飙高 · 批量报价拖慢下单',
  blocks: [
    '模拟事件。10:00 上线批量报价后，一台限额 1 核的金丝雀实例在 5 分钟内平均用了 0.96 核，同进程下单的 201 P99 从 185 ms 升到 760 ms。',
    { type: 'fig', id: 'casecpu' },
    '**先保下单。** 暂停放量，确认稳定副本有余量后摘掉问题版本。若各版本都受影响，先限制批量报价并保留正常下单与查单能力。观察入口失败率和成交量，不能用流量被拒后 CPU 回落来宣告恢复。报价是本例增加的只读接口，结算仍由服务端在下单时核价。',
    '**第一步，找到耗尽资源的容器。** 在有只读权限的终端先核对集群。下面两节沿用[第 11 章](#s11-5)的 Linux 单容器 Pod，限定 staging、app=shop-api、容器 api。生产排查用对应环境的只读看板，实验副本与真实流量、数据和凭据隔离。',
    code('bash', '终端 · 核对上下文后再逐行执行', `kubectl config current-context
cols='POD:.metadata.name,IP:.status.podIP'
cols+=',IMAGE:.spec.containers[0].image'
cols+=',LIMIT:.spec.containers[0].resources.limits.cpu'
kubectl -n staging get pods -l app=shop-api -o "custom-columns=$cols"
kubectl -n staging top pod -l app=shop-api --containers`),
    '按镜像摘要和 IP 对齐每个实例，比较接口流量、请求批量和限额。900m 约为 0.9 核。[kubectl top](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_top/kubectl_top_pod/) 依赖资源指标 API，只反映近期采样。缺数据时查采集系统，不能按零处理。',
    '**第二步，查进程和容器。** 使用仅采集这套预发布环境的 Prometheus，按[第 13 章](#s13-2)每 15 秒逐 Pod 抓取，instance 与进程一一对应。前两条查询来自应用。第三条另需 kubelet 的 [cAdvisor 指标](https://github.com/google/cadvisor/blob/master/docs/storage/prometheus.md)，假定每个目标只采集一次。按实际标签调整，分别执行。',
    code('promql', 'Prometheus · 以故障窗口末尾为查询时间', `# 单个进程 5 分钟平均 CPU 用量，单位为核
rate(process_cpu_seconds_total{job="shop-api"}[5m])

# 近 5 分钟各次采集的事件循环 P99 中的最大值，毫秒
1000 * max_over_time(nodejs_eventloop_lag_p99_seconds{job="shop-api"}[5m])

# 各 Pod 的 api 容器发生过 CPU 节流的调度周期比例
sum by (pod) (rate(container_cpu_cfs_throttled_periods_total{
  job="kubelet",namespace="staging",pod=~"shop-api-.+",container="api"
}[5m])) / (sum by (pod) (rate(container_cpu_cfs_periods_total{
  job="kubelet",namespace="staging",pod=~"shop-api-.+",container="api"
}[5m])) > 0)`),
    table(['看到什么', '怎样缩小范围'],
      ['只有一台高', '对照相同版本的每秒请求量、每批 SKU 数和路由分布。流量偏斜先查长连接或权重，单台重启过则另选完整窗口。'],
      ['节流多，进程用量接近限额', '0.4 表示 40% 的周期发生过节流，不能解释为损失了 40% 的 CPU 时间。检查容器内其他进程和节点争用，再到隔离副本单独验证[限额影响](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)。'],
      ['CPU 高，事件循环延迟平稳', '检查工作线程、压缩和原生库。主线程的采样不能覆盖整个进程。若 CPU 平稳而响应慢，转查连接池、锁和网络。'],
      ['相同流量下，只有新版 CPU 和循环延迟一起升高', '本例慢请求与大批次报价重叠。再对照主要垃圾回收（GC）频次，若 GC 占用突出就转查[对象留存](#s17-2)，否则短时采样同步函数。']),
    '**第三步，验证热点。** 用 Node.js 24 的[进程内采样器](https://nodejs.org/api/inspector.html)只统计候选函数在栈顶的样本，不开放调试端口或保存原始调用栈。先在随包项目根目录运行 `node experiments/sku-lookup.cjs`，无需启动 API。下面两个文件配套使用。',
    code('js', 'experiments/cpu-sample.cjs', `const { Session } = require('node:inspector/promises')
const { setTimeout: wait } = require('node:timers/promises')
module.exports = async function sample(run) {
  const session = new Session()
  session.connect()
  try {
    await session.post('Profiler.enable')
    await session.post('Profiler.start')
    const start = performance.now()
    const result = await run()
    const ms = performance.now() - start
    const { profile } = await session.post('Profiler.stop')
    const hits = name => profile.nodes
      .filter(n => n.callFrame.functionName === name)
      .reduce((sum, n) => sum + (n.hitCount ?? 0), 0)
    console.log({ ms, samples: profile.samples?.length,
      scan: hits('scanSku'), indexed: hits('indexedSku') })
    return result
  } finally { session.disconnect() }
}
if (process.env.NODE_ENV === 'test' && process.env.SHOP_CPU_PROBE === 'lab') {
  setTimeout(() => module.exports(() => wait(15000))
    .catch(e => console.error('采样失败', e.name)), 60000).unref()
}`),
    code('js', 'experiments/sku-lookup.cjs', `const assert = require('node:assert/strict')
const sample = require('./cpu-sample.cjs')
const rows = Array.from({ length: 50000 }, (_, i) => ({ sku: 'S' + i, price: i + 1 }))
const batch = Array.from({ length: 200 }, (_, i) => 'S' + (49800 + i))
function scanSku(key) {
  for (const row of rows) if (row.sku === key) return row.price
  return null
}
const index = new Map(rows.map(r => [r.sku, r.price]))
assert.equal(index.size, rows.length)
function indexedSku(key) { return index.get(key) ?? null }
function replay(lookup) {
  return Array.from({ length: 6 }, () => batch.map(lookup))
}
async function run() {
  for (const key of ['missing', 'S0', ...batch])
    assert.equal(indexedSku(key), scanSku(key))
  const a = await sample(() => replay(scanSku))
  const b = await sample(() => replay(indexedSku))
  assert.deepEqual(a, b)
  console.log('两种查询的结果与顺序一致')
}
run().catch(e => { console.error(e.name); process.exitCode = 1 })`),
    '本地实验先输出扫描组，再输出索引组。ms 是整段查询的墙钟时间，scan 与 indexed 是各自函数的栈顶样本数。函数内联、同名函数和样本过少都会干扰归因。索引版太快时可能采不到样本。',
    '在已接入报价扩展、编译完成的隔离副本上，按实际函数名修改采样白名单，用 `NODE_ENV=test SHOP_CPU_PROBE=lab node -r ./experiments/cpu-sample.cjs dist/main.js` 启动一次。第 60 秒开始采样约 15 秒，安排合成流量覆盖这一段，完成后换回正常启动命令。',
    '**根因与修复。** 本例采样集中在 scanSku。每批 200 个规格在 5 万行目录中逐项查找，最坏要比较 1,000 万次。按目录版本预建只读索引，校验重复键后整体替换，限制单批大小，缺项时明确提示。演示只测查询，实际还要测刷新成本、新旧索引共存的内存和价格变更。',
    '**复测。** 关闭采样，固定 1 核、512 MiB 和目录快照。每版预热后向同一规格的独立副本施压 5 分钟，每秒 10 批报价、每批 200 个靠近表尾的 SKU，每秒另发 24 笔不同键的新单。下表为一轮模拟，按应用明细计算 201 P99。',
    table(['同负载 · 5 分钟', '修复前', '修复后', '验收条件'],
      ['单进程平均 CPU 用量', '0.96 核', '0.31 核', '≤ 0.60 核'],
      ['各次采集的事件循环 P99 最大值', '143 ms', '19 ms', '≤ 30 ms'],
      ['下单 201 P99', '760 ms', '185 ms', '≤ 300 ms'],
      ['报价正确数 / 计划批数', '3,000 / 3,000', '3,000 / 3,000', '结果与商品版本一致'],
      ['成功新单 / 计划请求', '7,200 / 7,200', '7,200 / 7,200', '无漏发、超时或重复订单']),
    '至少交替复测三对，再按灰度比例逐步恢复报价。若价格不一致、索引刷新失败或下单再次恶化，停用新报价路径，按[人工回退步骤](#s12-5)切回已验证的稳定版。'
  ]
}

const memory = {
  title: '内存泄漏 · 为什么订单越多，回收后堆越大',
  blocks: [
    '模拟事件。14:00 到 14:30，金丝雀每秒处理 24 笔新单，进程常驻内存（RSS）从 162 升到 356 MiB。末 5 分钟主要 GC 后的堆使用量最低仍有 221 MiB，容器上限是 512 MiB。',
    { type: 'fig', id: 'casemem' },
    '**先保留服务能力。** 暂停放量，记录实例、版本、内存曲线和重启时间。若容器用量逼近限额，确认其他副本有容量后逐个摘流、排空并换回稳定版。核对中断订单的提交结果。RSS 与容器用量口径不同，不能直接用 512 减 356 预测还能撑多久。',
    '**第一步，确认有没有换过进程。** 限定预发布的单容器 Pod，核对集群和镜像。命令只读，内存读数依赖资源指标 API。',
    code('bash', '终端 · 对照 Pod 身份、容器重启与近期用量', `kubectl config current-context
cols='POD:.metadata.name,UID:.metadata.uid,IMAGE:.spec.containers[0].image'
cols+=',LIMIT:.spec.containers[0].resources.limits.memory'
cols+=',RESTARTS:.status.containerStatuses[0].restartCount'
cols+=',LAST:.status.containerStatuses[0].lastState.terminated.reason'
kubectl -n staging get pods -l app=shop-api -o "custom-columns=$cols"
kubectl -n staging top pod -l app=shop-api --containers`),
    'LAST 是上一次终止原因。OOMKilled 要结合容器用量、节点内存压力与时间线调查。空值不能排除旧 Pod 曾被替换。按 UID 和进程启动时间分段，不把重启造成的骤降当成 GC。',
    '**第二步，拆开内存来源。** 在仅采集本环境的 Prometheus 中逐条查 30 分钟趋势，保持同一 instance，排除采集缺口。前三项统一换算为 MiB。',
    code('promql', 'Prometheus · 按实例查看，时间步长与采集周期一致', `# 整个进程的 RSS
process_resident_memory_bytes{job="shop-api"} / 1048576

# V8 已用堆
nodejs_heap_size_used_bytes{job="shop-api"} / 1048576

# V8 统计的外部内存
nodejs_external_memory_bytes{job="shop-api"} / 1048576

# 进程启动时间，Unix 秒
process_start_time_seconds{job="shop-api"}`),
    table(['看见的分歧', '下一步验证'],
      ['堆呈锯齿，回落位置稳定', '先看预热、并发和缓存填充。只看峰值不能判断泄漏。延长测试，确认积压消退后是否回到相同范围。'],
      ['堆稳定，external 与 arrayBuffers 增长', '检查文件上传、响应缓冲和流式处理的背压。按[内存字段定义](https://nodejs.org/docs/latest-v24.x/api/process.html#processmemoryusage)，arrayBuffers 已包含在 external 中，两者不能相加。'],
      ['只有 RSS 或容器用量上涨', '检查原生扩展、分配器碎片、其他进程和文件缓存。若使用 Worker，区分进程级 RSS 与线程级堆指标。'],
      ['多轮主要 GC 后堆底线抬升', '核对订单量、待完成任务、监听器数量和各缓存条目。本例请求结束后待处理数归零，按请求 ID 保存完整订单的 Map 仍每单多一项。']),
    '**第三步，验证谁持有对象。** 在隔离副本的 Node.js 24 进程中，对候选 Map 注册一次下面的观察器。它只输出数字，不记录键、订单或堆快照。使用弱引用，避免观察器本身保留缓存。停止诊断时调用返回的清理函数。',
    code('js', 'experiments/gc-watch.cjs', `const { PerformanceObserver, constants } = require('node:perf_hooks')
module.exports = function watch(cache) {
  const ref = new WeakRef(cache)
  const observer = new PerformanceObserver(list => {
    const major = list.getEntries().some(e =>
      e.detail.kind === constants.NODE_PERFORMANCE_GC_MAJOR)
    if (!major) return
    const { rss, heapUsed, external, arrayBuffers } = process.memoryUsage()
    console.log(JSON.stringify({ at: Date.now(), entries: ref.deref()?.size ?? null,
      rss, heapUsed, external, arrayBuffers }))
  })
  observer.observe({ entryTypes: ['gc'] })
  return () => observer.disconnect()
}`),
    '例如在项目根目录的 CommonJS 测试入口、缓存创建后执行 `const stop = require("./experiments/gc-watch.cjs")(cache)`，结束时调用 `stop()`。按回调时间 at 分窗，将 heapUsed 字节数除以 1,048,576 后取最小值。[GC 观察回调](https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html)是异步的，读数可能包含新分配。缺少主要 GC 样本时延长观察，不拿普通抓取的最低点代替。',
    '**第四步，离线对照。** 在随包项目根目录分别运行 `node --expose-gc experiments/cache-growth.cjs keep` 和 `node --expose-gc experiments/cache-growth.cjs drop`。两次使用全新进程和相同合成对象。仅这个短实验使用[手动 GC](https://nodejs.org/api/cli.html#--expose-gc)，不向在线副本开放。',
    code('js', 'experiments/cache-growth.cjs', `const watch = require('./gc-watch.cjs')
const { setTimeout: wait } = require('node:timers/promises')
const mode = process.argv[2]
if (!['keep', 'drop'].includes(mode) || typeof global.gc !== 'function')
  throw Error('请以 node --expose-gc 运行，并指定 keep 或 drop')
const cache = new Map()
const stop = watch(cache)
async function run() {
  let sum = 0
  for (let round = 0; round < 5; round++) {
    for (let i = 0; i < 2000; i++) {
      const id = round * 2000 + i
      const row = { id, details: Array(128).fill(id) }
      if (mode === 'keep') cache.set(id, row)
      sum += row.details[0]
    }
    global.gc()
    await wait(50)
  }
  console.log({ mode, entries: cache.size, sum })
}
run().finally(stop).catch(e => { console.error(e.name); process.exitCode = 1 })`),
    '两组 sum 均应为 49,995,000。keep 最终保留 10,000 项，drop 为 0。若移除写入后堆底线不再抬升，再核查真实代码从模块级 Map 到订单对象的引用路径。对照实验能说明留存机制，不能证明所有增长都由这一处造成。临近内存上限时避免抓取[堆快照](https://nodejs.org/en/learn/diagnostics/memory/using-heap-snapshot)，它会暂停主线程、占用额外内存并可能包含敏感数据。',
    '**根因与复测。** 请求 ID 每次都不同，跨请求读取从未命中。删除这个无界 Map，保持数据库的幂等约束。两版均使用 1 核、512 MiB，固定相同订单大小、初始库存和查询流量。预热后从空缓存开始，连续 30 分钟每秒 24 个新键，自然 GC，首尾两个 5 分钟窗口各至少采到 3 次主要 GC 回调。下表为一轮模拟。',
    table(['同负载 · 30 分钟', '修复前', '修复后', '验收条件'],
      ['首 5 分钟主要 GC 后堆使用量最低值', '53 MiB', '53 MiB', '两版起点差 ≤ 5 MiB'],
      ['末 5 分钟主要 GC 后堆使用量最低值', '221 MiB', '55 MiB', '相对首窗增加 ≤ 10 MiB'],
      ['结束时的订单缓存条目', '43,200', '0', '无跨请求留存'],
      ['结束时进程 RSS', '356 MiB', '173 MiB', '≤ 240 MiB'],
      ['成功新单 / 计划请求', '43,200 / 43,200', '43,200 / 43,200', '无重启、漏单或重复扣减']),
    '再用修复版覆盖至少一个业务高峰和缓存生命周期，复核数据库负载、延迟和库存。若堆底线继续上升、实例重启或业务指标恶化，停止放量并退回已知稳定版，保留分段证据继续定位。'
  ]
}

export default [cpu, memory]

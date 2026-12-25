import { readFileSync } from 'node:fs'
import { ids, rounds, summarize } from './perf/bench.mjs'
import { check, checkCatalog } from './perf/check.mjs'
import { notes as http } from './perf/http-guide.mjs'
import { notes as transfer } from './perf/transfer-guide.mjs'
import { notes as compute } from './perf/compute-guide.mjs'
import { notes as sqlite } from './perf/sqlite-guide.mjs'
import { notes as runtime } from './perf/runtime-guide.mjs'

const read = path => readFileSync(new URL('./perf/' + path, import.meta.url), 'utf8').replaceAll('\r\n','\n')
const report = JSON.parse(read('baseline.json'))
await check(report, true)
const catalog = JSON.parse(read('catalog.json'))
checkCatalog(catalog)
const notes = { ...http, ...transfer, ...compute, ...sqlite, ...runtime }
const { env } = report
const count = report.cases.reduce((s, c) => s + c.n * c.pairs.length, 0)
const fmt = n => n.toLocaleString('zh-CN', { maximumFractionDigits: 4 })
const rate = n => n.toLocaleString('zh-CN', { maximumFractionDigits: 1 })
const ratio = (a, b) => Math.abs(100 * (b - a) / a).toFixed(1) + '%'
const time = n => n < 0.1 ? fmt(n * 1000) + ' μs' : fmt(n) + ' ms'
const groups = ['请求与传输','计算与并行','数据库读写','缓存、文件与架构']
const labels = {
  parallel: ['独立查询并行','依次读取商品与配送','同时读取，再按位置合并','一次页面仍发两个请求。请把服务端并发峰值和延迟放在一起读。'],
  keepalive: ['HTTP 连接复用','一次请求一条连接','同一 Agent 复用连接','看新建连接数。返回内容与请求数保持不变，建连次数缩小到与并发数相当。'],
  multiplex: ['HTTP/2 多路复用','一条 HTTP/1.1 连接排队','同一条 h2c 连接开多个流','两组均只允许一条连接。并发峰值说明服务端能否同时处理多条流。'],
  projection: ['精简 JSON 字段','客户端拿整行再裁剪','服务端只发卡片字段','缩减的是传输内容，列表最终拿到的卡片仍然相同。'],
  gzip: ['动态 gzip','直接发送 JSON','动态压缩并在客户端解压','瓶颈会随可用带宽改变。比较传输量、P95 和吞吐三个指标，不能只选最有利的一个。'],
  compress: ['静态资源预压缩','每次压缩一份','按版本与语言预生成','观察准备耗时和额外存储。这里省去的是重复编码，不会进一步缩小响应体。'],
  lookup: ['Map 批量报价','每个商品都从头扫描','按 SKU 从索引取价','查价阶段省去大批字符串比较。短命目录要把预建索引时间摊回实际使用次数。'],
  topk: ['Top K 小顶堆','排序所有参评商品','只排序入围的 20 件','入围数组的最大长度从全量缩至 K，读过的参评记录数没变。'],
  aggregate: ['单遍汇总','筛选、转换、再累计','扫描时直接累计','检查中间明细对象数量。它衡量显式分配的工作量，进程内存仍需独立采样。'],
  parse: ['复用运费规则','每笔订单都解析规则','每批只解析一次','同一批的 96 笔计费共用规则，换批仍要重新选择版本。'],
  workers: ['常驻工作线程','主线程逐项试算','四个线程分别计算','比较启动时间与一轮总耗时。若每次调用都建线程，表中的常驻池收益就不能直接套用。'],
  index: ['联合索引','全表扫描与临时排序','按买家和时间有序查找','SQL 次数不变。结合查询计划标记看每次 SQL 内部省下的扫描与排序。'],
  cursor: ['深分页游标','跳过前面数万条','从复合边界继续读取','两组都使用联合索引，差异来自翻页位置的定位方式。'],
  batch: ['消除 N+1 查询','按购物车行逐项查价','批量查价后按行重排','查询次数的下降幅度可能大于整体耗时降幅。读明细、映射和重排仍要花时间。'],
  prepare: ['预编译语句复用','每次写入前都编译','每批共用一次编译结果','两组写入行数和提交次数相同，变化集中在语句编译次数。'],
  commit: ['合并事务提交','每行单独提交','整批成功后提交一次','这里合并的是事务。与上一节的语句复用分开测，才能知道哪一项改变了耗时。'],
  cache: ['本地 LRU 缓存','每次重建商品页','按版本缓存有限份页面','热页命中能显著改变中位数。只要未命中仍占较大比例，P95 就可能继续落在慢路径上。'],
  coalesce: ['合并在途请求','12 人各自读取文件','3 个键各读一次','几位顾客共享同一条在途任务。下批到来时上一批的结果已经释放。'],
  stream: ['分块读取文件','读完整个文件再处理','逐块送入摘要计算','本例先看最大单块，再看 P95 和 P99。单块更小不保证文件能更早处理完。'],
  summary: ['销售看板预汇总','读取时重算门店总额','写明细时维护门店合计','计时段只读，额外的写入留在准备阶段。高写入占比或热点竞争可能改变选择。']
}
const focus = {
  parallel:'function before(', keepalive:'const before =', multiplex:'function before(',
  projection:'const before =', gzip:'const before =', compress:'if (variant ===',
  lookup:'const index =', topk:'const candidates =', aggregate:'if (variant ===',
  parse:'if (variant ===', workers:'function before(', index:'const indexSql =',
  cursor:'const byOffset =', batch:'const single =', prepare:'const shared =',
  commit:'function before(', cache:'function before(', coalesce:'function before(',
  stream:'function before(', summary:'const before ='
}
const sum = (c, side) => summarize(c.pairs.map(p => p[side]))
const scenarios = report.cases.map((c, i) => ({
  ...c, section: i + 3, group: i < 6 ? 0 : i < 11 ? 1 : i < 16 ? 2 : 3,
  before: sum(c, 'before'), after: sum(c, 'after'), info: notes[c.id], label: labels[c.id][0]
}))
const metric = (key, n) => key === 'rate' ? rate(n) : fmt(n)
const table = (heads, rows) => ({type:'table',heads,rows})
const code = (file, text, lang = 'js') => ({ type:'code', file, text:text.trimEnd(), lang })
const block = (kind, c) => ({type:'performance', kind, c})
const note = (title, text, tone='tip') => ({type:'note',title,text,tone})

export function addPerformance(add) {
  for (const file of ['README.md','bench.mjs','check.mjs','baseline.json','catalog.mjs','catalog.json','http-test.mjs',
    'compute-test.mjs','sql-test.mjs', ...ids.map(id => 'cases/' + id + '.mjs')]) {
    add('perf/' + file, read(file))
  }
}

function overview(esc) {
  const options = [['p95','P95 耗时'],['p50','P50 耗时'],['p99','P99 耗时'],['rate','吞吐量']]
  const renderValue = (c, col) => options.map(([key]) => {
    const a = c.before[key], b = c.after[key]
    const better = key === 'rate' ? b > a : b < a
    const change = (a === b ? '持平' : (b > a ? '↑ ' : '↓ ') + ratio(a,b))
    const value = col === 'change' ? change : metric(key, c[col][key])
    return `<span data-metric="${key}"${col === 'change' ? ' class="' + (better ? 'gain' : 'cost') + '"' : ''}>${value}</span>`
  }).join('')
  return `<div id="perf-map" data-view="p95">
   <div class="perf-controls">
     <div role="group" aria-label="实测指标">${options.map(([key,title]) => `<button type="button" data-show="${key}" aria-pressed="${key==='p95'}">${title}</button>`).join('')}</div>
     <label>范围<select id="perf-group"><option value="all">全部实验</option>${groups.map((g,i)=>`<option value="${i}">${g}</option>`).join('')}</select></label>
   </div>
   <div id="perf-unit" aria-live="polite">P95 耗时 · 毫秒，越低越好</div>
   <div class="perf-line perf-head"><b>实验与代码</b><span>优化前</span><span>优化后</span><span>变化</span></div>
   ${groups.map((group,i) => `<div data-area="${i}"><strong>${group}</strong>
    ${scenarios.filter(c => c.group === i).map(c=>`<a class="perf-line" href="#s20-${c.section}"><b>${esc(c.label)}</b>${['before','after','change'].map(k=>'<span>'+renderValue(c,k)+'</span>').join('')}</a>`).join('')}
   </div>`).join('')}
  </div>`
}
function comparison(c) {
  const a = c.before.p95, b = c.after.p95
  const wins = c.pairs.filter(p => summarize([p.after]).p95 < summarize([p.before]).p95).length
  const row = (name, n) => `<div class="casebar"><span>${name}</span><div><i style="width:${100*n/Math.max(a,b)}%"></i></div><b>${time(n)}</b></div>`
  return `<div class="casechart" id="perf-${c.id}"><div><strong>P95 耗时${a > b ? '下降' : '上升'} ${ratio(a,b)}</strong><small>优化后 P95 更低的轮次　${wins} / ${rounds}</small></div>
    ${row('优化前',a)}${row('优化后',b)}</div>`
}
function detail(c) {
  const rows = c.pairs.map((p,i) => {
    const a = summarize([p.before]), b = summarize([p.after])
    return `<tr><td>${i+1} · ${p.first === 'before' ? '先原版' : '先改版'}</td><td>${fmt(a.p95)}</td><td>${fmt(b.p95)}</td><td>${rate(a.rate)}</td><td>${rate(b.rate)}</td></tr>`
  })
  return `<details class="perf-detail"><summary>展开六轮实测明细</summary><div class="tbl" tabindex="0"><table><thead><tr><th>轮次</th><th>前 P95 / ms</th><th>后 P95 / ms</th><th>前 次/秒</th><th>后 次/秒</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></details>`
}
export function renderPerformance({kind,c}, esc, next) {
  if (kind==='map') return overview(esc)
  if (kind==='bars') return comparison(c)
  if (kind==='detail') return detail(c)
  if (kind==='jump') return `<div class="caselinks"><a href="#perf-${c.id}">实测结果</a><a href="#example-${next}">展开前后完整代码</a><a href="#edit-${next}">定位改动</a><a href="#s20-2">压测方法</a><a href="#s20-1">返回总表 ↑</a></div>`
  throw Error('未知性能组件 ' + kind)
}

const intro = {
  title: '实测总表 · 按瓶颈选实验',
  blocks: [
    '想看同一接口怎样逐步提速，可以直接打开[商品列表的四个版本](#s20-23)。若主要在等下游，从[并行读取](#s20-3)开始。主线程忙于查找商品，看[批量报价](#s20-9)。同一条 SQL 反复出现，看[购物车查价](#s20-16)。',
    '每行都能打开完整代码、逐轮数据与回退条件。**只比较同一行的两个版本。** 一次操作可能是一次请求、一页商品、一批写入或一次计算。箭头表示数值方向，耗时下降或吞吐上升时标为绿色。',
    block('map'),
    note('最小的响应体未必最快', '以[动态 gzip](#s20-7)为例。先看响应体字节，再切换 P95 与吞吐。本机回环很快，压缩和解压也要时间。真实用户是否受益，需用实际带宽、内容分布和客户端复测。', 'warn'),
    {type:'fig', id:'perf'},
    '定位请求等待可参照[慢跨度与事件循环](#s13-4)，判断数据库排队可对照[连接池案例](#s17-4)。先选一个最可能的原因，只改一个因素。量完它对业务端到端耗时的贡献，再考虑叠加第二项优化。',
    {type:'download'}
  ]
}
const method = {
  title: '复跑方法、环境与统计口径',
  blocks: [
    '打开示例项目，解压后进入含 perf 文件夹的 shop-api 根目录。只需 Node.js 24.24.0，可断网执行。实验使用本机随机回环端口、生成的临时文件与独立 SQLite 库，不读取业务数据库或环境凭据。只想看一项时，在命令末尾指定实验名。',
    code('终端 · 在 shop-api 目录执行', `node -v
# 复算随包记录，再按独立业务规则验算
node perf/check.mjs
node perf/http-test.mjs
node perf/compute-test.mjs
node perf/sql-test.mjs
# 先跑单项，再跑全部。每次单独保存结果
node perf/bench.mjs parallel
node perf/bench.mjs`, 'sh'),
    '运行完成后，当前目录会新增带时间戳的 perf-*.json。把该文件名传给 `node perf/check.mjs` 即可检查并复算。网页展示随包的 `perf/baseline.json`，切换指标只读取离线数据。要修改实验，先保存原结果，再在副本改一项参数、重新压测，避免混用两个版本的数据。',
    table(['本次实测','条件与边界'], [
      ['采集时间', report.start.slice(0,10)+'　'+report.start.slice(11,19)+' 至 '+report.end.slice(11,19)+' UTC。总表的 20 组数据来自同一次完整执行。综合实验单独计时。'],
      ['运行环境', 'Windows '+env.release+' '+env.arch+'，'+env.cpu+'，'+env.threads+' 个逻辑处理器，系统可见内存约 '+(env.ram / 2**30).toFixed(1)+' GiB。'],
      ['软件版本', 'Node.js '+env.node+'，V8 '+env.v8+'，SQLite '+env.sqlite+'。未固定 CPU 频率或独占机器。'],
      ['请求边界','回环 HTTP 客户端与服务端在同一进程。并行读取与 HTTP/2 两例用定时器构造上游等待，表中记录实际完成时间。文件与 SQLite、计算和缓存各用本节定义的操作单位。'],
      ['负载方式','固定并发的闭环压力。一个客户端完成本次工作后才发下一次。每组各热身一次，随后交替按先原版、先改版执行六轮配对。每轮重建状态，沿用同一 Node 进程。'],
      ['计时边界','准备时间从调用 setup 到服务可用。计时段包含取下一项、执行任务与收齐结果。单项耗时从调用 run 前到其返回，记录时转换为整数纳秒。校验与关闭在计时段外，纳秒是存储单位，不代表时钟精度。'],
      ['正确性',fmt(count)+' 对正式样本逐项深比较，另有热身与独立验算。任何异常、超时或结果差异都会使该次执行失败，不生成完整报告。表中全部为成功执行，不能据此推断生产错误率。']
    ]),
    '**怎样读表**　把同一版本六轮全部耗时从小到大排列，P95 取第 ⌈0.95 × 样本数⌉ 项，P50 与 P99 同理。每轮明细只用该轮样本。汇总吞吐为总成功操作数除以六轮计时秒数之和。变化比例使用未舍入值计算，低于 0.1 ms 的细项以微秒显示。每张明细表在计时均值以下列出单轮计数器，六轮不同时显示最小值至最大值。',
    '**怎样判断差异**　先看每轮方向是否一致。若少数异常点就能改变结论，增加样本并在独立进程重复。几微秒的计算可能受计时器、Promise、JIT、垃圾回收和保存返回值影响。小样本的 P99 尤其不稳定。固定并发会在系统变慢时自动减小发压速率，生产容量仍需[固定到达速率的复测](#s10-4)。',
    '**怎样读代码**　每个实验文件同时包含优化前 before 和优化后 after。相同的造数、业务输出和资源清理由两版共用。下面是通用压测器，后面每一节给出配套的完整模块。若只复制一个实验，把文件保存到代码栏所示路径，配合压测器和该实验名运行。',
    code('perf/bench.mjs', read('bench.mjs')),
    '原始 JSON 的 cases 数组按实验名排列。pairs 每项都有执行顺序 first、核对数 matched，以及两版各自的准备时间 setupMs、耗时 ms、按输入编号排列的 ns 样本和 stats 计数器。校验脚本同时检查压测器和实验源码摘要，避免把旧结果配给新代码。',
    code('perf/check.mjs', read('check.mjs'))
  ]
}
function evidence(c) {
  const sample = (side, field) => c.pairs.map(pair => field(pair[side]))
  const mean = values => values.reduce((s, x) => s + x, 0) / values.length
  const range = values => {
    const lo = Math.min(...values), hi = Math.max(...values)
    return lo === hi ? fmt(lo) : fmt(lo)+' 至 '+fmt(hi)
  }
  const both = fn => ['before','after'].map(fn)
  return table(['指标','优化前','优化后'],[
    ['总样本数', fmt(c.before.count), fmt(c.after.count)],
    ['吞吐量 · 次/秒',rate(c.before.rate),rate(c.after.rate)],
    ...['p50','p95','p99'].map(k=>[k.toUpperCase()+' 耗时',time(c.before[k]),time(c.after[k])]),
    ['每轮准备均值',...both(v=>time(mean(sample(v,r=>r.setupMs))))],
    ['每轮计时均值',...both(v=>time(mean(sample(v,r=>r.ms))))],
    ...Object.keys(c.pairs[0].before.stats).map(k=>[k,...both(v=>range(sample(v,r=>r.stats[k])))])
  ])
}
function explain(c) {
  const a = c.pairs[0].before.stats, b = c.pairs[0].after.stats
  const lines = [labels[c.id][3]]
  if (['projection','gzip'].includes(c.id)) {
    const x = a['响应体总字节'], y = b['响应体总字节']
    lines.push('第一轮响应体共减少 '+ratio(x,y)+'，平均每次少传 '+rate((x-y)/c.n)+' 字节。')
  }
  if (c.id==='cache') lines.push('第一轮命中率为 '+(100*(1-b['构建次数']/c.n)).toFixed(1)+'%。')
  if (c.id==='workers' || c.id==='compress' || c.id==='lookup' || c.id==='summary') {
    const total = side => c.pairs.reduce((sum,p)=>sum+p[side].setupMs+p[side].ms,0) / rounds
    lines.push('若每轮只服务这 '+fmt(c.n)+' 次操作，准备和执行合计的每轮均值为 '+time(total('before'))+' → '+time(total('after'))+'。')
  }
  const {before:a1,after:b1} = c
  if (b1.p99 > a1.p99) lines.push('这次 P99 上升了 '+ratio(a1.p99,b1.p99)+'，需检查慢样本和系统负载，不能据此声称尾延迟全面改善。')
  return lines.join('')
}
function lesson(c) {
  const { info, id, n, concurrency, warmup } = c
  return { title:info.title, blocks:[
    block('jump',c), info.symptom,
    table(['优化前','优化后'],[[labels[id][1],labels[id][2]]]),
    info.mechanism,
    '**实测负载**　'+info.workload+' 每版先热身 '+fmt(warmup)+' 次，正式每轮 '+fmt(n)+' 次，并发 '+concurrency+'。',
    block('bars',c),evidence(c),block('detail',c),
    '**读数与取舍**　'+explain(c),
    '**完整实现与复跑**　在项目根目录运行 `node perf/bench.mjs '+id+'`。两版共用以下完整文件，计时方法见[压测器](#s20-2)。',
    {...code('perf/cases/'+id+'.mjs', read('cases/'+id+'.mjs')), focus:focus[id]},
    '**怎样验收**　'+info.verify,
    note('适用边界与回退',info.caveat,'warn'),
    '[返回实测总表](#s20-1)　·　[下一节　'+(scenarios[c.section-2]?.label ?? '商品列表综合实验')+'](#s20-'+(c.section+1)+')'
  ] }
}
function catalogLesson() {
  const versions = ['A　原始查询','B　加联合索引','C　只取卡片字段','D　缓存响应体']
  const stages = versions.map(name=>{
    const runs = catalog.rounds.flat().filter(r=>r.stage===name[0])
    return { name, runs, stats:runs[0].stats, ...summarize(runs) }
  })
  const [a,b,c,d]=stages
  return {
    title:'综合实战 · 一个商品列表接口的四个版本',
    blocks:[
      '列表页只展示 32 张商品卡片，服务端却要把每件商品的长说明一起取出来。下面连续改同一个 GET /catalog 接口，每一步保留上一步的改动。**先检查哪一步最值得做，再决定是否继续。**',
      {type:'flow',items:['A　读整行','B　加索引','C　精简字段','D　复用响应']},
      '**本机实测**　P95 从 '+time(a.p95)+' 降到 '+time(d.p95)+'，下降 '+ratio(a.p95,d.p95)+'。固定并发下的成功吞吐从每秒 '+rate(a.rate)+' 次升至 '+rate(d.rate)+' 次。每个版本都对照独立公式检查返回卡片的编号、标题、金额及顺序。',
      table(['累计版本','P50 / ms','P95 / ms','P99 / ms','次/秒'],stages.map(s=>[s.name,fmt(s.p50),fmt(s.p95),fmt(s.p99),rate(s.rate)])),
      '**A → B　先缩小检索范围。** 12,000 件商品分在 16 类中，按类别筛选，再按分数与编号倒序取前 32 件。增加 (category, score DESC, id DESC) 索引。两版的 SQL 次数和响应体总量都相同，P95 降低 '+ratio(a.p95,b.p95)+'。查询计划断言会检查是否使用了新索引。',
      '**B → C　减少无用字段。** 将 SELECT * 改成只取 id、title、cents，服务器也只传这三项。客户端获得同样的卡片。每个响应平均从 '+fmt(b.stats['响应体总字节']/catalog.n)+' 字节降到 '+fmt(c.stats['响应体总字节']/catalog.n)+' 字节。这一步同时减少了数据库取值、序列化、传输和解析，不能只归功于网络。',
      '**C → D　复用公开响应。** 每个分类第一次请求查库，保存已序列化的字节。后续同一分类直接写回。每轮 512 次请求只查 16 次，命中 496 次，P95 再降 '+ratio(c.p95,d.p95)+'。命中后仍需完成 HTTP 读写与客户端解析。下面按单轮列出资源计数，准备时间为四轮均值。',
      table(['累计版本','准备 / ms','SQL 次数','响应体字节','命中数'],stages.map(s=>[s.name,fmt(s.runs.reduce((acc,r)=>acc+r.setupMs,0)/s.runs.length),fmt(s.stats['SQL 次数']),fmt(s.stats['响应体总字节']),fmt(s.stats['缓存命中数'])])),
      '**怎样压测**　'+catalog.start.slice(0,10)+' '+catalog.start.slice(11,19)+' UTC，在同一台机器上使用 Node.js '+catalog.node+'，客户端与服务端使用回环 HTTP 和 SQLite 内存库。每版热身 64 次，之后 4 轮轮换先后顺序。每阶段从新库、空缓存和冷连接开始。8 个客户端按编号轮询分类，每版每轮 512 次，共核验 8,192 次正式请求。计时包括首次建连、查询、组装、传输和客户端获得卡片。建库、创建索引和启动服务计入准备时间。',
      table(['执行顺序','A P95','B P95','C P95','D P95'],catalog.rounds.map((row,i)=>[row.map(r=>r.stage).join(' → '),...stages.map(s=>time(summarize([s.runs[i]]).p95))])),
      note('什么时候停在 C 版','本例只有 16 个公开分类、一个只读快照，缓存命中率很高。真实商品可能因门店、语言或会员而异。若无法完整区分这些条件，或不能在变价后及时失效，先保留 C 版。上线还应检查并发写入和冷缓存重新填充时的负载。','warn'),
      '**完整代码**　保存下面的单文件即可独立运行 `node perf/catalog.mjs`，结果写入新的 catalog-*.json。随包原始记录在 `perf/catalog.json`。按需用 `node perf/check.mjs` 加结果文件名复算。',
      code('perf/catalog.mjs',read('catalog.mjs')),
      '[返回实测总表](#s20-1)　·　[下一节　上线验收](#s20-24)'
    ]
  }
}
const finish = {
  title:'上线前复测与回退清单',
  blocks:[
    '用一次真实的看板请求串起这些实验。先把总耗时拆成连接排队、查询、聚合、序列化和传输。若查询占大头，先对照联合索引与预汇总的适用范围。若 JSON 在服务端已经很快，慢在接收与解析，就优先测字段裁剪。不要把多项实验的提速倍数相乘。',
    '**估算上限**　假设一条串行路径耗时 100 ms，其中查价占 30 ms。即使查价提速 10 倍，总耗时也只能降到 73 ms，整体约为原速度的 1.37 倍。这是演算示例。存在并行等待时，应按最晚完成的依赖重新画出关键路径。',
    table(['阶段','需要记录','何时停止'],[
      ['基线','同一数据快照、机器配额、读写比、热点比例、连接池和缓存初始状态。区分冷启动与稳态。','两组数据量或命中分布不同，先重建可比环境。'],
      ['逐级加压','固定到达速率，记录实际发出量、完成量、排队、超时、丢弃、P50/P95/P99 和每千次成功操作成本。','压力机先饱和、队列持续增长或出现结果差异，停止加压。'],
      ['灰度','用稳定的用户分组观察同一时段的对照组和改版。按接口、状态码、租户、地区分层，给样本量留出时间。','发生越权、错单或重复扣减立即回退。尾延迟与错误率超过团队事先设定的预算也要暂停。'],
      ['回退后','核实原代码、旧数据格式与未完成任务仍兼容。重放或对账前标明截止点。','缓存未失效、事件积压或汇总偏差仍在增长，继续隔离受影响路径。']
    ]),
    {type:'check',items:[
      '写明一项可验证的假设、一个主要指标和允许的退化范围。',
      '用独立预期验证业务语义，覆盖失败、重试、权限和数据边界。',
      '保留完整输入、版本、压测命令和每轮原始记录，检查最慢的请求。',
      '复测 CPU、内存、I/O、连接池、锁等待、冷启动和下游压力。',
      '将本机实验迁移到真实驱动、代理和相近数据量的隔离副本。',
      '小范围放量并保留回退入口，检查数据对账和恢复后的延迟。'
    ]},
    '继续阅读[容量估算](#s14-1)、[事务边界优化](#s16-6)与[生产故障案例](#ch17)，或[回到本章实测总表](#s20-1)。'
  ]
}
export default [{
  id:20, title:'后端性能优化实战',
  lead:'接口慢，先分清时间花在等待、计算还是数据访问。本章用 '+ids.length+' 组可复跑的本机实验对照优化前后的完整实现，共核对 '+fmt(count)+' 对结果。负载使用合成业务数据，实测范围限于本机环境。[查看复跑步骤](#s20-2)',
  sections:[intro, method, ...scenarios.map(lesson), catalogLesson(), finish]
}]

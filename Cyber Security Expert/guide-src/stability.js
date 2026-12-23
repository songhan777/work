// 澄川科技的模拟服务。分钟窗口从已对账的业务记录计算。
glossary.push(...[
 ['SLI','Service Level Indicator','服务水平指标，如有效提交成功率'],
 ['SLO','Service Level Objective','服务水平目标，需要约定窗口和分母'],
 ['P95','95th Percentile','第 95 百分位数。本文用它描述提交耗时分布'],
 ['PDB','Pod Disruption Budget','Pod 干扰预算，用于限制部分自愿中断'],
 ['HPA','Horizontal Pod Autoscaler','按指标调整工作负载副本数的水平自动扩缩器'],
 ['QPS','Queries Per Second','每秒查询数，使用前先约定计数对象'],
 ['OTel','OpenTelemetry','用于采集、处理和导出遥测数据的可观测性框架'],
 ['PromQL','Prometheus Query Language','Prometheus 时序指标查询语言']
]);
glossary.sort(([a],[b])=>a.localeCompare(b,'en'));
const reliabilityDocs=[
 ['Google SRE · 服务水平目标','https://sre.google/workbook/implementing-slos/'],
 ['Google SRE · 错误预算政策示例','https://sre.google/workbook/error-budget-policy/'],
 ['Google SRE · 灰度发布','https://sre.google/workbook/canarying-releases/'],
 ['Google SRE · 防止级联失败','https://sre.google/sre-book/addressing-cascading-failures/'],
 ['Kubernetes · 拓扑分布','https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/'],
 ['Kubernetes · 启动、就绪与存活探针','https://kubernetes.io/docs/concepts/workloads/pods/probes/'],
 ['Kubernetes · PDB 与中断限制','https://kubernetes.io/docs/concepts/workloads/pods/disruptions/'],
 ['Kubernetes · HPA 扩缩容','https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/'],
 ['Google SRE · 监控四个关键信号','https://sre.google/sre-book/monitoring-distributed-systems/'],
 ['OpenTelemetry · 指标、日志与追踪','https://opentelemetry.io/docs/concepts/signals/'],
 ['Prometheus · 直方图与分位数','https://prometheus.io/docs/practices/histograms/'],
 ['Alertmanager · 分组、路由与抑制','https://prometheus.io/docs/alerting/latest/alertmanager/'],
 ['Google SRE · 基于错误预算的告警','https://sre.google/workbook/alerting-on-slos/'],
 ['Google SRE · 协作处置','https://sre.google/sre-book/managing-incidents/'],
 ['Google SRE · 复盘与改进','https://sre.google/sre-book/postmortem-culture/'],
 ['Prometheus · 监控告警链路本身','https://prometheus.io/docs/practices/alerting/']
];
function citations(items){
 const urls=new Set();
 return '<div class="related opsrefs">'+items.map(item=>{
 const [name,url]=typeof item==='number'?reliabilityDocs[item]:item;
 if(urls.has(url))return '';urls.add(url);return ext(url,name)
 }).join('')+'</div>'
}
const replaySeries=Array.from({length:24},(_,minute)=>{
 let total=0,errors=0;
 for(let i=minute-5;i<minute;i++){total+=i<0?100:200;if(i>=0&&i<8)errors+=8}
 return [total,errors]
});
function replayChart(){
 const x=i=>67+32*i,y=v=>222-40*v;
 const pts=replaySeries.map(([n,e],i)=>[x(i),y(100*e/n)]);
 return fig('订单提交错误率 · 最近 5 分钟','每分钟计算一次，横轴为窗口结束时刻。蓝线按业务分钟账本汇总，橙色虚线为 1% 提醒线。浅色区域表示按账本计算的告警时段，圆点标出所选时刻。',288,()=>{
 const path=pts.map(([a,b])=>a+' '+b).join(' L');
 return `<rect x="${x(6)}" y="38" width="${x(12)-x(6)}" height="184" rx="4" fill="var(--sand)"/>`+
 [0,1,2,3,4].map(v=>txt(37,y(v)+5,v+'%',14,'soft')+`<path d="M67 ${y(v)}H803" stroke="var(--border)"/>`).join('')+
 `<path d="M67 ${y(1)}H803" stroke="var(--amber)" stroke-width="2" stroke-dasharray="6 5"/>
 <path d="M${path} V222H67Z" fill="var(--blue)" opacity=".08"/>
 <path d="M${path}" fill="none" stroke="var(--blue)" stroke-width="3.6" stroke-linejoin="round"/>`+
 [[1,'暂停扩量'],[6,'告警触发'],[12,'告警解除'],[23,'业务验收']].map(([i,t])=>txt(x(i),32,t,14,'ink',600,i===23?'end':'middle')+`<path d="M${x(i)} 42V222" stroke="var(--wire)" stroke-dasharray="3 5"/>`).join('')+
 [0,3,6,9,12,15,18,21,23].map(i=>txt(x(i),258,'10:'+pad(i),14,[0,6,12,18,23].includes(i)?'soft':'soft detail-tick')).join('')+
 pts.map(([a,b],i)=>`<circle cx="${a}" cy="${b}" r="${i===6?6:3.4}" fill="var(--blue)" stroke="var(--surface)" stroke-width="1.4"/>`).join('')+
 `<g class="play-cursor"><path stroke="var(--teal)" stroke-width="2" d="M${x(6)} 37V224"/><circle cx="${x(6)}" cy="${pts[6][1]}" r="7.5" fill="var(--teal)" stroke="var(--surface)" stroke-width="3"/></g>`
 },'replay-figure')
}
function replayPanel(){
 return part('replay','值班演练 · 新版本上线后下单失败',`<p>10:00，订单服务把 5% 的流量交给新版。10:01，灰度组有 10 笔有效提交，其中 8 笔失败。旧版同时处理的 190 笔全部成功。值班员应立刻暂停扩量，保留对照数据并启动已批准的回退流程。</p>
 <div class="sim" data-series='${JSON.stringify(replaySeries)}'>
 <div class="sim-top"><span>订单服务　/　账本回放</span><b id="ops-alert">告警中</b></div>
 <div class="sim-stats" aria-live="polite"><div>时刻<strong id="ops-time">10:06</strong></div><div>窗口失败数 / 提交数<strong id="ops-count">40 / 1,000</strong></div><div>窗口错误率<strong id="ops-rate">4.00%</strong></div></div>
 ${replayChart()}
 <div class="scrub"><label for="ops-range">回放时刻</label><input id="ops-range" type="range" min="0" max="23" step="1" value="6" aria-valuetext="10:06"><output for="ops-range">10:06</output></div>
 <div class="moments">${[[0,'发布'],[1,'停扩量'],[6,'告警'],[8,'回退完成'],[12,'解除'],[23,'验收']].map(([m,k])=>`<button data-minute="${m}" aria-pressed="${m===6}">10:${pad(m)} ${k}</button>`).join('')}</div>
 <p id="ops-action" aria-live="polite">错误率已连续 5 分钟超过 1%。通知关联到正在处理的事件，确认回退进度，不重复派单。</p>
 </div>
 <p>本演练采用独立模拟样本。09:55 至 10:00 每分钟提交 100 笔、全部成功。随后每分钟 200 笔，至 10:08 前每分钟失败 8 笔，共 64 笔。10:08 后连续 15 分钟共 3,000 笔成功。每个窗口包含开始时刻，不含结束时刻。图中告警按账本精确计数模拟，通知到达时间另计。</p>`+
 note('10:12 和 10:23 有什么区别','10:12 的窗口仍有 8 笔失败，0.8% 已低于告警阈值。10:23 才满 15 分钟观察期，还要核对受影响订单、支付回执、队列与审计记录，由业务负责人签收。')+
 `<p><strong>为什么实测会提前一分钟解除？</strong>同一批订单按整分钟抓取累计计数器，Prometheus 3.5.1 在 10:06 触发，10:11 解除。此时账本仍为 16 / 1,000。PromQL 的 5 分钟区间左开右闭，只取到 10:07 至 10:11 的 5 个采样点，4 段增量为 8 / 800。经 increase 外推后为 10 / 1,000，正好 1%，已不满足严格大于 1% 的条件。抓取相位、缺样或重启均会影响结果。</p>
 <div class="related">${link('ops-timeline','查看关键时刻的处置记录')}${link('ops-rules','查看告警规则与测试')}${link('ops-runbooks','按故障现象排查')}</div>`)
}
function stabilityGoal(){
 return part('service-objectives','先约定怎样才算稳定',
 `<p>把一次有效下单从用户入口追踪到订单落库。服务水平指标（SLI）描述实际表现，服务水平目标（SLO）明确统计窗口和达标条件。下列数值供澄川科技演练使用，实际阈值需结合业务损失、历史基线和容量验证确定。</p>`+
 table('订单链路的稳定性约定','指标|统计口径|示例目标|谁复核，如何验证',[
 ['提交成功率','滚动 30 天。约定时限内取得可查询订单号且已持久化的有效提交数 ÷ 全部有效提交数。','≥99.9%','产品与订单团队对照入口请求账本、落库结果及客户端超时记录。'],
 ['提交耗时 P95','滚动 30 天，入口收到请求到返回明确结果或到达超时时限。另看成功和失败分布。','≤800 毫秒','平台团队合并所有实例的直方图桶再计算，保留 800 毫秒边界，禁止平均各实例的 P95。'],
 ['交易正确性','每天全量按订单与支付流水对账，关键动作近实时核验。','重复扣款与已确认账实不符均为 0','财务和业务逐笔核验。发现不一致立即启动 P1，暂停受影响写入并保全记录。'],
 ['灾备恢复','从中断计至业务签收。按最近一致交易计算可容忍的数据缺口。','RTO ≤60 分钟，RPO ≤5 分钟','平台与业务每季度联合演练，同时验证账务正确、单一写入与回切。']
 ],['16%','33%','18%','33%'])+
 note('避免低估失败','按业务幂等键去重。明确拒绝的无效参数、已确认的库存不足及独立演练流量不进入有效提交分母。有效请求的误拦、超时、内部错误及依赖故障均计失败。结果未知时先列为待核，超过约定决策时限按失败计入体验指标。业务账务仍须逐笔核对。入口不可达时，应用指标可能没有记录，必须另用外部探针和客户端遥测判断。')+
 `<div class="budget-lab"><h4>错误预算计算器</h4><p>以滚动 30 天恰好 1,000,000 笔有效提交为例，99.9% 的目标允许最多 1,000 笔失败。拖动滑块，查看发布决策如何变化。</p>
 <div class="budget-line"><label for="ops-fail">已失败 <b id="failed-label">720</b> 笔</label><span id="ops-availability">成功率 99.928%</span></div>
 <input id="ops-fail" aria-label="已失败笔数" type="range" min="0" max="1500" step="1" value="720">
 <div class="budget-line"><small>0 笔</small><small>上限 1,000 笔</small><small>1,500 笔</small></div>
 <div class="budget-feedback" role="status"><strong id="ops-left">还可容纳 280 笔失败</strong><span id="ops-budget-action">预算已使用 72%。满足灰度条件后可按计划发布。</span></div></div>
 <p>示例发布策略按预算使用量划分。低于 80% 时走常规审批，达到 80% 后收紧非必要变更，达到 100% 时暂停普通发布，优先修复可靠性。紧急安全修复仍需风险评估、审批及回退方案。出现账务差异、合法交易被误拒或重大安全风险时，即使预算充足也要停下核查。</p>
 <p>上述预算按提交次数计算，不能直接换算为停机时长。每次计算都要同步更新滚动窗口的总量和失败数。失败预算有余额时，仍需单独检查 P95 和交易正确性。服务恢复时限与数据恢复点单独验收。</p>`+
 citations([0,1,12]))
}


function resilience(){
 return part('resilience','怎样降低故障发生率和影响范围',
 fig('双故障域与异地灾备的容错边界','这是生产和灾备集群的局部示意。实线表示交易访问，虚线表示受控复制。非生产集群仅用于测试。备用数据库和灾备副本均不得与主库同时接受业务写入。',338,()=>{
 const row=(x,n,a,b,c=0)=>node(x,n,208,a,b,c);
 return row(420,47,'受控入口','健康检查 · 按版本分流')+
 row(148,151,'生产故障域 A','订单副本 × 3')+row(420,151,'生产故障域 B','订单副本 × 3')+
 row(148,271,'生产库写入端','主库 · 唯一写入路径',2)+row(420,271,'跨域备用库','校验复制进度',2)+
 row(692,151,'异地灾备集群','隔离验证 · 待命',1)+row(692,271,'异地恢复副本','一致点与密钥可用性',1)+
 line('M420 82V96H148V114')+line('M420 82V114')+line('M148 186V234')+line('M420 186V207H205V234')+
 line('M253 271H313',1)+line('M525 271H585',1)+line('M692 236V188')+
 txt(692,84,'异地站点',15,'green',650)+txt(285,324,'公有云生产集群 · 两个独立故障域',14,'soft')
 })+
 note('容量要按故障后的可用资源计算','假设隔离压测表明，每个副本在目标延迟下能稳定完成每秒 120 笔，预测峰值每秒 300 笔。失去一个故障域后，剩余 3 个副本可承载每秒 360 笔，比预测峰值多 20%。这只是应用层估算。还要在同样负载下检验数据库、连接池和下游服务，任一环节先饱和都要重算。')+
 table('上线前的保障与验收','关键环节|具体做法|验证方式与停止条件',[
 ['副本和故障域','平台组配置拓扑分布，核对每个域的真实调度数量。用 Pod 干扰预算限制计划维护造成的并发下线。','在隔离环境演练单域退出，检查剩余容量与延迟。PDB 不能阻止机房断电等非自愿中断。'],
 ['健康检查','启动探针给初始化留出时间，就绪探针决定能否接流量，存活探针仅判断本进程是否需要重启。','模拟共享依赖变慢。不能因一个下游异常让所有副本同时重启。新副本就绪后再逐步放量。'],
 ['容量和扩缩容','提前按峰值预热，HPA 结合资源利用率和业务负载扩缩。用数据库连接总额度反推副本上限。','压测升峰与降峰。若副本增加而连接等待继续增长，暂停扩容，转查瓶颈。保留回退和应急副本余量。'],
 ['外部依赖','设定端到端超时，把剩余时限分给各次调用。仅重试可安全重复的操作，限制次数和总时长，加入随机退避。','模拟下游超时。推荐位故障可隐藏，支付结果未知时展示“处理中”，查原单并对账，禁止盲目再次扣款。'],
 ['消息与数据','订单状态和待发送事件同事务持久化。消费者按事件编号去重，重试有上限，失败消息进入受控待核队列。','用重复、延迟和乱序回执演练。核实每个业务动作只生效一次，积压清空且资金与库存一致。'],
 ['版本和配置','发布前锁定制品、开关、上一版配置和负责人。数据库结构先兼容旧版本，再逐步迁移。上线前验证旧版已预热且能接管全量。','按 5%、25%、100% 灰度，每批按下方门槛验收。合法订单误拒或账实不符立即停止。错误率比基线高 0.5 个百分点持续 5 分钟也停止。'],
 ['不可逆写入','应用回退与数据恢复分开审批。迁移后若旧版不再兼容，隔离受影响写入，按已验证的向前修正方案处理。','在副本演练恢复点与对账。不能确认一致性时保留证据、暂停切换并升级事件指挥。']
 ],['19%','41%','40%'])+
 `<p><strong>放量与恢复门槛</strong>　每批观察至少 15 分钟，新版至少 100 笔有效提交。灰度时对照同区域、同渠道旧版，满量时对照发布前留存的同等负载基线。回退后从旧版全量接管起重新观察至少 15 分钟，累计至少 1,000 笔。两种验收均要求窗口成功率 ≥99.9%、P95 ≤800 毫秒，权限、对账和独立交易复测通过。低流量延长观察，触发止损时立即行动。短窗口用于决策，30 天目标另算。</p>
 <div class="related">${link('change','生产变更和回退流程')}${link('case-10','异地恢复演练')}${formLink(10)}</div>`+
 citations([2,3,4,5,6,7]))
}
function observability(){
 return part('ops-monitor','怎样监控服务和用户体验',
 fig('从业务信号到值班回执','蓝色节点产生数据，中间层存储并关联，绿色节点负责判断和通知。实线表示主路径，虚线表示独立通知路径。按统一时钟、服务名和版本定位同一时间段的变化。',338,()=>{
 const nodes=[
 ['外部探针','访问入口 · 模拟提交','业务埋点','提交计数 · 耗时桶','日志与追踪','脱敏事件 · 调用耗时'],
 ['探针监测端','独立于生产集群','Prometheus','抓取 · 规则评估','查询与关联平台','日志索引 · 链路追踪'],
 ['备用通知通道','生产监测失联时升级','Alertmanager','路由 · 分组 · 去重','值班与工单','确认影响 · 记录回执']
 ];
 return nodes.map((r,i)=>[0,1,2].map(j=>node(142+278*j,50+115*i,233,r[2*j],r[2*j+1],i===2?1:i===1?2:0)).join('')).join('')+
 ['M142 85V128','M420 85V128','M698 85V128','M420 200V243','M698 200V243','M538 280H579'].map(d=>line(d)).join('')+
 line('M142 200V243',1)+line('M260 165H301')+line('M142 315V329H698V316',1)
 })+
 ordered(['由产品、平台和安全组共同定义有效提交、业务拒绝和系统错误。入口按幂等键关联结果，在受控账本内去重后再产生计数器。记录环境、区域、服务与版本等有限标签。订单号、用户号和追踪号不放进指标标签。','在两个独立位置用专用演练账户检查 DNS、证书、登录、提交和查询。流量走受控测试通道，禁止真实扣款，清理演练数据并排除在真实交易指标之外。','用 OpenTelemetry 关联网关、订单、消息与数据库耗时。在脱敏日志里记录追踪号、版本、状态和异常类别。对高延迟和错误样本保留调查证据，限制查询权限与保留期限。','在 Grafana 或现有监控平台将交易成功率、P95、请求量、资源饱和度和发布标记放在同一时间轴。由全局下钻到区域、版本、实例，再从脱敏样本看调用链。','每班发送带测试标识的通知，验证采集、规则、路由、主备签收与恢复消息。另设独立监测端检查心跳。监控平台不可用时切换备用通道，保留人工核对记录。'])+
 table('值班看板与处置门槛 · 内部示例','观察对象|触发条件|值班动作与责任人',[
 ['流量与入口','最近 5 分钟提交量较过去 4 周同星期、同时间段中位数下降超过 50%，基准至少 100 笔。两个地点连续两轮合成交易失败时不等窗口结束。','平台组先核对网关计数、探针和客户端。流量为零时比较预期、入口故障和遥测中断，不将空图判作健康。'],
 ['错误与慢性退化','每分钟评估最近 5 分钟。至少 100 笔且失败占比 >1%，持续 5 分钟告警。另查最近 1 小时和 6 小时是否都超过 0.2%，各至少 1,000 笔。','订单值班人核对新旧版本与业务拒绝。慢性超标开整改单。仅有短时门槛会漏掉持续小幅退化。'],
 ['延迟与长尾','最近 5 分钟至少 100 笔，800 毫秒内完成的占比低于 95%，持续 10 分钟。另查失败请求耗时，避免快速失败拉低整体延迟。','研发从慢请求样本区分连接等待、数据库执行、队列和外部调用。重大用户影响立即升级。'],
 ['资源饱和度','连接池占用 >85% 且获取连接等待 P95 >100 毫秒持续 5 分钟。同步看处理器限流、内存、磁盘和重启。','平台组与数据库管理员核对连接总额和阻塞。保留可用连接给关键交易，避免同时扩大所有连接池。'],
 ['积压和正确性','最旧待处理消息超过 120 秒立即告警。积压连续 3 分钟增长也要排查，即使消息尚未超龄。已确认重复扣款或账实不符立即升级。','消息服务负责人对比进出速率、失败队列与下游容量。财务逐笔核对状态，先确认幂等再补偿。'],
 ['监测链路','任一结果计数器或关键耗时桶近 3 分钟无样本。另查目标清单、抓取正常率、查询时延与值班通知回执。','运维值班切换备用监测，核对业务账本。审计入库延迟和业务指标缺失使用各自的计时条件。']
 ],['20%','40%','40%'])+
 note('收到什么样的告警才有助于处置','值班人员结合告警和业务账本补齐通报，写明 10:06、生产订单服务、近 5 分钟失败 40/1,000、受影响版本、变更单、对照组结果、值班人和回退入口。按服务、环境、区域与症状合并重复通知，保留原始明细。维护静默有负责人、对象和到期时间。业务中断和账务异常走独立升级通道。')+
 `<p>下方订单文件覆盖短时失败率、延迟、结果序列缺失和耗时桶缺失。流量基线、慢性退化、资源、队列与对账需另接数据源并测试。告警的 warning 和 critical 是路由标签，事件等级由业务影响决定。</p>`+
 citations([8,9,10,11,12,15]))
}
function stabilityRulesPanel(){
 const yaml=(value,id,file)=>block(value,'yaml',id,file);
 return part('ops-rules','可验证的监控规则',
 `<p>先下载前两个文件复现订单测试。第 8 组对应上方回放，测试的第 0 分钟为 09:55，第 11 分钟触发，第 16 分钟解除。各组只断言列明的告警或查询，单项测试省略的指标可能产生其他缺失告警。</p>`+
 note('本机复验记录','Prometheus 与 promtool 3.5.1 识别 2 条记录规则、6 条告警。订单与审计的 17 组测试、44 项断言通过。另用两实例直方图测试 5 种分布，逐分钟核对 24 个回放点。')+
 ordered(stabilityRules.usage)+
 info('orders-rules','订单失败率、延迟与数据缺失告警',yaml(stabilityRules.rules,'orders-main','orders.rules.yml'),false,'01')+
 info('orders-tests','13 组订单告警测试与灰度回放',yaml(stabilityRules.tests,'orders-fixture','orders.test.yml'),false,'02')+
 info('orders-hist','按服务聚合 P95 耗时查询',
 `<p>示例假设每个实例都暴露使用秒为单位的经典直方图 <code>orders_submit_duration_seconds</code>，各实例统一设置 0.4、0.8、1.6、3.2 秒等有限桶及 +Inf 桶。若 0.8 是最大有限边界，P95 落在 +Inf 桶时函数仍会返回 0.8。看板用下方查询估计最近 5 分钟 P95，门槛告警直接比较 0.8 秒桶与总数桶的增量。</p>`+
 block(`# 在 Prometheus 表达式浏览器以即时查询执行
histogram_quantile(
  0.95,
  sum by (job, le) (
    rate(orders_submit_duration_seconds_bucket{job="orders"}[5m])
  )
)`,'promql','orders-p95')+
 fields([['验证','两实例合计每分钟 100 笔，90 笔在 0.8 秒内完成，其余在 1.6 秒内完成。按桶内线性插值，P95 约 1.2 秒。删掉 0.8 以上的有限桶会误显示为 0.8 秒，比例告警仍能发现超标。'],['使用边界','这是短窗口排障查询。30 天报告需汇总全窗口的桶增量或从完整交易账本重算，不能把每 5 分钟的 P95 直接取平均。无观测时可能返回非数值或空向量，显示为无数据。'],['回退','适用于 Prometheus 3.x 的经典直方图。查询只读。上线到看板前保留上一版面板，若查询成本过高则恢复旧版，检查标签数量和采样范围。']]),false,'03')+
 info('audit-tests','4 组审计采集告警测试',codeLink(11)+
 `<p>把示例 11 保存为 <code>audit.rules.yml</code>，将下方文件放在同一目录。依次运行 <code>promtool check rules audit.rules.yml</code> 和 <code>promtool test rules audit.test.yml</code>。覆盖正常、抓取失败、目标全部缺失及部分移除。最后一种情况两条告警都不触发，要依靠预期目标清单另查。</p>`+
 yaml(stabilityRules.auditTests,'audit-fixture','audit.test.yml'),false,'04')+
 fields([
 ['服务端实测','保持原规则间隔与等待时间，每秒抓取一次模拟数据。持续 2% 订单失败并让审计端返回 HTTP 503，观察两条告警的等待与触发。恢复抓取和正常下单后，分别核查告警解除及规则健康状态。'],
 ['通知实测','另一次试验从启动时就省略 error 序列，在收到告警后恢复它。Alertmanager 0.28.1 向本机 Webhook 发送 firing 和 resolved，告警指纹、作业标签与摘要核对一致。接收器启用了 send_resolved。未向外部联系人发送消息。'],
 ['收不到通知时','按顺序检查目标最近一次抓取、规则求值错误、Alerts 页状态、Alertmanager 路由与静默、接收器响应码及值班回执。每步记录时间和告警标签。告警持续但无人签收时，立即走备用通道。']
 ])+citations(stabilityRules.sources))
}


function controlHealth(){
 return part('ops-controls','安全组件出故障时怎样保住交易',`<p>每轮安全变更都做两种测试。合法交易应能完成，未获授权的操作仍应被拒绝。需要降级时保留身份核验、支付校验和必要审计。以下阈值是澄川科技的演练假设，引用的产品资料用于说明监测与验证方法。</p>`+
 note('变更后同时复测业务和监控','在本手册的单节点 Kubernetes 实测中，订单 Pod 就绪，网关仍能连接订单端口，独立监控 Pod 却被入站策略拦截。发布时要从真实采集位置复测，核对最近样本和缺失告警。审计规则撤销后仍应保留采集服务，检查队列是否积压、丢失数是否增长。')+
 `<div class="related">${codeLink(8)}${codeLink(5)}${link('sample-tests','查看隔离验证记录')}</div>`+
 controlContinuity.map(([title,signal,protect,response,verify],i)=>info('ops-control-'+(i+1),title,fields([['监控信号',signal],['日常预防',protect],['处置与责任',response],['恢复验收',verify]])+citations([controlSources[i]]),i===0,pad(i+1))).join(''))
}
function responseBook(){
 return part('ops-runbooks','收到告警后的处置顺序',
 flow('故障处理与恢复决策','签收和定位/时间、区域、版本|判断业务影响/定级并明确指挥|限制影响范围/暂停扩量或批准回退|验证可能原因/比对正常组与异常组|确认业务恢复/指标、订单和审计|签收并复盘/整改人、时限与复验','实线表示正常处理顺序。恢复验证未通过时，按虚线返回控制影响范围的步骤，重新评估风险和处置方案。','影响仍在，重新处置',true)+
 ordered(['先保留第一条异常信号、上一稳定版本和最近变更。值班人用独立探针与业务账本判断影响，不以单张面板定级。','P1 涉及核心交易广泛中断、账实不符或有可信证据显示敏感数据持续外流，5 分钟内确认接手。P2 局部影响且有安全替代路径，15 分钟内接手，影响扩大或控制失效立即升 P1。P3 非关键异常且暂未影响业务，工作时段 4 小时内签收。情况不清先按较高等级响应。','事件指挥负责优先级与授权，平台组执行回退和容量调整，研发验证原因，业务与财务核账，记录员维护同一条时间线。发现疑似入侵、敏感数据外泄或未授权写入时，同步启动安全事件响应并保全证据。','从首次检测起计接手时间，主班无回执立即呼叫备班。按变更单执行影响最小、可回退的措施。每次写清预期指标变化、观察窗口和撤销条件。P1 每 15 分钟、P2 每 30 分钟更新影响、已做动作和下一次更新时间。','用独立入口复测下单、查询、退款和重复提交。确认成功率、延迟、积压与审计恢复，逐笔处置结果未知的交易。达到观察时长和样本门槛后由业务负责人签收，重新发布要另走审批。'])+
 note('内部通报示例','10:06，订单提交局部受影响，初定 P2。最近 5 分钟失败 40 笔，共 1,000 笔。异常集中于新版，扩量已暂停，旧版接管中。支付和库存正在核对。订单负责人将在 10:20 前更新。')+
 `<div class="related">${stageLink(18)}${formLink(8)}${formLink(9)}</div>`+citations([13]))+
 part('fault-cards','按现象选择故障处置卡',
 `<div class="pills">${incidentCards.map(([name],i)=>A('incident-'+(i+1),pad(i+1)+' '+esc(name))).join('')}</div>`+
 incidentCards.map(([title,signal,checks,choices,action,ok,fix],i)=>info('incident-'+(i+1),title,
 `<p>${esc(signal)}</p><h4>先检查什么</h4>${ordered(checks)}<h4>根据证据决定下一步</h4>${ordered(choices)}`+
 fields([['止损与回退',action],['恢复验收',ok],['防止复发',fix]])+citations([incidentSources[i]]),i===0,pad(i+1))).join(''))+
 part('ops-timeline','演练记录 · 从 10:00 发布到 10:23 验收',
 `<p>事件编号 REL-01。按提交结果划分影响，灰度组与旧版分开核算。下表和本章开头的回放均按分钟账本计算，通知时间为演练假设。</p>`+
 table('订单发布事件时间线','时刻|现象|判断与行动|负责人及证据',incidentTimeline,['11%','21%','46%','22%'])+link('replay','对照 5 分钟滚动窗口'))+
 part('ops-improve','优化措施怎样验证有效',
 fields(incidentReview)+
 note('同负载比较，避免把流量回落当作修复','新版的 80% 失败率来自灰度组，回退后 3,000 笔成功来自旧版。要证明修订后的新版可以放量，应在预生产用相同镜像依赖、负载、流量构成和延迟样本重复对照，记录每次变更，保留恢复到旧版的能力。')+
 table('把优化列入日常计划','节奏与负责人|对比依据|达标条件与后续动作',[
 ['每班 · 值班员','上次交接后的成功率、延迟、未核实订单、监控盲区和未结告警。','复测告警链路，所有异常有责任人和复核时间。关键监测缺失时暂缓高风险变更。'],
 ['每周 · 研发与平台','以受影响订单数和持续时间排序，复查前三项。记录优化前后的 P95、错误率、连接等待和单位交易资源成本。','同等负载下业务目标达标，正确性和安全验证均通过。吞吐提高但订单差异增加时撤回方案。'],
 ['每月 · 产品与安全','联合核对滚动 30 天错误预算、误报占比、漏报样本、重复故障和变更引起的失败。','明确下月优先修复项，调整告警前先回放历史事件。每项写明基线、目标、负责人和截止时间。'],
 ['每季度 · 业务与审计','演练单域退出、监控中断、备份还原和异地接管。记录检测、响应、切流、数据缺口与业务验收时间。','恢复目标和对账同时通过，保留失败和复演两份记录。未达标变成风险台账中的具体任务。']
 ],['20%','39%','41%'])+
 `<div class="related">${formLink(14)}${link('metric-actions','联动年度整改')}${link('work-7','项目验收与交接')}</div>`+
 citations([14]))
}
function stabilityPage(){
 return `<nav class="ops-jump" aria-label="稳定性工作入口">${[['resilience','shield','保障稳定'],['ops-monitor','pulse','监控告警'],['ops-runbooks','clipboard','故障处理'],['ops-improve','cycle','复盘优化']].map(([id,ic,k])=>A(id,icon(ic,18)+k)).join('')}</nav>`+
 replayPanel()+stabilityGoal()+resilience()+observability()+stabilityRulesPanel()+controlHealth()+responseBook()+
 task('stability','从一笔订单的完整路径出发，用一次模拟故障验证保障措施。',['已确定成功率、延迟、恢复与正确性目标，并验证单域故障容量','已测试超限、低流量和监控断流，主备值班人均能收到通知','已完成回退、业务对账、原因复现和整改复测，发布审批证据齐全'])
}

